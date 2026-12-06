import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createExerciseSchema, idParamSchema, updateExerciseSchema } from "../schemas.ts";

const router = new Hono<{ Bindings: Env }>();

router.get("/", async (c) => {
    const { results } = await c.env.DB
        .prepare("SELECT * FROM exercises ORDER BY id")
        .all();
    return c.json(results);
});

router.post("/", zValidator("json", createExerciseSchema), async (c) => {
    const { name, category, weight_step } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO exercises (name, category, weight_step) VALUES (?, ?, ?) RETURNING *")
        .bind(name, category, weight_step)
        .first();
    return c.json(row, 201);
});

router.patch(
    "/:id",
    zValidator("param", idParamSchema),
    zValidator("json", updateExerciseSchema),
    async (c) => {
        const { id } = c.req.valid("param");
        const { name, category, weight_step } = c.req.valid("json");
        const row = await c.env.DB
            .prepare(`
                UPDATE exercises
                SET name = COALESCE(?, name),
                    category = COALESCE(?, category),
                    weight_step = COALESCE(?, weight_step)
                WHERE id = ?
                RETURNING *
            `)
            .bind(name ?? null, category ?? null, weight_step ?? null, id)
            .first();
        if (!row) {
            return c.json({ error: "exercise not found" }, 404);
        }
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    // Sets of sessions in the trash count too, so that those sessions can still be restored.
    const isUsed = await c.env.DB
        .prepare("SELECT 1 FROM sets WHERE exercise_id = ? LIMIT 1")
        .bind(id)
        .first();
    if (isUsed) {
        return c.json({ error: "exercise is used by sets, including sets of sessions in the trash" }, 409);
    }

    const { meta } = await c.env.DB
        .prepare("DELETE FROM exercises WHERE id = ?")
        .bind(id)
        .run();
    if (meta.changes === 0) {
        return c.json({ error: "exercise not found" }, 404);
    }
    return c.body(null, 204);
});

router.get("/:id/sets", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const exercise = await c.env.DB
        .prepare("SELECT 1 FROM exercises WHERE id = ?")
        .bind(id)
        .first();
    if (!exercise) {
        return c.json({ error: "exercise not found" }, 404);
    }

    // Each set comes with the day of its session, so the history can be shown without another request.
    // Ordered like GET /api/sessions (newest day first), then by position within a session.
    const { results } = await c.env.DB
        .prepare(`
            SELECT sets.*, sessions.day
            FROM sets
            JOIN sessions ON sessions.id = sets.session_id
            WHERE sets.exercise_id = ? AND sessions.deleted_at IS NULL
            ORDER BY sessions.day DESC, sessions.id DESC, sets.position
        `)
        .bind(id)
        .all();
    return c.json(results);
});

export default router;

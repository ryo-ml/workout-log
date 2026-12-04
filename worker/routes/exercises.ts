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
    const { name, category } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO exercises (name, category) VALUES (?, ?) RETURNING *")
        .bind(name, category)
        .first();
    return c.json(row, 201);
});

router.patch(
    "/:id",
    zValidator("param", idParamSchema),
    zValidator("json", updateExerciseSchema),
    async (c) => {
        const { id } = c.req.valid("param");
        const { name, category } = c.req.valid("json");
        const row = await c.env.DB
            .prepare(
                `UPDATE exercises
                 SET name = COALESCE(?, name), category = COALESCE(?, category)
                 WHERE id = ?
                 RETURNING *`,
            )
            .bind(name ?? null, category ?? null, id)
            .first();
        if (!row) {
            return c.json({ error: "exercise not found" }, 404);
        }
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const isUsed = await c.env.DB
        .prepare("SELECT 1 FROM sets WHERE exercise_id = ? LIMIT 1")
        .bind(id)
        .first();
    if (isUsed) {
        return c.json({ error: "exercise is used by sets" }, 409);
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

export default router;

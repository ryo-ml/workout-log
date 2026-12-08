import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { AppEnv } from "../auth.ts";
import { createSessionSchema, createSetSchema, idParamSchema, updateSessionSchema } from "../schemas.ts";

const router = new Hono<AppEnv>();

router.get("/", async (c) => {
    const { results } = await c.env.DB
        .prepare("SELECT * FROM sessions WHERE user_id = ? AND deleted_at IS NULL ORDER BY day DESC, id DESC")
        .bind(c.var.userId)
        .all();
    return c.json(results);
});

router.post("/", zValidator("json", createSessionSchema), async (c) => {
    const { day, notes, category } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO sessions (user_id, day, notes, category) VALUES (?, ?, ?, ?) RETURNING *")
        .bind(c.var.userId, day, notes ?? null, category)
        .first();
    return c.json(row, 201);
});

router.get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const row = await c.env.DB
        .prepare("SELECT * FROM sessions WHERE id = ? AND user_id = ? AND deleted_at IS NULL")
        .bind(id, c.var.userId)
        .first();
    if (!row) {
        return c.json({ error: "session not found" }, 404);
    }
    return c.json(row);
});

router.patch(
    "/:id",
    zValidator("param", idParamSchema),
    zValidator("json", updateSessionSchema),
    async (c) => {
        const { id } = c.req.valid("param");
        const { day, notes, category } = c.req.valid("json");
        const row = await c.env.DB
            .prepare(`
                UPDATE sessions
                SET day = COALESCE(?, day), notes = CASE WHEN ? THEN ? ELSE notes END, category = COALESCE(?, category)
                WHERE id = ? AND user_id = ? AND deleted_at IS NULL
                RETURNING *
            `)
            .bind(day ?? null, notes !== undefined ? 1 : 0, notes ?? null, category ?? null, id, c.var.userId)
            .first();
        if (!row) {
            return c.json({ error: "session not found" }, 404);
        }
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    // Moves the session to the trash instead of deleting it. Its sets are kept as they are.
    const { meta } = await c.env.DB
        .prepare(`
            UPDATE sessions
            SET deleted_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `)
        .bind(id, c.var.userId)
        .run();
    if (meta.changes === 0) {
        return c.json({ error: "session not found" }, 404);
    }
    return c.body(null, 204);
});

router.get("/:id/sets", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    // An empty list cannot tell "no sets yet" from "no such session", so check the session first.
    const session = await c.env.DB
        .prepare("SELECT 1 FROM sessions WHERE id = ? AND user_id = ? AND deleted_at IS NULL")
        .bind(id, c.var.userId)
        .first();
    if (!session) {
        return c.json({ error: "session not found" }, 404);
    }

    const { results } = await c.env.DB
        .prepare("SELECT * FROM sets WHERE session_id = ? ORDER BY position")
        .bind(id)
        .all();
    return c.json(results);
});

router.post(
    "/:id/sets",
    zValidator("param", idParamSchema),
    zValidator("json", createSetSchema),
    async (c) => {
        const { id } = c.req.valid("param");
        const { exercise_id, weight, reps } = c.req.valid("json");
        const session = await c.env.DB
            .prepare("SELECT 1 FROM sessions WHERE id = ? AND user_id = ? AND deleted_at IS NULL")
            .bind(id, c.var.userId)
            .first();
        if (!session) {
            return c.json({ error: "session not found" }, 404);
        }

        // Only the user's own exercises: another user's counts as not existing.
        const exercise = await c.env.DB
            .prepare("SELECT 1 FROM exercises WHERE id = ? AND user_id = ?")
            .bind(exercise_id, c.var.userId)
            .first();
        if (!exercise) {
            return c.json({ error: "exercise not found" }, 400);
        }

        // The position is computed inside the INSERT, so the new set always goes at N + 1
        // even if another request adds a set at the same time.
        const row = await c.env.DB
            .prepare(`
                INSERT INTO sets (session_id, position, exercise_id, weight, reps)
                VALUES (?, (SELECT COALESCE(MAX(position), 0) + 1 FROM sets WHERE session_id = ?), ?, ?, ?)
                RETURNING *
            `)
            .bind(id, id, exercise_id, weight, reps)
            .first();
        return c.json(row, 201);
    },
);

export default router;

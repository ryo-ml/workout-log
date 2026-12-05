import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { idParamSchema } from "../schemas.ts";

const router = new Hono<{ Bindings: Env }>();

router.get("/sessions", async (c) => {
    const { results } = await c.env.DB
        .prepare(`
            SELECT * FROM sessions
            WHERE deleted_at IS NOT NULL
            ORDER BY deleted_at DESC, id DESC
        `)
        .all();
    return c.json(results);
});

router.post("/sessions/:id/restore", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const row = await c.env.DB
        .prepare(`
            UPDATE sessions
            SET deleted_at = NULL
            WHERE id = ? AND deleted_at IS NOT NULL
            RETURNING *
        `)
        .bind(id)
        .first();
    if (!row) {
        return c.json({ error: "session not found in the trash" }, 404);
    }
    return c.json(row);
});

router.delete("/sessions/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    // Permanently deletes the session. Its sets go with it via ON DELETE CASCADE.
    const { meta } = await c.env.DB
        .prepare("DELETE FROM sessions WHERE id = ? AND deleted_at IS NOT NULL")
        .bind(id)
        .run();
    if (meta.changes === 0) {
        return c.json({ error: "session not found in the trash" }, 404);
    }
    return c.body(null, 204);
});

export default router;

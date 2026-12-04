import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createSessionSchema, idParamSchema, updateSessionSchema } from "../schemas.ts";

const router = new Hono<{ Bindings: Env }>();

router.get("/", async (c) => {
    const { results } = await c.env.DB
        .prepare("SELECT * FROM sessions ORDER BY day DESC, id DESC")
        .all();
    return c.json(results);
});

router.post("/", zValidator("json", createSessionSchema), async (c) => {
    const { day, notes, category } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO sessions (day, notes, category) VALUES (?, ?, ?) RETURNING *")
        .bind(day, notes ?? null, category)
        .first();
    return c.json(row, 201);
});

router.get("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const row = await c.env.DB
        .prepare("SELECT * FROM sessions WHERE id = ?")
        .bind(id)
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
                WHERE id = ?
                RETURNING *
            `)
            .bind(day ?? null, notes !== undefined ? 1 : 0, notes ?? null, category ?? null, id)
            .first();
        if (!row) {
            return c.json({ error: "session not found" }, 404);
        }
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const { meta } = await c.env.DB
        .prepare("DELETE FROM sessions WHERE id = ?")
        .bind(id)
        .run();
    if (meta.changes === 0) {
        return c.json({ error: "session not found" }, 404);
    }
    return c.body(null, 204);
});

export default router;

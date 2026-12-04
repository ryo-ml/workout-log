import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createSessionSchema } from "../schemas.ts";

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

export default router;

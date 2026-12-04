import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { createExerciseSchema } from "../schemas.ts";

const exercises = new Hono<{ Bindings: Env }>();

exercises.post("/", zValidator("json", createExerciseSchema), async (c) => {
    const { name, category } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO exercises (name, category) VALUES (?, ?) RETURNING *")
        .bind(name, category)
        .first();
    return c.json(row, 201);
});

export default exercises;

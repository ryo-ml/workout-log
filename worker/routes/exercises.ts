import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { AppEnv } from "../auth.ts";
import { createExerciseSchema, idParamSchema, updateExerciseSchema } from "../schemas.ts";

const router = new Hono<AppEnv>();

type ExerciseWithLast = {
    id: number;
    name: string;
    category: string;
    weight_step: number;
    last_day: string | null;
    last_weight: number | null;
    last_reps: number | null;
};

router.get("/", async (c) => {
    // Each exercise comes with its last set, so the list can show "Last: Dec 5 · 62.5 × 8" without one request per exercise.
    // The last set is the set with the highest position in the newest session that has the exercise,
    // in the same session order as GET /api/sessions. Sessions in the trash are left out.
    const { results } = await c.env.DB
        .prepare(`
            SELECT exercises.*, last.day AS last_day, last.weight AS last_weight, last.reps AS last_reps
            FROM exercises
            LEFT JOIN (
                SELECT
                    sets.exercise_id, sessions.day, sets.weight, sets.reps,
                    ROW_NUMBER() OVER (
                        PARTITION BY sets.exercise_id
                        ORDER BY sessions.day DESC, sessions.id DESC, sets.position DESC
                    ) AS row_number
                FROM sets
                JOIN sessions ON sessions.id = sets.session_id
                WHERE sessions.user_id = ? AND sessions.deleted_at IS NULL
            ) AS last ON last.exercise_id = exercises.id AND last.row_number = 1
            WHERE exercises.user_id = ?
            ORDER BY exercises.id
        `)
        .bind(c.var.userId, c.var.userId)
        .all<ExerciseWithLast>();
    return c.json(results.map(({ last_weight, last_reps, ...exercise }) => ({
        ...exercise,
        last_set: exercise.last_day === null ? null : { weight: last_weight, reps: last_reps },
    })));
});

router.post("/", zValidator("json", createExerciseSchema), async (c) => {
    const { name, category, weight_step } = c.req.valid("json");
    const row = await c.env.DB
        .prepare("INSERT INTO exercises (user_id, name, category, weight_step) VALUES (?, ?, ?, ?) RETURNING *")
        .bind(c.var.userId, name, category, weight_step)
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
                WHERE id = ? AND user_id = ?
                RETURNING *
            `)
            .bind(name ?? null, category ?? null, weight_step ?? null, id, c.var.userId)
            .first();
        if (!row) {
            return c.json({ error: "exercise not found" }, 404);
        }
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    // Checked before whether it is used, so another user's exercise gives 404 and not 409,
    // which would tell that it exists.
    const exercise = await c.env.DB
        .prepare("SELECT 1 FROM exercises WHERE id = ? AND user_id = ?")
        .bind(id, c.var.userId)
        .first();
    if (!exercise) {
        return c.json({ error: "exercise not found" }, 404);
    }

    // Sets of sessions in the trash count too, so that those sessions can still be restored.
    const isUsed = await c.env.DB
        .prepare("SELECT 1 FROM sets WHERE exercise_id = ? LIMIT 1")
        .bind(id)
        .first();
    if (isUsed) {
        return c.json({ error: "exercise is used by sets, including sets of sessions in the trash" }, 409);
    }

    await c.env.DB
        .prepare("DELETE FROM exercises WHERE id = ? AND user_id = ?")
        .bind(id, c.var.userId)
        .run();
    return c.body(null, 204);
});

router.get("/:id/sets", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const exercise = await c.env.DB
        .prepare("SELECT 1 FROM exercises WHERE id = ? AND user_id = ?")
        .bind(id, c.var.userId)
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
            WHERE sets.exercise_id = ? AND sessions.user_id = ? AND sessions.deleted_at IS NULL
            ORDER BY sessions.day DESC, sessions.id DESC, sets.position
        `)
        .bind(id, c.var.userId)
        .all();
    return c.json(results);
});

export default router;

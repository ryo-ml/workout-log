import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { AppEnv } from "../auth.ts";
import { idParamSchema, updateSetSchema } from "../schemas.ts";

const router = new Hono<AppEnv>();

// Positions are moved out of the way by this offset while shifting, because UNIQUE(session_id, position)
// is checked row by row during an UPDATE. It must stay far above the number of sets in a session.
const POSITION_OFFSET = 1_000_000;

/**
 * Builds the statements that move a set from one position to another within its session.
 * The sets between the two positions shift by one to fill the gap.
 * Run them in a single db.batch so that the positions never end up half moved.
 */
function moveSetStatements(db: D1Database, setId: number, sessionId: number, from: number, to: number) {
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    // Moving a set back pulls the sets in between forward, and vice versa.
    const shift = from < to ? -1 : 1;

    return [
        // 1. Move the affected range out of the way.
        db
            .prepare("UPDATE sets SET position = position + ? WHERE session_id = ? AND position BETWEEN ? AND ?")
            .bind(POSITION_OFFSET, sessionId, low, high),
        // 2. Bring the other sets back, shifted by one.
        db
            .prepare("UPDATE sets SET position = position - ? + ? WHERE session_id = ? AND position > ? AND id != ?")
            .bind(POSITION_OFFSET, shift, sessionId, POSITION_OFFSET, setId),
        // 3. Put the moved set at its target.
        db
            .prepare("UPDATE sets SET position = ? WHERE id = ?")
            .bind(to, setId),
    ];
}

router.patch(
    "/:id",
    zValidator("param", idParamSchema),
    zValidator("json", updateSetSchema),
    async (c) => {
        const { id } = c.req.valid("param");
        const { position, exercise_id, weight, reps } = c.req.valid("json");
        const current = await c.env.DB
            .prepare(`
                SELECT sets.session_id, sets.position
                FROM sets
                JOIN sessions ON sessions.id = sets.session_id
                WHERE sets.id = ? AND sessions.user_id = ? AND sessions.deleted_at IS NULL
            `)
            .bind(id, c.var.userId)
            .first<{ session_id: number; position: number }>();
        if (!current) {
            return c.json({ error: "set not found" }, 404);
        }

        if (exercise_id !== undefined) {
            // Only the user's own exercises: another user's counts as not existing.
            const exercise = await c.env.DB
                .prepare("SELECT 1 FROM exercises WHERE id = ? AND user_id = ?")
                .bind(exercise_id, c.var.userId)
                .first();
            if (!exercise) {
                return c.json({ error: "exercise not found" }, 400);
            }
        }

        if (position !== undefined) {
            const counted = await c.env.DB
                .prepare("SELECT COUNT(*) AS count FROM sets WHERE session_id = ?")
                .bind(current.session_id)
                .first<{ count: number }>();
            const count = counted?.count ?? 0;
            if (position > count) {
                return c.json({ error: `position must be between 1 and ${count}` }, 400);
            }
        }

        // The columns are NOT NULL, so COALESCE can keep the ones that were not sent.
        const statements = [
            c.env.DB
                .prepare(`
                    UPDATE sets
                    SET exercise_id = COALESCE(?, exercise_id),
                        weight = COALESCE(?, weight),
                        reps = COALESCE(?, reps)
                    WHERE id = ?
                `)
                .bind(exercise_id ?? null, weight ?? null, reps ?? null, id),
        ];
        if (position !== undefined && position !== current.position) {
            statements.push(...moveSetStatements(c.env.DB, id, current.session_id, current.position, position));
        }
        await c.env.DB.batch(statements);

        const row = await c.env.DB
            .prepare("SELECT * FROM sets WHERE id = ?")
            .bind(id)
            .first();
        return c.json(row);
    },
);

router.delete("/:id", zValidator("param", idParamSchema), async (c) => {
    const { id } = c.req.valid("param");
    const current = await c.env.DB
        .prepare(`
            SELECT sets.session_id, sets.position
            FROM sets
            JOIN sessions ON sessions.id = sets.session_id
            WHERE sets.id = ? AND sessions.user_id = ? AND sessions.deleted_at IS NULL
        `)
        .bind(id, c.var.userId)
        .first<{ session_id: number; position: number }>();
    if (!current) {
        return c.json({ error: "set not found" }, 404);
    }

    // Close the gap left by the deleted set. The sets after it are shifted down by one in two steps,
    // via POSITION_OFFSET, because UNIQUE(session_id, position) is checked row by row.
    await c.env.DB.batch([
        c.env.DB
            .prepare("DELETE FROM sets WHERE id = ?")
            .bind(id),
        c.env.DB
            .prepare("UPDATE sets SET position = position + ? WHERE session_id = ? AND position > ?")
            .bind(POSITION_OFFSET, current.session_id, current.position),
        c.env.DB
            .prepare("UPDATE sets SET position = position - ? - 1 WHERE session_id = ? AND position > ?")
            .bind(POSITION_OFFSET, current.session_id, POSITION_OFFSET),
    ]);
    return c.body(null, 204);
});

export default router;

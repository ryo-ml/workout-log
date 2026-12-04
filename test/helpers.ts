import { env } from "cloudflare:workers";
import type { z } from "zod";
import type { createExerciseSchema } from "../worker/schemas.ts";

type ExerciseInput = z.infer<typeof createExerciseSchema>;
type Exercise = ExerciseInput & { id: number };

// Inserts an exercise directly into the test DB, bypassing the API.
// Fields left out fall back to defaults, so a test only states the values it cares about.
export async function insertExercise(data: Partial<ExerciseInput> = {}): Promise<Exercise> {
    const row = await env.DB
        .prepare("INSERT INTO exercises (name, category) VALUES (?, ?) RETURNING *")
        .bind(data.name ?? "Squat", data.category ?? "legs")
        .first<Exercise>();
    if (!row) {
        throw new Error("insertExercise: INSERT returned no row");
    }
    return row;
}

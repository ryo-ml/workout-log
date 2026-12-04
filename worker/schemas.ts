import { z } from "zod";

export const category = z.enum(["push", "pull", "legs"]);

export const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

// exercises
export const createExerciseSchema = z.object({
    name: z.string().trim().min(1),
    category,
});

export const updateExerciseSchema = createExerciseSchema.partial();

// sessions

// sets

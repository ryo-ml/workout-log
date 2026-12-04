import { z } from "zod";

// shared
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
// An empty (or whitespace-only) string becomes null, so "no notes" is always stored as NULL.
// null is accepted so that PATCH can clear existing notes.
const notes = z.string().trim().transform((s) => s || null).nullable();

export const createSessionSchema = z.object({
    day: z.iso.date(),
    notes: notes.optional(),
    category,
});

export const updateSessionSchema = createSessionSchema.partial();

// sets

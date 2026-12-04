import { z } from "zod";

// shared
export const category = z.enum(["push", "pull", "legs"]);

export const idParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

// For PATCH: an empty body {} changes nothing, so it is rejected with 400.
const hasAnyField = (data: object) => Object.keys(data).length > 0;

// exercises
export const createExerciseSchema = z.object({
    name: z.string().trim().min(1),
    category,
});

export const updateExerciseSchema = createExerciseSchema
    .partial()
    .refine(hasAnyField, { error: "at least one field is required" });

// sessions
// An empty (or whitespace-only) string becomes null, so "no notes" is always stored as NULL.
// null is accepted so that PATCH can clear existing notes.
const notes = z.string().trim().transform((s) => s || null).nullable();

export const createSessionSchema = z.object({
    day: z.iso.date(),
    notes: notes.optional(),
    category,
});

export const updateSessionSchema = createSessionSchema
    .partial()
    .refine(hasAnyField, { error: "at least one field is required" });

// sets
export const createSetSchema = z.object({
    exercise_id: z.number().int().positive(),
    weight: z.number().min(0),
    reps: z.number().int().positive(),
});

export const updateSetSchema = createSetSchema
    .extend({
        position: z.number().int().positive(),
    })
    .partial()
    .refine(hasAnyField, { error: "at least one field is required" });

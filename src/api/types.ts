// Response types of the API. See docs/api.md and docs/database.md.

export type Category = "push" | "pull" | "legs";
export type WeightStep = 1 | 2 | 2.5 | 5;

export type Exercise = {
    id: number;
    name: string;
    category: Category;
    weight_step: WeightStep;
};

/** An item of GET /api/exercises, with the last set of the exercise. */
export type ExerciseWithLast = Exercise & {
    last_day: string | null;
    last_set: { weight: number; reps: number } | null;
};

export type Session = {
    id: number;
    /** YYYY-MM-DD */
    day: string;
    notes: string | null;
    category: Category;
    /** Always null outside the trash. */
    deleted_at: string | null;
};

// Named WorkoutSet to avoid shadowing the built-in Set.
export type WorkoutSet = {
    id: number;
    session_id: number;
    position: number;
    exercise_id: number;
    weight: number;
    reps: number;
    created_at: string;
};

/** An item of GET /api/exercises/:id/sets, with the day of its session. */
export type ExerciseHistorySet = WorkoutSet & { day: string };

export type CreateExercise = Pick<Exercise, "name" | "category"> & { weight_step?: WeightStep };
export type UpdateExercise = Partial<Omit<Exercise, "id">>;
export type CreateSession = Pick<Session, "day" | "category"> & { notes?: string | null };
export type UpdateSession = Partial<Pick<Session, "day" | "category" | "notes">>;
export type CreateSet = Pick<WorkoutSet, "exercise_id" | "weight" | "reps">;
export type UpdateSet = Partial<Pick<WorkoutSet, "exercise_id" | "weight" | "reps" | "position">>;

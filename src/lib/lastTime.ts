import type { ExerciseHistorySet, Session } from "../api/types.ts";

/**
 * The sets of an exercise in the last session before the given one that had the exercise.
 * history is GET /api/exercises/:id/sets: newest session first, then by position.
 * "Before" follows the order of GET /api/sessions: an earlier day, or the same day and a smaller id.
 */
export function lastTimeSets(
    history: ExerciseHistorySet[],
    session: Pick<Session, "id" | "day">,
): { day: string; sets: ExerciseHistorySet[] } | null {
    const before = history.filter(
        (set) => set.day < session.day || (set.day === session.day && set.session_id < session.id),
    );
    if (before.length === 0) {
        return null;
    }
    const sessionId = before[0].session_id;
    return { day: before[0].day, sets: before.filter((set) => set.session_id === sessionId) };
}

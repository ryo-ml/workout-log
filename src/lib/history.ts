import type { ExerciseHistorySet } from "../api/types.ts";

/** The best of some sets: the heaviest weight, and on a tie, more reps. The first one wins a full tie. */
export function bestSet<T extends { weight: number; reps: number }>(sets: T[]): T | null {
    let best: T | null = null;
    for (const set of sets) {
        if (!best || set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps)) {
            best = set;
        }
    }
    return best;
}

export type HistorySession = { sessionId: number; day: string; sets: ExerciseHistorySet[] };

/** Groups GET /api/exercises/:id/sets by session, keeping the order: newest session first, sets in recorded order. */
export function groupBySession(history: ExerciseHistorySet[]): HistorySession[] {
    const sessions: HistorySession[] = [];
    for (const set of history) {
        const last = sessions.at(-1);
        if (last?.sessionId === set.session_id) {
            last.sets.push(set);
        } else {
            sessions.push({ sessionId: set.session_id, day: set.day, sets: [set] });
        }
    }
    return sessions;
}

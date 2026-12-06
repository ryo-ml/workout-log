import { useCallback } from "react";
import { api } from "../../api/client.ts";
import type { ExerciseWithLast, Session } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import Sheet from "../../components/Sheet.tsx";
import { categoryLabels } from "../../lib/categories.ts";
import { formatDay } from "../../lib/dates.ts";
import { formatSet } from "../../lib/format.ts";
import { useLoad } from "../../lib/useLoad.ts";
import styles from "./PreviousSessionSheet.module.css";

/** Every set of the previous session with the same category, read only. */
export default function PreviousSessionSheet({ open, onClose, session, exerciseById }: {
    open: boolean;
    onClose: () => void;
    session: Session;
    exerciseById: Map<number, ExerciseWithLast>;
}) {
    return (
        <Sheet
            open={open}
            onClose={onClose}
            title={`Previous ${categoryLabels[session.category]} day`}
            trailing={<button type="button" className="link" onClick={onClose}>Close</button>}
        >
            <PreviousSession session={session} exerciseById={exerciseById} />
        </Sheet>
    );
}

function PreviousSession({ session, exerciseById }: { session: Session; exerciseById: Map<number, ExerciseWithLast> }) {
    const load = useCallback(() => api.sessions.sets(session.id), [session.id]);
    const [state, reload] = useLoad(load);

    return (
        <div className={styles.content}>
            <div className={styles.title}>
                <span className="text-headline">{formatDay(session.day)}</span>
                <CategoryChip category={session.category} />
            </div>
            {state.status === "loading" && <p className="text-secondary">Loading…</p>}
            {state.status === "error" && (
                <p className="text-secondary">
                    Couldn't load the sets. <button type="button" className="link" onClick={reload}>Retry</button>
                </p>
            )}
            {state.status === "success" && (
                <ol className={styles.sets}>
                    {state.data.map((set, index) => (
                        <li key={set.id} className={styles.set}>
                            <span className={`text-secondary ${styles.number}`}>{index + 1}</span>
                            <span className={`text-body ${styles.name}`}>{exerciseById.get(set.exercise_id)?.name ?? "Unknown exercise"}</span>
                            <span className="text-body">{formatSet(set)}</span>
                        </li>
                    ))}
                </ol>
            )}
            {session.notes && <p className={`text-secondary ${styles.notes}`}>{session.notes}</p>}
        </div>
    );
}

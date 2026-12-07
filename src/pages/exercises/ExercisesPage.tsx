import { useMemo, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client.ts";
import type { ExerciseWithLast } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import ExerciseFormSheet from "../../components/ExerciseFormSheet.tsx";
import { ChevronRightIcon, CloudOffIcon, DumbbellIcon, PlusIcon } from "../../components/icons.tsx";
import StatusMessage from "../../components/StatusMessage.tsx";
import { categories } from "../../lib/categories.ts";
import { formatShortDay } from "../../lib/dates.ts";
import { formatSetShort } from "../../lib/format.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import styles from "./ExercisesPage.module.css";

const loadExercises = () => api.exercises.list();

export default function ExercisesPage() {
    const [state, reload] = useLoad(loadExercises);
    const showPlaceholder = useDelayedFlag(state.status === "loading");
    const [formOpen, setFormOpen] = useState(false);
    // Exercises added on this screen, until the list is loaded again.
    const [added, setAdded] = useState<ExerciseWithLast[]>([]);

    const exercises = useMemo(
        () => (state.status === "success" ? [...state.data, ...added] : null),
        [state, added],
    );
    // GET /api/exercises returns exercises by id, so they are grouped here. See "Exercises" in docs/screens.md.
    const groups = useMemo(
        () => categories
            .map((category) => ({ category, items: exercises?.filter((e) => e.category === category) ?? [] }))
            .filter((group) => group.items.length > 0),
        [exercises],
    );

    return (
        <>
            <nav className={styles.topBar}>
                <span />
                <button type="button" className={`link ${styles.add}`} onClick={() => setFormOpen(true)}>
                    <PlusIcon size={20} />
                    Add
                </button>
            </nav>

            <header className={styles.title}>
                <h1 className="text-large-title">Exercises</h1>
                {exercises && exercises.length > 0 && (
                    <p className="text-secondary">{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>
                )}
            </header>

            {state.status === "loading" && showPlaceholder && <Placeholder />}

            {state.status === "error" && (
                <StatusMessage
                    icon={<CloudOffIcon size={28} />}
                    title="Couldn't load exercises"
                    text="Check your connection and try again."
                    action={<button type="button" className="btn btn-secondary text-body" onClick={reload}>Retry</button>}
                />
            )}

            {exercises?.length === 0 && (
                <StatusMessage
                    icon={<DumbbellIcon size={28} />}
                    title="No exercises yet"
                    text="Add the exercises you do, like Bench press or Squat. You can also add them while recording."
                    action={
                        <button type="button" className="btn btn-secondary text-body" onClick={() => setFormOpen(true)}>
                            Add exercise
                        </button>
                    }
                />
            )}

            {groups.length > 0 && (
                <div className={styles.list}>
                    {groups.map(({ category, items }) => (
                        <section key={category} aria-label={category}>
                            <h2 className={styles.category}>
                                <CategoryChip category={category} />
                                <span className="text-label-caps">{items.length}</span>
                            </h2>
                            <ul className="card card-list">
                                {items.map((exercise) => (
                                    <li key={exercise.id}>
                                        <ExerciseRow exercise={exercise} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}

            <ExerciseFormSheet
                open={formOpen}
                onClose={() => setFormOpen(false)}
                initialCategory="push"
                onSaved={(created) => {
                    setAdded((current) => [...current, { ...created, last_day: null, last_set: null }]);
                    setFormOpen(false);
                }}
            />
        </>
    );
}

function ExerciseRow({ exercise }: { exercise: ExerciseWithLast }) {
    return (
        <Link to={`/exercises/${exercise.id}`} className={styles.row}>
            <div className={styles.rowText}>
                <span className={styles.name}>{exercise.name}</span>
                <span className="text-secondary">
                    {exercise.last_day && exercise.last_set
                        ? `Last: ${formatShortDay(exercise.last_day)} · ${formatSetShort(exercise.last_set)}`
                        : "Not done yet"}
                </span>
            </div>
            <ChevronRightIcon size={18} className={styles.chevron} />
        </Link>
    );
}

// Fixed widths repeat row by row, so the placeholder does not flicker. See "Loading and load errors".
const placeholderWidths = ["45%", "35%", "55%"];

function Placeholder() {
    return (
        <div className={styles.list} aria-busy="true" aria-label="Loading exercises">
            <div className={styles.category}>
                <div className={styles.bar} style={{ width: 56, height: 22 }} />
            </div>
            <div className="card card-list">
                {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className={styles.row}>
                        <div className={styles.rowText}>
                            <div className={styles.bar} style={{ width: placeholderWidths[i % placeholderWidths.length] }} />
                            <div className={styles.bar} style={{ width: "30%", height: 10 }} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

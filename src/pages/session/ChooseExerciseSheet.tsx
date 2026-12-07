import { useMemo, useState } from "react";
import type { Category, ExerciseWithLast } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import { CheckIcon, PlusIcon, SearchIcon } from "../../components/icons.tsx";
import Sheet from "../../components/Sheet.tsx";
import { categories } from "../../lib/categories.ts";
import { formatShortDay } from "../../lib/dates.ts";
import { formatSetShort } from "../../lib/format.ts";
import styles from "./ChooseExerciseSheet.module.css";

/**
 * Pick the exercise for the next set. Exercises done today come first, then the session's category, then the others.
 * See "Sheets" in docs/screens.md.
 */
export default function ChooseExerciseSheet({ open, onClose, exercises, doneToday, sessionCategory, selectedId, onSelect, onNewExercise }: {
    open: boolean;
    onClose: () => void;
    exercises: ExerciseWithLast[];
    /** Exercises with sets in this session, in the order they were first done, with their latest set. */
    doneToday: { exerciseId: number; last: { weight: number; reps: number } }[];
    sessionCategory: Category;
    selectedId: number | null;
    onSelect: (exerciseId: number) => void;
    onNewExercise: () => void;
}) {
    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Choose exercise"
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
        >
            <ExerciseList
                exercises={exercises}
                doneToday={doneToday}
                sessionCategory={sessionCategory}
                selectedId={selectedId}
                onSelect={onSelect}
                onNewExercise={onNewExercise}
            />
        </Sheet>
    );
}

function ExerciseList({ exercises, doneToday, sessionCategory, selectedId, onSelect, onNewExercise }: {
    exercises: ExerciseWithLast[];
    doneToday: { exerciseId: number; last: { weight: number; reps: number } }[];
    sessionCategory: Category;
    selectedId: number | null;
    onSelect: (exerciseId: number) => void;
    onNewExercise: () => void;
}) {
    const [query, setQuery] = useState("");

    const groups = useMemo(() => {
        const q = query.trim().toLowerCase();
        const matches = (e: ExerciseWithLast) => e.name.toLowerCase().includes(q);
        const doneIds = new Set(doneToday.map((d) => d.exerciseId));
        const byId = new Map(exercises.map((e) => [e.id, e]));
        const order = [sessionCategory, ...categories.filter((c) => c !== sessionCategory)];
        return {
            done: doneToday.flatMap((d) => {
                const exercise = byId.get(d.exerciseId);
                return exercise && matches(exercise) ? [{ exercise, detail: `Last: Today · ${formatSetShort(d.last)}` }] : [];
            }),
            byCategory: order.map((category) => ({
                category,
                rows: exercises
                    .filter((e) => e.category === category && !doneIds.has(e.id) && matches(e))
                    .map((exercise) => ({
                        exercise,
                        detail: exercise.last_day && exercise.last_set
                            ? `Last: ${formatShortDay(exercise.last_day)} · ${formatSetShort(exercise.last_set)}`
                            : "Not done yet",
                    })),
            })).filter((group) => group.rows.length > 0),
        };
    }, [exercises, doneToday, sessionCategory, query]);

    if (exercises.length === 0) {
        return (
            <div className={styles.empty}>
                <h3 className="text-headline">No exercises yet</h3>
                <p className="text-secondary">Create the first exercise. It is selected for the next set.</p>
                <button type="button" className="btn btn-secondary text-body" onClick={onNewExercise}>+ New exercise</button>
            </div>
        );
    }

    const row = ({ exercise, detail }: { exercise: ExerciseWithLast; detail: string }) => (
        <li key={exercise.id}>
            <button
                type="button"
                className={`${styles.row} ${exercise.id === selectedId ? styles.selected : ""}`}
                aria-current={exercise.id === selectedId ? "true" : undefined}
                onClick={() => onSelect(exercise.id)}
            >
                <span className={styles.rowText}>
                    <span className={`text-body ${styles.name}`}>{exercise.name}</span>
                    <span className="text-secondary">{detail}</span>
                </span>
                {exercise.id === selectedId && <CheckIcon size={20} className={styles.check} />}
            </button>
        </li>
    );

    return (
        <div className={styles.list}>
            <div className={styles.searchField}>
                <input
                    type="search"
                    className={`text-body ${styles.search}`}
                    placeholder="Search exercises"
                    aria-label="Search exercises"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <SearchIcon size={18} className={styles.searchIcon} />
            </div>
            {groups.done.length > 0 && (
                <section>
                    <h3 className={`text-label-caps ${styles.heading}`}>Done today</h3>
                    <ul>{groups.done.map(row)}</ul>
                </section>
            )}
            {groups.byCategory.map(({ category, rows }) => (
                <section key={category}>
                    <div className={styles.heading}><CategoryChip category={category} /></div>
                    <ul>{rows.map(row)}</ul>
                </section>
            ))}
            <button type="button" className={`text-body ${styles.newExercise}`} onClick={onNewExercise}>
                <PlusIcon size={18} />
                New exercise
            </button>
        </div>
    );
}

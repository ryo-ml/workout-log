import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError, api } from "../../api/client.ts";
import type { Exercise, ExerciseWithLast, Session, WorkoutSet } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import ExerciseFormSheet from "../../components/ExerciseFormSheet.tsx";
import { CloudOffIcon } from "../../components/icons.tsx";
import StatusMessage from "../../components/StatusMessage.tsx";
import { formatDay, toDay } from "../../lib/dates.ts";
import { formatSet } from "../../lib/format.ts";
import { lastTimeSets } from "../../lib/lastTime.ts";
import { useOnline } from "../../lib/useOnline.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import ChooseExerciseSheet from "./ChooseExerciseSheet.tsx";
import RecordPanel, { type LastTime } from "./RecordPanel.tsx";
import { useSessionSets, type SetItem } from "./useSessionSets.ts";
import styles from "./SessionPage.module.css";

/** How long the new row is highlighted and Record set shows "Set N recorded". */
const FEEDBACK_MS = 1000;

export default function SessionPage() {
    const id = Number(useParams().id);
    const load = useCallback(
        () => Promise.all([api.sessions.get(id), api.sessions.sets(id), api.exercises.list()]),
        [id],
    );
    const [state, reload] = useLoad(load);
    const showPlaceholder = useDelayedFlag(state.status === "loading");

    if (state.status === "success") {
        const [session, sets, exercises] = state.data;
        return <SessionView key={session.id} session={session} initialSets={sets} initialExercises={exercises} />;
    }

    const notFound = state.status === "error" && state.error instanceof ApiError && state.error.status === 404;
    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <Link to="/" className="link">‹ Sessions</Link>
            </header>
            <main className={styles.main}>
                {state.status === "loading" && showPlaceholder && <Placeholder />}
                {state.status === "error" && (notFound ? (
                    <StatusMessage
                        icon={<CloudOffIcon size={28} />}
                        title="Session not found"
                        text="It may have been moved to the trash."
                        action={<Link to="/" className="btn btn-secondary text-body">Back to Sessions</Link>}
                    />
                ) : (
                    <StatusMessage
                        icon={<CloudOffIcon size={28} />}
                        title="Couldn't load this session"
                        text="Check your connection and try again."
                        action={<button type="button" className="btn btn-secondary text-body" onClick={reload}>Retry</button>}
                    />
                ))}
            </main>
        </div>
    );
}

function SessionView({ session, initialSets, initialExercises }: {
    session: Session;
    initialSets: WorkoutSet[];
    initialExercises: ExerciseWithLast[];
}) {
    const online = useOnline();
    const [exercises, setExercises] = useState(initialExercises);
    const { items, record, retry } = useSessionSets(session.id, initialSets);
    const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

    // The next set starts with the exercise, weight and reps of the last set in the session.
    const lastItem = items.at(-1);
    const [exerciseId, setExerciseId] = useState<number | null>(lastItem?.exercise_id ?? null);
    const [weight, setWeight] = useState(lastItem?.weight ?? 20);
    const [reps, setReps] = useState(lastItem?.reps ?? 10);
    // Whether the user changed weight or reps since choosing the exercise, so loading last time does not overwrite them.
    const touched = useRef(false);

    // Last time per exercise, loaded when the exercise is chosen.
    const [lastTimes, setLastTimes] = useState<Record<number, LastTime>>({});
    const exercise = exerciseId === null ? null : exerciseById.get(exerciseId) ?? null;
    const setsOfExercise = items.filter((item) => item.exercise_id === exerciseId).length;

    const loadLastTime = useCallback((id: number, prefill: boolean) => {
        setLastTimes((current) => ({ ...current, [id]: { status: "loading" } }));
        api.exercises.sets(id).then(
            (history) => {
                const last = lastTimeSets(history, session);
                setLastTimes((current) => ({
                    ...current,
                    [id]: last ? { status: "loaded", day: last.day, sets: last.sets } : { status: "none" },
                }));
                // The first set of an exercise starts with the values from the last session that had it.
                if (prefill && last && !touched.current) {
                    setWeight(last.sets[0].weight);
                    setReps(last.sets[0].reps);
                }
            },
            () => setLastTimes((current) => ({ ...current, [id]: { status: "none" } })),
        );
    }, [session]);

    const chooseExercise = (id: number) => {
        setExerciseId(id);
        touched.current = false;
        // Another exercise takes the values of its latest set in this session.
        const latest = items.findLast((item) => item.exercise_id === id);
        if (latest) {
            setWeight(latest.weight);
            setReps(latest.reps);
        } else {
            const known = lastTimes[id];
            if (known?.status === "loaded") {
                setWeight(known.sets[0].weight);
                setReps(known.sets[0].reps);
            } else {
                const fallback = exerciseById.get(id)?.last_set;
                if (fallback) {
                    setWeight(fallback.weight);
                    setReps(fallback.reps);
                }
            }
        }
        if (!lastTimes[id]) loadLastTime(id, !latest);
    };

    // Load last time for the exercise the page opened with.
    const initialExerciseId = useRef(exerciseId);
    useEffect(() => {
        if (initialExerciseId.current !== null) loadLastTime(initialExerciseId.current, false);
    }, [loadLastTime]);

    // Sheets: Choose exercise, and Exercise form opened from it.
    const [sheet, setSheet] = useState<"choose" | "new-exercise" | null>(null);
    const doneToday = useMemo(() => {
        const latest = new Map<number, SetItem>();
        for (const item of items) {
            latest.delete(item.exercise_id); // keep the first-done order, update the latest set
            latest.set(item.exercise_id, item);
        }
        const firstDone = [...new Set(items.map((i) => i.exercise_id))];
        return firstDone.map((id) => ({ exerciseId: id, last: latest.get(id)! }));
    }, [items]);

    // After recording: highlight the new row, show feedback on the button and scroll to it.
    const [highlightKey, setHighlightKey] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [jumpTo, setJumpTo] = useState<{ key: string; number: number } | null>(null);
    const scrollTarget = useRef<string | null>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const pageRef = useRef<HTMLDivElement>(null);

    const isNearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;

    const recordSet = () => {
        if (exerciseId === null) return;
        // Record set also closes the keypad. See "Closing the keypad".
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        const wasNearBottom = isNearBottom();
        const key = record({ exercise_id: exerciseId, weight, reps });
        const number = items.length + 1;
        setHighlightKey(key);
        setFeedback(`Set ${number} recorded`);
        setTimeout(() => {
            setHighlightKey((current) => (current === key ? null : current));
            setFeedback(null);
        }, FEEDBACK_MS);
        if (wasNearBottom) {
            scrollTarget.current = key;
        } else {
            // The user is looking at an older set: do not jump, offer a button instead.
            setJumpTo({ key, number });
        }
    };

    const scrollToRow = (key: string) => {
        document.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: "end", behavior: "smooth" });
    };

    useLayoutEffect(() => {
        if (scrollTarget.current) {
            scrollToRow(scrollTarget.current);
            scrollTarget.current = null;
        }
    }, [items]);

    // Keep the space under the list equal to the panel's height, so the last set sits just above it.
    useLayoutEffect(() => {
        const panel = panelRef.current;
        const page = pageRef.current;
        if (!panel || !page) return;
        const observer = new ResizeObserver(() => page.style.setProperty("--panel-height", `${panel.offsetHeight}px`));
        observer.observe(panel);
        return () => observer.disconnect();
    }, []);

    // Hide the "↓ Set N" button once the user scrolls down to the new set.
    useEffect(() => {
        if (!jumpTo) return;
        const onScroll = () => {
            if (isNearBottom()) setJumpTo(null);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [jumpTo]);

    const isToday = session.day === toDay();

    return (
        <div className={styles.page} ref={pageRef}>
            <header className={styles.header}>
                <Link to="/" className="link">‹ Sessions</Link>
                <span className={styles.title}>
                    <span className="text-headline">{formatDay(session.day)}</span>
                    <CategoryChip category={session.category} />
                </span>
                <span />
            </header>

            {!online && (
                <p className={`text-secondary ${styles.banner}`} role="status">
                    Offline. New sets are kept on this phone and sent when you're back online.
                </p>
            )}

            <main
                className={styles.main}
                // Scrolling the list closes the keypad, keeping the typed value. See "Closing the keypad".
                onTouchMove={() => {
                    const active = document.activeElement;
                    if (active instanceof HTMLInputElement && panelRef.current?.contains(active)) active.blur();
                }}
            >
                <h2 className={`text-label-caps ${styles.heading}`}>
                    {isToday ? "Today's sets" : "Sets"} · {items.length}
                </h2>
                {items.length === 0 ? (
                    <p className={`text-secondary ${styles.empty}`}>
                        No sets yet. Choose an exercise below and record your first set.
                    </p>
                ) : (
                    <ol className="card">
                        {items.map((item, index) => (
                            <SetRow
                                key={item.key}
                                item={item}
                                number={index + 1}
                                name={exerciseById.get(item.exercise_id)?.name ?? "Unknown exercise"}
                                highlighted={item.key === highlightKey}
                                onRetry={() => retry(item.key)}
                            />
                        ))}
                    </ol>
                )}

                {session.notes && (
                    <section className={styles.notes}>
                        <h2 className={`text-label-caps ${styles.heading}`}>Notes</h2>
                        <p className="card text-secondary">{session.notes}</p>
                    </section>
                )}
            </main>

            <div className={styles.bottom} ref={panelRef}>
                {jumpTo && (
                    <button
                        type="button"
                        className={`text-label ${styles.jump}`}
                        onClick={() => {
                            scrollToRow(jumpTo.key);
                            setJumpTo(null);
                        }}
                    >
                        ↓ Set {jumpTo.number}
                    </button>
                )}
                <RecordPanel
                    exercise={exercise}
                    lastTime={exerciseId === null ? { status: "none" } : lastTimes[exerciseId] ?? { status: "loading" }}
                    nextNumber={setsOfExercise}
                    weight={weight}
                    reps={reps}
                    onWeight={(value) => {
                        touched.current = true;
                        setWeight(value);
                    }}
                    onReps={(value) => {
                        touched.current = true;
                        setReps(value);
                    }}
                    onChange={() => setSheet("choose")}
                    onRecord={recordSet}
                    feedback={feedback}
                    disabled={false}
                />
            </div>

            <ChooseExerciseSheet
                open={sheet === "choose"}
                onClose={() => setSheet(null)}
                exercises={exercises}
                doneToday={doneToday}
                sessionCategory={session.category}
                selectedId={exerciseId}
                onSelect={(id) => {
                    chooseExercise(id);
                    setSheet(null);
                }}
                onNewExercise={() => setSheet("new-exercise")}
            />
            <ExerciseFormSheet
                open={sheet === "new-exercise"}
                onClose={() => setSheet("choose")}
                initialCategory={session.category}
                onSaved={(created: Exercise) => {
                    // The new exercise is selected for the next set. See "Adding an exercise during a workout".
                    setExercises((current) => [...current, { ...created, last_day: null, last_set: null }]);
                    setExerciseId(created.id);
                    touched.current = false;
                    setLastTimes((current) => ({ ...current, [created.id]: { status: "none" } }));
                    setSheet(null);
                }}
            />
        </div>
    );
}

function SetRow({ item, number, name, highlighted, onRetry }: {
    item: SetItem;
    number: number;
    name: string;
    highlighted: boolean;
    onRetry: () => void;
}) {
    return (
        <li data-key={item.key} className={`${styles.row} ${highlighted ? styles.highlighted : ""}`}>
            <span className={`text-secondary ${styles.number}`}>{number}</span>
            <span className={styles.rowText}>
                <span className={`text-body ${styles.exerciseName}`}>{name}</span>
                {item.status === "unsent" && (
                    <span className={`text-secondary ${styles.unsent}`}>Not sent</span>
                )}
                {item.status === "failed" && (
                    <button type="button" className={`text-secondary ${styles.failed}`} onClick={onRetry}>
                        Not saved · Retry
                    </button>
                )}
            </span>
            <span className={`text-body ${styles.set}`}>{formatSet(item)}</span>
        </li>
    );
}

// Fixed widths repeat row by row, so the placeholder does not flicker. See "Loading and load errors".
const placeholderWidths = ["45%", "35%", "55%"];

function Placeholder() {
    return (
        <div aria-busy="true" aria-label="Loading the session">
            <div className={styles.heading}><div className={styles.bar} style={{ width: 120 }} /></div>
            <div className="card">
                {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className={styles.row}>
                        <div className={styles.bar} style={{ width: placeholderWidths[i % placeholderWidths.length] }} />
                    </div>
                ))}
            </div>
        </div>
    );
}

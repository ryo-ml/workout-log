import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError, api } from "../../api/client.ts";
import type { Exercise, ExerciseWithLast, Session, WorkoutSet } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import ExerciseFormSheet from "../../components/ExerciseFormSheet.tsx";
import { ChevronRightIcon, CloudOffIcon } from "../../components/icons.tsx";
import { categoryLabels } from "../../lib/categories.ts";
import StatusMessage from "../../components/StatusMessage.tsx";
import { formatDay, toDay } from "../../lib/dates.ts";
import { lastTimeSets } from "../../lib/lastTime.ts";
import { useOnline } from "../../lib/useOnline.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import ChooseExerciseSheet from "./ChooseExerciseSheet.tsx";
import EditSessionSheet from "./EditSessionSheet.tsx";
import NotesSheet from "./NotesSheet.tsx";
import PreviousSessionSheet from "./PreviousSessionSheet.tsx";
import RecordSheet, { type LastTime } from "./RecordSheet.tsx";
import SetList, { type EditDraft } from "./SetList.tsx";
import { UNDO_MS, useSessionSets, type SetItem } from "./useSessionSets.ts";
import styles from "./SessionPage.module.css";
import BackLink from "../../components/BackLink.tsx";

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
                <BackLink to="/" label="Sessions" />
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

function SessionView({ session: initialSession, initialSets, initialExercises }: {
    session: Session;
    initialSets: WorkoutSet[];
    initialExercises: ExerciseWithLast[];
}) {
    const online = useOnline();
    const navigate = useNavigate();
    const [session, setSession] = useState(initialSession);
    const [exercises, setExercises] = useState(initialExercises);
    const { items, record, retry, edit, remove, undoRemove, move, notice, clearNotice } = useSessionSets(session.id, initialSets);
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
    const [sheet, setSheet] = useState<"record" | "choose" | "new-exercise" | "edit-session" | "notes" | "previous" | null>(null);

    // The set open for editing. Choose exercise and Exercise form then pick the exercise of this set, not the next one.
    const [draft, setDraft] = useState<EditDraft | null>(null);

    // Choose exercise is opened from the set being edited, or from the Record set sheet: Cancel goes back there.
    // Opened straight from Record set before any exercise was chosen, it has nothing to go back to.
    const chooseReturn = draft || exerciseId === null ? null : "record";
    const commitDraft = () => {
        if (!draft) return;
        const item = items.find((i) => i.key === draft.key);
        if (item && (item.exercise_id !== draft.exercise_id || item.weight !== draft.weight || item.reps !== draft.reps)) {
            edit(draft.key, { exercise_id: draft.exercise_id, weight: draft.weight, reps: draft.reps });
        }
        setDraft(null);
    };
    const openSet = (key: string) => {
        commitDraft();
        const item = items.find((i) => i.key === key);
        if (item) setDraft({ key, exercise_id: item.exercise_id, weight: item.weight, reps: item.reps });
    };

    // Undo toast for the last deleted set.
    const [undo, setUndo] = useState<{ key: string; number: number } | null>(null);
    const deleteSet = (key: string) => {
        if (draft?.key === key) setDraft(null);
        remove(key);
        setUndo({ key, number: items.findIndex((i) => i.key === key) + 1 });
    };
    useEffect(() => {
        if (!undo) return;
        const timer = setTimeout(() => setUndo(null), UNDO_MS);
        return () => clearTimeout(timer);
    }, [undo]);
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(clearNotice, UNDO_MS);
        return () => clearTimeout(timer);
    }, [notice, clearNotice]);

    // The previous session with the same category, for the Previous link. The list is newest first.
    const [sessions, setSessions] = useState<Session[] | null>(null);
    useEffect(() => {
        api.sessions.list().then(setSessions, () => setSessions(null));
    }, []);
    const previous = useMemo(() => {
        if (!sessions) return null;
        const index = sessions.findIndex((s) => s.id === session.id);
        const older = index === -1 ? sessions.filter((s) => s.day < session.day) : sessions.slice(index + 1);
        return older.find((s) => s.category === session.category) ?? null;
    }, [sessions, session]);
    // The number of sets of the previous session, for the Previous card. Left out until it is loaded.
    const [previousCount, setPreviousCount] = useState<{ id: number; count: number } | null>(null);
    const previousId = previous?.id;
    useEffect(() => {
        if (previousId === undefined) return;
        let current = true;
        api.sessions.sets(previousId).then(
            (sets) => {
                if (current) setPreviousCount({ id: previousId, count: sets.length });
            },
            () => {},
        );
        return () => {
            current = false;
        };
    }, [previousId]);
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
        setSheet(null);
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
                <BackLink to="/" label="Sessions" />
                <span className={styles.title}>
                    <span className="text-headline">{formatDay(session.day)}</span>
                    <CategoryChip category={session.category} />
                </span>
                <button type="button" className={`link ${styles.edit}`} onClick={() => setSheet("edit-session")}>Edit</button>
            </header>

            {!online && (
                <p className={`text-secondary ${styles.banner}`} role="status">
                    Offline. New sets are kept on this phone and sent when you're back online.
                </p>
            )}

            <main className={styles.main}>
                <h2 className={`text-label-caps ${styles.heading}`}>
                    {isToday ? "Today's sets" : "Sets"} · {items.length}
                </h2>
                {items.length === 0 ? (
                    <p className={`text-secondary ${styles.empty}`}>
                        No sets yet. Tap Record set to record your first set.
                    </p>
                ) : (
                    <SetList
                        items={items}
                        exerciseById={exerciseById}
                        highlightKey={highlightKey}
                        draft={draft}
                        onOpen={openSet}
                        onDraft={(values) => setDraft((current) => (current ? { ...current, ...values } : current))}
                        onDone={commitDraft}
                        onDelete={deleteSet}
                        onRetry={retry}
                        onChangeExercise={() => setSheet("choose")}
                        onMove={move}
                        canReorder={items.every((i) => i.status === "saved")}
                    />
                )}

                {/* Tapping the notes opens Edit session with the notes field focused. */}
                <section className={styles.notes}>
                    <h2 className={`text-label-caps ${styles.heading} ${styles.notesHeading}`}>Notes</h2>
                    <button
                        type="button"
                        className={`card text-body ${styles.notesCard} ${session.notes ? "" : styles.notesEmpty}`}
                        aria-label={session.notes ? "Edit notes" : "Add notes"}
                        onClick={() => setSheet("notes")}
                    >
                        {session.notes || "+ Add notes"}
                    </button>
                </section>

                {previous && (
                    <button type="button" className={`card ${styles.previous}`} onClick={() => setSheet("previous")}>
                        <span className={styles.previousText}>
                            <span className={styles.previousTitle}>Previous {categoryLabels[previous.category]} day</span>
                            <span className={`text-secondary ${styles.previousDetail}`}>
                                {[
                                    formatDay(previous.day),
                                    previousCount?.id === previous.id
                                        ? `${previousCount.count} ${previousCount.count === 1 ? "set" : "sets"}`
                                        : null,
                                    previous.notes?.split("\n")[0],
                                ].filter(Boolean).join(" · ")}
                            </span>
                        </span>
                        <ChevronRightIcon size={18} className={styles.previousChevron} />
                    </button>
                )}
            </main>

            <div className={styles.bottom} ref={panelRef}>
                {(undo || notice) && (
                    <div className={`text-body ${styles.toast}`} role="status">
                        {notice ?? `Set ${undo!.number} deleted`}
                        {!notice && undo && (
                            <button
                                type="button"
                                className={styles.undo}
                                onClick={() => {
                                    undoRemove(undo.key);
                                    setUndo(null);
                                }}
                            >
                                Undo
                            </button>
                        )}
                    </div>
                )}
                {jumpTo && !undo && !notice && (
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
                {/* Hidden while a set is open for editing. */}
                {!draft && (
                    <div className={styles.recordBar}>
                        <button
                            type="button"
                            className="btn btn-primary text-button"
                            aria-disabled={feedback !== null}
                            onClick={() => {
                                // Ignore taps while the feedback is shown, so a double tap does not reopen the sheet.
                                if (feedback !== null) return;
                                // Nothing chosen yet (a new session): go straight to Choose exercise.
                                setSheet(exerciseId === null ? "choose" : "record");
                            }}
                        >
                            {feedback ? `✓ ${feedback}` : "Record set"}
                        </button>
                    </div>
                )}
            </div>

            <RecordSheet
                open={sheet === "record"}
                onClose={() => setSheet(null)}
                setNumber={items.length + 1}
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
                />

            <ChooseExerciseSheet
                open={sheet === "choose"}
                onClose={() => setSheet(chooseReturn)}
                exercises={exercises}
                doneToday={doneToday}
                sessionCategory={session.category}
                selectedId={draft ? draft.exercise_id : exerciseId}
                onSelect={(id) => {
                    if (draft) {
                        setDraft({ ...draft, exercise_id: id });
                        setSheet(null);
                    } else {
                        chooseExercise(id);
                        setSheet("record");
                    }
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
                    setLastTimes((current) => ({ ...current, [created.id]: { status: "none" } }));
                    if (draft) {
                        setDraft({ ...draft, exercise_id: created.id });
                        setSheet(null);
                    } else {
                        setExerciseId(created.id);
                        touched.current = false;
                        setSheet("record");
                    }
                }}
            />
            <EditSessionSheet
                open={sheet === "edit-session"}
                onClose={() => setSheet(null)}
                session={session}
                onSaved={(saved) => {
                    setSession(saved);
                    setSheet(null);
                }}
                onTrashed={() => navigate("/")}
            />
            <NotesSheet
                open={sheet === "notes"}
                onClose={() => setSheet(null)}
                session={session}
                onSaved={(saved) => {
                    setSession(saved);
                    setSheet(null);
                }}
            />
            {previous && (
                <PreviousSessionSheet
                    open={sheet === "previous"}
                    onClose={() => setSheet(null)}
                    session={previous}
                    exerciseById={exerciseById}
                />
            )}
        </div>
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

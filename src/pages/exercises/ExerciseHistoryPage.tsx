import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError, api } from "../../api/client.ts";
import type { Exercise, ExerciseHistorySet } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import ExerciseFormSheet from "../../components/ExerciseFormSheet.tsx";
import { ChevronRightIcon, CloudOffIcon, DumbbellIcon } from "../../components/icons.tsx";
import StatusMessage from "../../components/StatusMessage.tsx";
import { formatDay, formatMonth, formatShortDay, groupByMonth, toDay } from "../../lib/dates.ts";
import { formatSetShort, formatWeight } from "../../lib/format.ts";
import { bestSet, groupBySession, type HistorySession } from "../../lib/history.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import styles from "./ExerciseHistoryPage.module.css";
import BackLink from "../../components/BackLink.tsx";

class NotFound extends Error {}

export default function ExerciseHistoryPage() {
    const id = Number(useParams().id);
    // There is no GET /api/exercises/:id, so the exercise is taken from the list.
    const load = useCallback(async () => {
        const [exercises, sets] = await Promise.all([api.exercises.list(), api.exercises.sets(id)]);
        const exercise = exercises.find((e) => e.id === id);
        if (!exercise) throw new NotFound();
        return { exercise, sets };
    }, [id]);
    const [state, reload] = useLoad(load);
    const showPlaceholder = useDelayedFlag(state.status === "loading");

    if (state.status === "success") {
        return <HistoryView key={id} initialExercise={state.data.exercise} sets={state.data.sets} />;
    }

    const notFound = state.status === "error"
        && (state.error instanceof NotFound || (state.error instanceof ApiError && state.error.status === 404));
    return (
        <>
            <TopBar />
            {state.status === "loading" && showPlaceholder && <Placeholder />}
            {state.status === "error" && (notFound ? (
                <StatusMessage
                    icon={<DumbbellIcon size={28} />}
                    title="Exercise not found"
                    text="It may have been deleted."
                    action={<Link to="/exercises" className="btn btn-secondary text-body">Back to Exercises</Link>}
                />
            ) : (
                <StatusMessage
                    icon={<CloudOffIcon size={28} />}
                    title="Couldn't load this exercise"
                    text="Check your connection and try again."
                    action={<button type="button" className="btn btn-secondary text-body" onClick={reload}>Retry</button>}
                />
            ))}
        </>
    );
}

function TopBar({ onEdit }: { onEdit?: () => void }) {
    return (
        <nav className={styles.topBar}>
            <BackLink to="/exercises" label="Exercises" />
            {onEdit && <button type="button" className="link" onClick={onEdit}>Edit</button>}
        </nav>
    );
}

function HistoryView({ initialExercise, sets }: { initialExercise: Exercise; sets: ExerciseHistorySet[] }) {
    const navigate = useNavigate();
    const [exercise, setExercise] = useState(initialExercise);
    const [formOpen, setFormOpen] = useState(false);
    const today = toDay();

    const sessions = useMemo(() => groupBySession(sets), [sets]);
    const months = useMemo(() => groupByMonth(sessions, (s) => s.day), [sessions]);
    const best = useMemo(() => bestSet(sets), [sets]);

    return (
        <>
            <TopBar onEdit={() => setFormOpen(true)} />
            <header className={styles.title}>
                <h1 className={styles.heading}>
                    <span className="text-large-title">{exercise.name}</span>
                    <CategoryChip category={exercise.category} />
                </h1>
                {sessions.length > 0 && (
                    <p className="text-secondary">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</p>
                )}
            </header>

            {sessions.length === 0 ? (
                <StatusMessage
                    icon={<DumbbellIcon size={28} />}
                    title="No sets yet"
                    text="Sets you record for this exercise appear here. An exercise with no sets can be deleted from Edit."
                />
            ) : (
                <div className={styles.list}>
                    {best && (
                        <section className={`card ${styles.best}`} aria-label="Best set">
                            <h2 className="text-label-caps">Best</h2>
                            <p className={styles.bestSet}>
                                {formatWeight(best.weight)} <span className={styles.unit}>kg</span> × {best.reps}
                            </p>
                            <p className="text-secondary">
                                {best.day === today ? `Today · ${formatShortDay(best.day)}` : formatShortDay(best.day)}
                            </p>
                        </section>
                    )}
                    {months.map(({ month, items }) => (
                        <section key={month} className={styles.monthGroup} aria-label={formatMonth(items[0].day)}>
                            <h2 className={`text-label-caps ${styles.month}`}>
                                {formatMonth(items[0].day)} · {items.length}
                            </h2>
                            <ul className="card card-list">
                                {items.map((session) => (
                                    <li key={session.sessionId}>
                                        <SessionRow session={session} isToday={session.day === today} />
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
                initialCategory={exercise.category}
                exercise={exercise}
                onSaved={(saved) => {
                    setExercise(saved);
                    setFormOpen(false);
                }}
                onDeleted={() => navigate("/exercises", { replace: true })}
            />
        </>
    );
}

function SessionRow({ session, isToday }: { session: HistorySession; isToday: boolean }) {
    const best = bestSet(session.sets);
    return (
        <Link to={`/sessions/${session.sessionId}`} className={styles.row}>
            <div className={styles.rowText}>
                <span className={`text-secondary ${isToday ? styles.today : ""}`}>
                    {isToday ? `Today · ${formatDay(session.day)}` : formatDay(session.day)}
                </span>
                <span className={styles.sets}>
                    {session.sets.map((set) => (
                        <span key={set.id} className={set === best ? styles.bestOfDay : undefined}>
                            {formatSetShort(set)}
                        </span>
                    ))}
                </span>
            </div>
            <ChevronRightIcon size={18} className={styles.chevron} />
        </Link>
    );
}

function Placeholder() {
    return (
        <div className={styles.list} aria-busy="true" aria-label="Loading the exercise">
            <div className={styles.title}>
                <div className={styles.bar} style={{ width: 180, height: 28 }} />
            </div>
            <div className={`card ${styles.best}`}>
                <div className={styles.bar} style={{ width: 40 }} />
                <div className={styles.bar} style={{ width: 120, height: 28 }} />
            </div>
            <div className={styles.month}><div className={styles.bar} style={{ width: 120 }} /></div>
            <div className="card card-list">
                {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className={styles.row}>
                        <div className={styles.rowText}>
                            <div className={styles.bar} style={{ width: 90, height: 10 }} />
                            <div className={styles.bar} style={{ width: i % 2 ? "55%" : "70%" }} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

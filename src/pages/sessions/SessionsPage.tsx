import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../../api/client.ts";
import type { Session } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import { CalendarIcon, ChevronRightIcon, CloudOffIcon, SettingsIcon, TrashIcon } from "../../components/icons.tsx";
import StatusMessage from "../../components/StatusMessage.tsx";
import { BottomAction } from "../../components/TabLayout.tsx";
import { formatDay, formatMonth, groupByMonth, toDay } from "../../lib/dates.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import NewSessionSheet from "./NewSessionSheet.tsx";
import SettingsSheet from "./SettingsSheet.tsx";
import styles from "./SessionsPage.module.css";

const loadSessions = () => api.sessions.list();

export default function SessionsPage() {
    const [state, reload] = useLoad(loadSessions);
    const showPlaceholder = useDelayedFlag(state.status === "loading");
    const [sheet, setSheet] = useState<"new" | "settings" | null>(null);
    const navigate = useNavigate();
    const today = toDay();

    const sessions = state.status === "success" ? state.data : null;
    const todaySession = sessions?.find((s) => s.day === today);
    const months = useMemo(() => (sessions ? groupByMonth(sessions, (s) => s.day) : []), [sessions]);

    return (
        <>
            <nav className={styles.topBar}>
                <button type="button" className="link" onClick={() => setSheet("settings")}>
                    <SettingsIcon /> Settings
                </button>
                <Link to="/trash" className="link">
                    <TrashIcon /> Trash
                </Link>
            </nav>

            <header className={styles.title}>
                <h1 className="text-large-title">Sessions</h1>
                {sessions && sessions.length > 0 && (
                    <p className="text-secondary">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</p>
                )}
            </header>

            {state.status === "loading" && showPlaceholder && <Placeholder />}

            {state.status === "error" && (
                <StatusMessage
                    icon={<CloudOffIcon size={28} />}
                    title="Couldn't load sessions"
                    text="Check your connection and try again."
                    action={<button type="button" className="btn btn-secondary text-body" onClick={reload}>Retry</button>}
                />
            )}

            {sessions?.length === 0 && (
                <StatusMessage
                    icon={<CalendarIcon size={28} />}
                    title="No sessions yet"
                    text="Start your first session, then record sets as you go."
                />
            )}

            {months.length > 0 && (
                <div className={styles.list}>
                    {months.map(({ month, items }) => (
                        <section key={month} aria-label={formatMonth(items[0].day)}>
                            <h2 className={`text-label-caps ${styles.month}`}>
                                {formatMonth(items[0].day)} · {items.length}
                            </h2>
                            <ul className="card card-list">
                                {items.map((session) => (
                                    <li key={session.id}>
                                        <SessionRow session={session} isToday={session.day === today} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}

            {/* Hidden on errors, since Start and Continue cannot be told apart. */}
            {state.status !== "error" && (
                <BottomAction>
                    {state.status === "loading" ? (
                        <div className={styles.buttonPlaceholder} aria-hidden="true" />
                    ) : todaySession ? (
                        <button
                            type="button"
                            className="btn btn-primary text-button"
                            onClick={() => navigate(`/sessions/${todaySession.id}`)}
                        >
                            Continue today's session
                        </button>
                    ) : (
                        <button type="button" className="btn btn-primary text-button" onClick={() => setSheet("new")}>
                            Start session
                        </button>
                    )}
                </BottomAction>
            )}

            <NewSessionSheet
                open={sheet === "new"}
                onClose={() => setSheet(null)}
                lastCategory={sessions?.[0]?.category}
            />
            <SettingsSheet open={sheet === "settings"} onClose={() => setSheet(null)} />
        </>
    );
}

function SessionRow({ session, isToday }: { session: Session; isToday: boolean }) {
    const firstLine = session.notes?.split("\n")[0];

    return (
        <Link to={`/sessions/${session.id}`} className={styles.row}>
            <div className={styles.rowText}>
                <span className={`${styles.day} ${isToday ? styles.today : ""}`}>
                    {isToday ? `Today · ${formatDay(session.day)}` : formatDay(session.day)}
                </span>
                {firstLine && <span className={`text-secondary ${styles.notes}`}>{firstLine}</span>}
            </div>
            <CategoryChip category={session.category} />
            <ChevronRightIcon size={18} className={styles.chevron} />
        </Link>
    );
}

// Fixed widths repeat row by row, so the placeholder does not flicker. See "Loading and load errors".
const placeholderWidths = ["45%", "35%", "55%"];

function Placeholder() {
    return (
        <div className={styles.list} aria-busy="true" aria-label="Loading sessions">
            <div className={styles.month}>
                <div className={styles.bar} style={{ width: 120 }} />
            </div>
            <div className="card card-list">
                {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className={styles.row}>
                        <div className={styles.rowText}>
                            <div className={styles.bar} style={{ width: placeholderWidths[i % placeholderWidths.length] }} />
                        </div>
                        <div className={styles.bar} style={{ width: 44, height: 22 }} />
                    </div>
                ))}
            </div>
        </div>
    );
}

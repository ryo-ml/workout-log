import { useMemo, useState } from "react";
import { api } from "../../api/client.ts";
import type { Session } from "../../api/types.ts";
import CategoryChip from "../../components/CategoryChip.tsx";
import ConfirmDialog from "../../components/ConfirmDialog.tsx";
import { CloudOffIcon, TrashIcon } from "../../components/icons.tsx";
import StatusMessage from "../../components/StatusMessage.tsx";
import { categoryLabels } from "../../lib/categories.ts";
import { formatDay, formatShortDay, toDay } from "../../lib/dates.ts";
import { useDelayedFlag, useLoad } from "../../lib/useLoad.ts";
import styles from "./TrashPage.module.css";
import BackLink from "../../components/BackLink.tsx";

const loadTrash = () => api.trash.list();

/** "Moved to trash today" or "Moved to trash Dec 4", in local time. deleted_at is UTC. */
function movedToTrash(deletedAt: string | null): string {
    if (!deletedAt) return "Moved to trash";
    const day = toDay(new Date(deletedAt));
    return day === toDay() ? "Moved to trash today" : `Moved to trash ${formatShortDay(day)}`;
}

export default function TrashPage() {
    const [state, reload] = useLoad(loadTrash);
    const showPlaceholder = useDelayedFlag(state.status === "loading");
    // Sessions restored or deleted on this screen, until the list is loaded again.
    const [removed, setRemoved] = useState<Set<number>>(new Set());
    const [busy, setBusy] = useState<number | null>(null);
    const [errors, setErrors] = useState<Record<number, string>>({});
    const [confirming, setConfirming] = useState<Session | null>(null);
    const today = toDay();

    const sessions = useMemo(
        () => (state.status === "success" ? state.data.filter((s) => !removed.has(s.id)) : null),
        [state, removed],
    );

    const run = async (session: Session, action: () => Promise<unknown>, message: string) => {
        setBusy(session.id);
        setErrors((current) => {
            const next = { ...current };
            delete next[session.id];
            return next;
        });
        try {
            await action();
            // The session leaves the list, and the user stays on Trash. See "Transitions".
            setRemoved((current) => new Set(current).add(session.id));
        } catch {
            setErrors((current) => ({ ...current, [session.id]: message }));
        } finally {
            setBusy(null);
        }
    };

    return (
        <>
            <nav className={styles.topBar}>
                <BackLink to="/" label="Sessions" />
            </nav>

            <header className={styles.title}>
                <h1 className="text-large-title">Trash</h1>
                {sessions && sessions.length > 0 && (
                    <p className="text-secondary">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</p>
                )}
            </header>

            {state.status === "loading" && showPlaceholder && <Placeholder />}

            {state.status === "error" && (
                <StatusMessage
                    icon={<CloudOffIcon size={28} />}
                    title="Couldn't load the trash"
                    text="Check your connection and try again."
                    action={<button type="button" className="btn btn-secondary text-body" onClick={reload}>Retry</button>}
                />
            )}

            {sessions?.length === 0 && (
                <StatusMessage
                    icon={<TrashIcon size={28} />}
                    title="Trash is empty"
                    text="Sessions you move to the trash appear here until you restore them or delete them forever."
                />
            )}

            {sessions && sessions.length > 0 && (
                <div className={styles.list}>
                    {sessions.map((session) => (
                        <section key={session.id} className={`card ${styles.card}`} aria-label={formatDay(session.day)}>
                            <div className={styles.cardTop}>
                                <span className={`${styles.day} ${session.day === today ? styles.today : ""}`}>
                                    {session.day === today ? `Today · ${formatDay(session.day)}` : formatDay(session.day)}
                                </span>
                                <CategoryChip category={session.category} />
                            </div>
                            {session.notes && <p className={`text-secondary ${styles.notes}`}>{session.notes}</p>}
                            <p className="text-secondary">{movedToTrash(session.deleted_at)}</p>
                            {errors[session.id] && (
                                <p className={`text-secondary ${styles.error}`} role="alert">{errors[session.id]}</p>
                            )}
                            <div className={styles.actions}>
                                <button
                                    type="button"
                                    className="btn btn-secondary text-body"
                                    disabled={busy === session.id}
                                    onClick={() => void run(
                                        session,
                                        () => api.trash.restore(session.id),
                                        "Couldn't restore the session. Check your connection and try again.",
                                    )}
                                >
                                    Restore
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-destructive text-body"
                                    disabled={busy === session.id}
                                    onClick={() => setConfirming(session)}
                                >
                                    Delete forever
                                </button>
                            </div>
                        </section>
                    ))}
                    <p className={`text-secondary ${styles.footnote}`}>
                        Sessions stay here until you delete them forever. Restoring brings back the session and its sets.
                    </p>
                </div>
            )}

            <ConfirmDialog
                open={confirming !== null}
                title="Delete this session forever?"
                text={confirming
                    ? `${formatDay(confirming.day)} (${categoryLabels[confirming.category]}) and its sets will be deleted. This cannot be undone.`
                    : ""}
                confirmLabel="Delete forever"
                busy={confirming !== null && busy === confirming.id}
                onCancel={() => setConfirming(null)}
                onConfirm={() => {
                    if (!confirming) return;
                    const session = confirming;
                    setConfirming(null);
                    void run(
                        session,
                        () => api.trash.delete(session.id),
                        "Couldn't delete the session. Check your connection and try again.",
                    );
                }}
            />
        </>
    );
}

function Placeholder() {
    return (
        <div className={styles.list} aria-busy="true" aria-label="Loading the trash">
            {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className={`card ${styles.card}`}>
                    <div className={styles.cardTop}>
                        <div className={styles.bar} style={{ width: i % 2 ? 110 : 90 }} />
                        <div className={styles.bar} style={{ width: 44, height: 22 }} />
                    </div>
                    <div className={styles.bar} style={{ width: 140, height: 10 }} />
                    <div className={styles.actions}>
                        <div className={styles.bar} style={{ flex: 1, height: 48, borderRadius: 16 }} />
                        <div className={styles.bar} style={{ flex: 1, height: 48, borderRadius: 16 }} />
                    </div>
                </div>
            ))}
        </div>
    );
}

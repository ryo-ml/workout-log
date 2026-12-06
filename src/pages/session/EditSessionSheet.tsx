import { useState } from "react";
import { api } from "../../api/client.ts";
import type { Session } from "../../api/types.ts";
import CategoryPicker from "../../components/CategoryPicker.tsx";
import Sheet from "../../components/Sheet.tsx";
import styles from "./EditSessionSheet.module.css";

/**
 * Change the day, category or notes, or move the session to the trash.
 * Move to trash needs no confirmation, because the session can be restored from Trash.
 */
export default function EditSessionSheet({ open, onClose, session, onSaved, onTrashed, focusNotes = false }: {
    open: boolean;
    /** Opened by tapping the notes: the notes field gets the focus. */
    focusNotes?: boolean;
    onClose: () => void;
    session: Session;
    onSaved: (session: Session) => void;
    onTrashed: () => void;
}) {
    const formId = "edit-session-form";
    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Edit session"
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
            trailing={<button type="submit" form={formId} className="link">Save</button>}
        >
            <EditSessionForm id={formId} session={session} onSaved={onSaved} onTrashed={onTrashed} focusNotes={focusNotes} />
        </Sheet>
    );
}

function EditSessionForm({ id, session, onSaved, onTrashed, focusNotes }: {
    id: string;
    focusNotes: boolean;
    session: Session;
    onSaved: (session: Session) => void;
    onTrashed: () => void;
}) {
    const [day, setDay] = useState(session.day);
    const [category, setCategory] = useState(session.category);
    const [notes, setNotes] = useState(session.notes ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async (action: () => Promise<void>, message: string) => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            await action();
        } catch {
            setError(message);
            setBusy(false);
        }
    };

    const save = () => run(async () => {
        onSaved(await api.sessions.update(session.id, { day, category, notes }));
    }, "Couldn't save the session. Check your connection and try again.");

    const moveToTrash = () => run(async () => {
        await api.sessions.delete(session.id);
        onTrashed();
    }, "Couldn't move the session to the trash. Check your connection and try again.");

    return (
        <form
            id={id}
            className={styles.form}
            onSubmit={(e) => {
                e.preventDefault();
                void save();
            }}
        >
            <label className={styles.field}>
                <span className="text-label-caps">Day</span>
                <input
                    type="date"
                    className={`text-body ${styles.input}`}
                    value={day}
                    required
                    onChange={(e) => setDay(e.target.value)}
                />
            </label>
            <div className={styles.field}>
                <span className="text-label-caps" id="edit-session-category">Category</span>
                <CategoryPicker value={category} onChange={setCategory} labelledBy="edit-session-category" />
            </div>
            <label className={styles.field}>
                <span className="text-label-caps">Notes</span>
                <textarea
                    className={`text-body ${styles.input} ${styles.notes}`}
                    value={notes}
                    placeholder="Add notes"
                    rows={3}
                    data-autofocus={focusNotes ? true : undefined}
                    onChange={(e) => setNotes(e.target.value)}
                />
            </label>
            {error && <p className={`text-secondary ${styles.error}`} role="alert">{error}</p>}
            <button type="button" className="btn btn-destructive text-body" disabled={busy} onClick={() => void moveToTrash()}>
                Move to trash
            </button>
        </form>
    );
}

import { useState } from "react";
import { api } from "../../api/client.ts";
import type { Session } from "../../api/types.ts";
import Sheet from "../../components/Sheet.tsx";
import styles from "./NotesSheet.module.css";

/**
 * Opened by tapping the notes on Session: only the notes, ready to type.
 * The day and the category are changed with Edit. See "Sheets" in docs/screens.md.
 */
export default function NotesSheet({ open, onClose, session, onSaved }: {
    open: boolean;
    onClose: () => void;
    session: Session;
    onSaved: (session: Session) => void;
}) {
    const formId = "notes-form";
    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Notes"
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
            trailing={<button type="submit" form={formId} className="link">Save</button>}
        >
            <NotesForm id={formId} session={session} onSaved={onSaved} />
        </Sheet>
    );
}

function NotesForm({ id, session, onSaved }: {
    id: string;
    session: Session;
    onSaved: (session: Session) => void;
}) {
    const [notes, setNotes] = useState(session.notes ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = async () => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            onSaved(await api.sessions.update(session.id, { notes }));
        } catch {
            setError("Couldn't save the notes. Check your connection and try again.");
            setBusy(false);
        }
    };

    return (
        <form
            id={id}
            className={styles.form}
            onSubmit={(e) => {
                e.preventDefault();
                void save();
            }}
        >
            <textarea
                className={`text-body ${styles.notes}`}
                aria-label="Notes"
                value={notes}
                placeholder="Add notes"
                data-autofocus
                onChange={(e) => setNotes(e.target.value)}
            />
            {error && <p className={`text-secondary ${styles.error}`} role="alert">{error}</p>}
        </form>
    );
}

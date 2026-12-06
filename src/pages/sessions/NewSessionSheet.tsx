import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../api/client.ts";
import type { Category } from "../../api/types.ts";
import CategoryPicker from "../../components/CategoryPicker.tsx";
import Sheet from "../../components/Sheet.tsx";
import { nextCategory } from "../../lib/categories.ts";
import { toDay } from "../../lib/dates.ts";
import styles from "./NewSessionSheet.module.css";

/** Choose the day and category, then go straight to the new session. */
export default function NewSessionSheet({ open, onClose, lastCategory }: {
    open: boolean;
    onClose: () => void;
    /** The category of the newest session. The new one starts with the next category. */
    lastCategory: Category | undefined;
}) {
    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="New session"
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
        >
            <NewSessionForm initialCategory={nextCategory(lastCategory)} />
        </Sheet>
    );
}

function NewSessionForm({ initialCategory }: { initialCategory: Category }) {
    const [day, setDay] = useState(toDay);
    const [category, setCategory] = useState(initialCategory);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    const start = async () => {
        setSaving(true);
        setError(null);
        try {
            const session = await api.sessions.create({ day, category });
            navigate(`/sessions/${session.id}`);
        } catch {
            setError("Couldn't start the session. Check your connection and try again.");
            setSaving(false);
        }
    };

    return (
        <form
            className={styles.form}
            onSubmit={(e) => {
                e.preventDefault();
                void start();
            }}
        >
            <label className={styles.field}>
                <span className="text-label-caps">Day</span>
                <input
                    type="date"
                    className={`text-body ${styles.input}`}
                    value={day}
                    max={toDay()}
                    required
                    onChange={(e) => setDay(e.target.value)}
                />
            </label>

            <div className={styles.field}>
                <span className="text-label-caps" id="new-session-category">Category</span>
                <CategoryPicker value={category} onChange={setCategory} labelledBy="new-session-category" />
            </div>

            {error && <p className={`text-secondary ${styles.error}`} role="alert">{error}</p>}

            <button type="submit" className="btn btn-primary text-button" disabled={saving || !day}>
                Start session
            </button>
        </form>
    );
}

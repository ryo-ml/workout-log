import { useEffect, useRef } from "react";
import styles from "./ConfirmDialog.module.css";

/**
 * A centered dialog for an action that cannot be undone.
 * Cancel has the focus at first, so Enter does not run the action by accident.
 */
export default function ConfirmDialog({ open, title, text, confirmLabel, busy, onConfirm, onCancel }: {
    open: boolean;
    title: string;
    text: string;
    confirmLabel: string;
    busy?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) {
            dialog.showModal();
            cancelRef.current?.focus();
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    return (
        <dialog
            ref={ref}
            className={styles.dialog}
            aria-labelledby="confirm-title"
            aria-describedby="confirm-text"
            onCancel={(e) => {
                e.preventDefault();
                onCancel();
            }}
        >
            <h2 id="confirm-title" className="text-headline">{title}</h2>
            <p id="confirm-text" className="text-secondary">{text}</p>
            <div className={styles.actions}>
                <button ref={cancelRef} type="button" className={`btn text-body ${styles.cancel}`} onClick={onCancel}>
                    Cancel
                </button>
                <button type="button" className={`btn text-body ${styles.confirm}`} disabled={busy} onClick={onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        </dialog>
    );
}

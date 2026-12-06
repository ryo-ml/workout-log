import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import styles from "./Sheet.module.css";

/** How far the sheet must be dragged down before it closes on release. */
const CLOSE_DISTANCE = 100;

/**
 * A panel that slides up from the bottom. See "Sheets" in docs/screens.md.
 * Escape, a tap on the backdrop and dragging the top of the sheet down all call onClose, the same as Cancel.
 * The children are rendered only while the sheet is open, so their state starts fresh each time.
 * Mark a field with data-autofocus to focus it when the sheet opens, with the cursor at the end of its text.
 */
export default function Sheet({ open, onClose, title, leading, trailing, children }: {
    open: boolean;
    onClose: () => void;
    title: string;
    /** Usually Cancel. */
    leading?: ReactNode;
    /** Usually Save or Done. */
    trailing?: ReactNode;
    children: ReactNode;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const dragStart = useRef<number | null>(null);
    const [dragY, setDragY] = useState(0);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) {
            dialog.showModal();
            // showModal focuses the first button (Cancel). Focus the field marked data-autofocus instead,
            // or the sheet itself, so no button shows a focus ring when the sheet opens.
            const field = dialog.querySelector<HTMLElement>("[data-autofocus]");
            (field ?? dialog).focus();
            // A field that already has text gets the cursor at its end, ready to add more.
            if (field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && field.type === "text")) {
                field.setSelectionRange(field.value.length, field.value.length);
            }
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    const onPointerDown = (e: PointerEvent<HTMLElement>) => {
        dragStart.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        if (dragStart.current !== null) {
            setDragY(Math.max(0, e.clientY - dragStart.current));
        }
    };
    const onPointerUp = () => {
        if (dragStart.current === null) return;
        dragStart.current = null;
        if (dragY > CLOSE_DISTANCE) {
            onClose();
        }
        setDragY(0);
    };

    return (
        <dialog
            ref={ref}
            className={styles.sheet}
            aria-label={title}
            tabIndex={-1}
            style={dragY ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
            onCancel={(e) => {
                // Escape: let React decide, so open stays the source of truth.
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                // A click on the dialog element itself is a click on the backdrop.
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className={styles.top}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
            >
                <div className={styles.grabber} aria-hidden="true" />
                <div className={styles.header}>
                    <div className={styles.leading}>{leading}</div>
                    <h2 className="text-headline">{title}</h2>
                    <div className={styles.trailing}>{trailing}</div>
                </div>
            </div>
            {open && <div className={styles.body}>{children}</div>}
        </dialog>
    );
}

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ExerciseWithLast } from "../../api/types.ts";
import { ChevronDownIcon, ChevronUpIcon, GripIcon, TrashIcon } from "../../components/icons.tsx";
import { formatSet } from "../../lib/format.ts";
import ExercisePicker from "./ExercisePicker.tsx";
import NumberStepper from "./NumberStepper.tsx";
import type { SetItem, SetValues } from "./useSessionSets.ts";
import styles from "./SetList.module.css";

/** Width of the trash button revealed by a partial swipe. */
const TRASH_WIDTH = 72;
/** Movement before a touch counts as a swipe or a scroll, not a tap. */
const SLOP = 8;

export type EditDraft = SetValues & { key: string };

/**
 * Today's sets. A set is fixed, deleted and reordered here, without a sheet.
 * See "Editing sets" in docs/screens.md.
 */
export default function SetList({ items, exerciseById, highlightKey, draft, onOpen, onDraft, onDone, onDelete, onRetry, onChangeExercise, onMove, canReorder }: {
    items: SetItem[];
    exerciseById: Map<number, ExerciseWithLast>;
    highlightKey: string | null;
    /** The set open for editing, with its changed values. */
    draft: EditDraft | null;
    onOpen: (key: string) => void;
    onDraft: (values: Partial<SetValues>) => void;
    onDone: () => void;
    onDelete: (key: string) => void;
    onRetry: (key: string) => void;
    /** Opens Choose exercise for the set being edited. */
    onChangeExercise: () => void;
    onMove: (key: string, toIndex: number) => void;
    /** False while some sets are not saved: they have no position on the server yet. */
    canReorder: boolean;
}) {
    const [swipedKey, setSwipedKey] = useState<string | null>(null);
    const [drag, setDrag] = useState<{ key: string; from: number; dy: number; rowHeight: number } | null>(null);
    const dragStartY = useRef(0);

    const dragTarget = drag
        ? Math.max(0, Math.min(items.length - 1, drag.from + Math.round(drag.dy / drag.rowHeight)))
        : -1;

    // While dragging, the rows between the old and new place move aside to show where the set will go.
    const shiftFor = (index: number) => {
        if (!drag || index === drag.from) return 0;
        if (drag.from < dragTarget && index > drag.from && index <= dragTarget) return -drag.rowHeight;
        if (dragTarget < drag.from && index >= dragTarget && index < drag.from) return drag.rowHeight;
        return 0;
    };

    return (
        <ol className={`card card-list ${styles.list}`}>
            {items.map((item, index) => {
                const name = exerciseById.get(item.exercise_id)?.name ?? "Unknown exercise";
                if (draft?.key === item.key) {
                    return (
                        <EditRow
                            key={item.key}
                            number={index + 1}
                            draft={draft}
                            exercise={exerciseById.get(draft.exercise_id)}
                            onDraft={onDraft}
                            onDone={onDone}
                            onDelete={() => onDelete(item.key)}
                            onChangeExercise={onChangeExercise}
                        />
                    );
                }
                const dragging = drag?.key === item.key;
                return (
                    <SwipeRow
                        key={item.key}
                        itemKey={item.key}
                        open={swipedKey === item.key}
                        onOpenChange={(open) => setSwipedKey(open ? item.key : null)}
                        onTap={() => {
                            if (swipedKey) {
                                setSwipedKey(null);
                            } else {
                                onOpen(item.key);
                            }
                        }}
                        onDelete={() => {
                            setSwipedKey(null);
                            onDelete(item.key);
                        }}
                        highlighted={item.key === highlightKey}
                        style={{
                            transform: `translateY(${dragging ? drag.dy : shiftFor(index)}px)`,
                            transition: dragging ? "none" : undefined,
                            zIndex: dragging ? 2 : undefined,
                        }}
                        className={dragging ? styles.dragging : undefined}
                    >
                        {canReorder && (
                            <span
                                className={styles.handle}
                                role="button"
                                aria-label={`Move set ${index + 1}`}
                                onPointerDown={(e) => {
                                    e.stopPropagation();
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                    dragStartY.current = e.clientY;
                                    const row = e.currentTarget.closest("li");
                                    setDrag({ key: item.key, from: index, dy: 0, rowHeight: row?.offsetHeight ?? 52 });
                                }}
                                onPointerMove={(e) => {
                                    if (drag?.key === item.key) setDrag({ ...drag, dy: e.clientY - dragStartY.current });
                                }}
                                onPointerUp={() => {
                                    if (drag?.key === item.key && dragTarget !== drag.from) onMove(item.key, dragTarget);
                                    setDrag(null);
                                }}
                                onPointerCancel={() => setDrag(null)}
                            >
                                <GripIcon size={18} />
                            </span>
                        )}
                        <span className={`text-secondary ${styles.number}`}>{index + 1}</span>
                        <span className={styles.rowText}>
                            <span className={`text-body ${styles.name}`}>{name}</span>
                            {item.status === "unsent" && <span className="text-secondary">Not sent</span>}
                            {item.status === "failed" && (
                                <button
                                    type="button"
                                    className={`text-secondary ${styles.failed}`}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRetry(item.key);
                                    }}
                                >
                                    Not saved · Retry
                                </button>
                            )}
                        </span>
                        <span className={`text-body ${styles.set}`}>{formatSet(item)}</span>
                        <ChevronDownIcon size={16} className={styles.chevron} />
                    </SwipeRow>
                );
            })}
        </ol>
    );
}

/**
 * A row that can be swiped to the left. A partial swipe reveals the trash button and stops there;
 * a swipe past half the width deletes on release. Only the left is used, because iOS Safari uses
 * a swipe from the left edge for Back.
 */
function SwipeRow({ itemKey, open, onOpenChange, onTap, onDelete, highlighted, style, className, children }: {
    itemKey: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onTap: () => void;
    onDelete: () => void;
    highlighted: boolean;
    style?: React.CSSProperties;
    className?: string;
    children: React.ReactNode;
}) {
    const [dx, setDx] = useState<number | null>(null);
    const gesture = useRef<{ x: number; y: number; axis: "x" | "y" | null } | null>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const offset = dx ?? (open ? -TRASH_WIDTH : 0);

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        gesture.current = { x: e.clientX, y: e.clientY, axis: null };
    };
    const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesture.current;
        if (!g) return;
        const moveX = e.clientX - g.x;
        const moveY = e.clientY - g.y;
        if (g.axis === null) {
            if (Math.abs(moveX) < SLOP && Math.abs(moveY) < SLOP) return;
            g.axis = Math.abs(moveX) > Math.abs(moveY) ? "x" : "y";
            if (g.axis === "x") e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (g.axis === "x") {
            const width = contentRef.current?.offsetWidth ?? 320;
            setDx(Math.max(-width, Math.min(0, (open ? -TRASH_WIDTH : 0) + moveX)));
        }
    };
    const onPointerUp = () => {
        const g = gesture.current;
        gesture.current = null;
        if (!g) return;
        if (g.axis === null) {
            onTap();
            return;
        }
        if (g.axis === "x" && dx !== null) {
            const width = contentRef.current?.offsetWidth ?? 320;
            if (-dx > width / 2) {
                onDelete();
            } else {
                onOpenChange(-dx > TRASH_WIDTH / 2);
            }
        }
        setDx(null);
    };

    return (
        <li data-key={itemKey} className={`${styles.row} ${className ?? ""}`} style={style}>
            <button
                type="button"
                // Hidden at rest, so its red does not show at the rounded corners of the card.
                className={`${styles.trash} ${offset === 0 ? styles.trashHidden : ""}`}
                aria-label="Delete set" tabIndex={open ? 0 : -1} onClick={onDelete}>
                <TrashIcon size={22} />
            </button>
            <div
                ref={contentRef}
                className={`${styles.content} ${highlighted ? styles.highlighted : ""}`}
                style={{ transform: `translateX(${offset}px)`, transition: dx === null ? undefined : "none" }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                    gesture.current = null;
                    setDx(null);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onTap();
                    }
                }}
                role="button"
                tabIndex={0}
                aria-label="Open set"
            >
                {children}
            </div>
        </li>
    );
}

/** A set opened in place: exercise, weight and reps, Delete set and Done. */
function EditRow({ number, draft, exercise, onDraft, onDone, onDelete, onChangeExercise }: {
    number: number;
    draft: EditDraft;
    exercise: ExerciseWithLast | undefined;
    onDraft: (values: Partial<SetValues>) => void;
    onDone: () => void;
    onDelete: () => void;
    onChangeExercise: () => void;
}) {
    const rowRef = useRef<HTMLLIElement>(null);
    const headerPressed = useRef(false);
    useCloseOnOutsideTap(rowRef, onDone);

    return (
        <li ref={rowRef} data-key={draft.key} className={`${styles.row} ${styles.editRow}`} aria-label={`Editing set ${number}`}>
            {/* The whole header closes the set, like a tap on the row opened it. */}
            <button
                type="button"
                className={styles.editHeader}
                aria-label="Close set"
                // Only a press that starts on the header: the tap that opened the set ends with a click
                // where the header now is, and must not close it again.
                onPointerDown={() => {
                    headerPressed.current = true;
                }}
                onPointerUp={() => {
                    if (headerPressed.current) onDone();
                    headerPressed.current = false;
                }}
                onPointerLeave={() => {
                    headerPressed.current = false;
                }}
                // A click with no pointer is the keyboard (Enter or Space).
                onClick={(e) => {
                    if (e.detail === 0) onDone();
                }}
            >
                <span className="text-label-caps">Set {number}</span>
                <ChevronUpIcon size={16} className={styles.close} />
            </button>
            <ExercisePicker name={exercise?.name ?? "Unknown exercise"} onChange={onChangeExercise} />
            <div className={styles.steppers}>
                <NumberStepper
                    label="Weight (kg)"
                    hint={exercise ? `± ${exercise.weight_step} kg` : undefined}
                    value={draft.weight}
                    onChange={(weight) => onDraft({ weight })}
                    step={exercise?.weight_step ?? 2.5}
                    min={0}
                    decimal
                    compact
                />
                <NumberStepper
                    label="Reps"
                    value={draft.reps}
                    onChange={(reps) => onDraft({ reps })}
                    step={1}
                    min={1}
                    decimal={false}
                    compact
                />
            </div>
            <div className={styles.editActions}>
                <button type="button" className="btn btn-destructive text-body" onClick={onDelete}>Delete set</button>
                <button type="button" className="btn btn-primary text-body" onClick={onDone}>Done</button>
            </div>
        </li>
    );
}

/**
 * Closes the set being edited, keeping the changes, on a tap outside it or on Escape.
 * Changes in the list apply as they are made: see "Saving changes" in docs/screens.md.
 *
 * - Only a tap closes it: a touch that moves is a scroll.
 * - A tap on another set is left to that set, which saves this one and opens itself.
 * - Taps in a sheet are ignored: Choose exercise is opened from this set.
 */
function useCloseOnOutsideTap(rowRef: React.RefObject<HTMLElement | null>, onClose: () => void) {
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    }, [onClose]);

    useEffect(() => {
        let start: { x: number; y: number } | null = null;
        const ignored = (target: EventTarget | null) => {
            if (!(target instanceof Element)) return true;
            if (rowRef.current?.contains(target)) return true;
            if (target.closest("dialog")) return true;
            // Another set in the list handles its own tap.
            return target.closest("[data-key]") !== null;
        };
        const onDown = (e: globalThis.PointerEvent) => {
            start = ignored(e.target) || document.querySelector("dialog[open]") ? null : { x: e.clientX, y: e.clientY };
        };
        const onUp = (e: globalThis.PointerEvent) => {
            if (!start) return;
            const moved = Math.abs(e.clientX - start.x) > SLOP || Math.abs(e.clientY - start.y) > SLOP;
            start = null;
            if (!moved) close.current();
        };
        const onCancel = () => {
            start = null;
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !document.querySelector("dialog[open]")) close.current();
        };
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("pointerup", onUp);
        document.addEventListener("pointercancel", onCancel);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onDown);
            document.removeEventListener("pointerup", onUp);
            document.removeEventListener("pointercancel", onCancel);
            document.removeEventListener("keydown", onKey);
        };
    }, [rowRef]);
}

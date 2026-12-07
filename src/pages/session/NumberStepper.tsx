import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MinusIcon, PlusIcon } from "../../components/icons.tsx";
import { formatWeight, roundWeight } from "../../lib/format.ts";
import styles from "./NumberStepper.module.css";

/** Holding − or + steps once, then repeats after this delay... */
const REPEAT_DELAY_MS = 400;
/** ...at this interval. */
const REPEAT_INTERVAL_MS = 80;

/**
 * A label, then −, the value and +. Tapping the value opens the keypad.
 * Holding − or + keeps stepping.
 * See "Entering weight and reps" in docs/screens.md.
 */
export default function NumberStepper({ label, hint, value, onChange, step, min, decimal, disabled, compact }: {
    label: string;
    /** Under the label, such as "± 2.5 kg". */
    hint?: string;
    value: number;
    onChange: (value: number) => void;
    step: number;
    min: number;
    /** Weight takes decimals; reps are whole numbers. */
    decimal: boolean;
    disabled?: boolean;
    /** 48 × 48 buttons, for editing a set in the list, where the row is narrower. */
    compact?: boolean;
}) {
    // The text being typed. null while the field is not being edited.
    const [draft, setDraft] = useState<string | null>(null);

    // While a button is held, steps run from timers, after renders that the closure has not seen.
    const latest = useRef({ value, onChange });
    useLayoutEffect(() => {
        latest.current = { value, onChange };
    }, [value, onChange]);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const stopRepeat = () => {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
    };
    useEffect(() => stopRepeat, []);

    // Valid values are passed up while typing, not only on blur: on iOS Safari, tapping Record set
    // does not always blur the field first, and the set must be recorded with what was typed.
    const parse = (text: string): number | null => {
        const parsed = Number(text.replace(",", "."));
        if (text.trim() === "" || !Number.isFinite(parsed) || parsed < min) return null;
        return decimal ? roundWeight(parsed) : Math.round(parsed);
    };

    /** Steps once. Returns false when the value is already at the minimum. */
    const change = (delta: number): boolean => {
        const current = latest.current.value;
        const next = Math.max(min, roundWeight(current + delta));
        if (next === current) return false;
        latest.current.value = next;
        latest.current.onChange(next);
        return true;
    };

    const startRepeat = (delta: number) => {
        stopRepeat();
        if (!change(delta)) return;
        const repeat = (delay: number) => {
            timer.current = setTimeout(() => {
                if (change(delta)) repeat(REPEAT_INTERVAL_MS);
                else timer.current = null;
            }, delay);
        };
        repeat(REPEAT_DELAY_MS);
    };

    const stepButton = (delta: number, ariaLabel: string, isDisabled: boolean | undefined, icon: ReactNode) => (
        <button
            type="button"
            className={styles.button}
            aria-label={ariaLabel}
            disabled={isDisabled}
            onPointerDown={(e) => {
                if (e.button === 0) startRepeat(delta);
            }}
            onPointerUp={stopRepeat}
            onPointerLeave={stopRepeat}
            onPointerCancel={stopRepeat}
            // A long press would otherwise open the context menu.
            onContextMenu={(e) => e.preventDefault()}
            // Pointer presses are handled above; a click with no pointer is the keyboard (Enter or Space).
            onClick={(e) => {
                if (e.detail === 0) change(delta);
            }}
        >
            {icon}
        </button>
    );

    return (
        <div className={`${styles.row} ${compact ? styles.compact : ""}`}>
            <div className={styles.label}>
                <span className="text-body">{label}</span>
                {hint && <span className={styles.hint}>{hint}</span>}
            </div>
            <div className={styles.control}>
                {stepButton(-step, `Decrease ${label.toLowerCase()}`, disabled || value <= min, <MinusIcon size={22} />)}
                <input
                    className={`text-value ${styles.value}`}
                    aria-label={label}
                    inputMode={decimal ? "decimal" : "numeric"}
                    enterKeyHint="done"
                    disabled={disabled}
                    value={draft ?? formatWeight(value)}
                    // While typing, the current value shows faintly until a digit replaces it.
                    placeholder={formatWeight(value)}
                    // Starts empty instead of selecting the value: on iOS a selection brings up
                    // the blue highlight and the Copy menu. Leaving it empty keeps the value.
                    onFocus={() => setDraft("")}
                    onChange={(e) => {
                        setDraft(e.target.value);
                        const parsed = parse(e.target.value);
                        if (parsed !== null) onChange(parsed);
                    }}
                    // An invalid or empty entry falls back to the last valid value.
                    onBlur={() => setDraft(null)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    // Only typed digits: no copy, cut or paste, and no menu for them on a long press.
                    onCopy={(e) => e.preventDefault()}
                    onCut={(e) => e.preventDefault()}
                    onPaste={(e) => e.preventDefault()}
                    onContextMenu={(e) => e.preventDefault()}
                />
                {stepButton(step, `Increase ${label.toLowerCase()}`, disabled, <PlusIcon size={22} />)}
            </div>
        </div>
    );
}

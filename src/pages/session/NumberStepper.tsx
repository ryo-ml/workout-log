import { useState } from "react";
import { formatWeight, roundWeight } from "../../lib/format.ts";
import styles from "./NumberStepper.module.css";

/**
 * A label, then −, the value and +. Tapping the value opens the keypad.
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

    // Valid values are passed up while typing, not only on blur: on iOS Safari, tapping Record set
    // does not always blur the field first, and the set must be recorded with what was typed.
    const parse = (text: string): number | null => {
        const parsed = Number(text.replace(",", "."));
        if (text.trim() === "" || !Number.isFinite(parsed) || parsed < min) return null;
        return decimal ? roundWeight(parsed) : Math.round(parsed);
    };

    const change = (delta: number) => onChange(Math.max(min, roundWeight(value + delta)));

    return (
        <div className={styles.row}>
            <div className={styles.label}>
                <span className="text-body">{label}</span>
                {hint && <span className="text-secondary">{hint}</span>}
            </div>
            <button
                type="button"
                className={`btn btn-secondary ${styles.button} ${compact ? styles.compact : ""}`}
                aria-label={`Decrease ${label.toLowerCase()}`}
                disabled={disabled || value <= min}
                onClick={() => change(-step)}
            >
                −
            </button>
            <input
                className={`text-value ${styles.value}`}
                aria-label={label}
                inputMode={decimal ? "decimal" : "numeric"}
                enterKeyHint="done"
                disabled={disabled}
                value={draft ?? formatWeight(value)}
                onFocus={(e) => {
                    setDraft(formatWeight(value));
                    e.target.select();
                }}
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
            />
            <button
                type="button"
                className={`btn btn-secondary ${styles.button} ${compact ? styles.compact : ""}`}
                aria-label={`Increase ${label.toLowerCase()}`}
                disabled={disabled}
                onClick={() => change(step)}
            >
                +
            </button>
        </div>
    );
}

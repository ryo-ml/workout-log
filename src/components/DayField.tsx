import { formatDay, toDay } from "../lib/dates.ts";
import { CalendarIcon } from "./icons.tsx";
import styles from "./DayField.module.css";

/**
 * The day of a session, written out ("Today, Fri, Dec 5"), with the system date picker on tap.
 * The native date input lies on top, invisible, so the picker and its accessibility come from the browser.
 */
export default function DayField({ value, onChange, max, labelledBy }: {
    /** "YYYY-MM-DD" */
    value: string;
    onChange: (day: string) => void;
    max?: string;
    labelledBy: string;
}) {
    const text = value === toDay() ? `Today, ${formatDay(value)}` : formatDay(value);
    return (
        <div className={styles.field}>
            <span className={`text-body ${styles.text}`} aria-hidden="true">{text}</span>
            {/* A calendar, not a ⌄: tapping opens a date picker, not a list of choices. */}
            <CalendarIcon size={18} className={styles.icon} />
            <input
                type="date"
                className={styles.input}
                aria-labelledby={labelledBy}
                value={value}
                max={max}
                required
                // A tap on the text part of a date input does not open the picker in desktop browsers.
                onClick={(e) => {
                    try {
                        e.currentTarget.showPicker();
                    } catch {
                        // Not supported, or not allowed here: the browser's own behaviour stays.
                    }
                }}
                // Clearing the date is not a choice: a session always has a day.
                onChange={(e) => {
                    if (e.target.value) onChange(e.target.value);
                }}
            />
        </div>
    );
}

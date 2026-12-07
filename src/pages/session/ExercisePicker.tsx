import { ChevronRightIcon } from "../../components/icons.tsx";
import styles from "./ExercisePicker.module.css";

/**
 * The exercise of a set in a gray box, with Change ›. The whole box opens Choose exercise.
 * A ›, not a ⌄: it goes to another sheet rather than opening a list in place.
 * Used in the Record set sheet and in a set being edited in the list, so both look the same.
 */
export default function ExercisePicker({ name, onChange }: {
    /** null when no exercise is chosen yet. */
    name: string | null;
    onChange: () => void;
}) {
    return (
        <button type="button" className={styles.picker} onClick={onChange}>
            <span className={`text-body ${styles.name}`}>{name ?? "Choose exercise"}</span>
            <span className={`text-body ${styles.change}`}>
                {name === null ? "Choose" : "Change"}
                <ChevronRightIcon size={16} />
            </span>
        </button>
    );
}

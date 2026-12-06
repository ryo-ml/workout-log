import type { Exercise } from "../../api/types.ts";
import { formatDay } from "../../lib/dates.ts";
import { formatSetShort } from "../../lib/format.ts";
import NumberStepper from "./NumberStepper.tsx";
import styles from "./RecordPanel.module.css";

export type LastTime =
    | { status: "loading" }
    | { status: "none" }
    | { status: "loaded"; day: string; sets: { weight: number; reps: number }[] };

/** The exercise for the next set, last time, weight and reps, and Record set. */
export default function RecordPanel({ exercise, lastTime, nextNumber, weight, reps, onWeight, onReps, onChange, onRecord, feedback, disabled }: {
    exercise: Exercise | null;
    lastTime: LastTime;
    /** The number of the next set of this exercise in the session, from 0. The same set of last time is bold. */
    nextNumber: number;
    weight: number;
    reps: number;
    onWeight: (weight: number) => void;
    onReps: (reps: number) => void;
    /** Opens Choose exercise. */
    onChange: () => void;
    onRecord: () => void;
    /** "Set 6 recorded", shown on the button for about a second after recording. */
    feedback: string | null;
    /** While the session is loading. */
    disabled: boolean;
}) {
    const noExercise = exercise === null;

    return (
        <section className={`${styles.panel} ${disabled ? styles.dimmed : ""}`} aria-label="Record a set">
            <div className={styles.exercise}>
                <span className={`text-headline ${styles.name}`}>{exercise?.name ?? "Choose exercise"}</span>
                <button type="button" className="link" onClick={onChange} disabled={disabled}>
                    {noExercise ? "Choose ›" : "Change ⌄"}
                </button>
            </div>

            {exercise && (
                <div className={styles.lastTime}>
                    <span className="text-label-caps">
                        {lastTime.status === "loaded" ? `Last time · ${formatDay(lastTime.day).replace(/^\w+, /, "")}` : "Last time"}
                    </span>
                    <span className={`text-secondary ${styles.lastSets}`}>
                        {lastTime.status === "loading" && "…"}
                        {lastTime.status === "none" && "First time"}
                        {lastTime.status === "loaded" && lastTime.sets.map((set, i) => (
                            <span key={i} className={i === nextNumber ? styles.current : undefined}>
                                {i > 0 && " · "}{formatSetShort(set)}
                            </span>
                        ))}
                    </span>
                </div>
            )}

            <NumberStepper
                label="Weight (kg)"
                hint={exercise ? `± ${exercise.weight_step} kg` : undefined}
                value={weight}
                onChange={onWeight}
                step={exercise?.weight_step ?? 2.5}
                min={0}
                decimal
                disabled={disabled || noExercise}
            />
            <NumberStepper
                label="Reps"
                value={reps}
                onChange={onReps}
                step={1}
                min={1}
                decimal={false}
                disabled={disabled || noExercise}
            />

            <button
                type="button"
                className="btn btn-primary text-button"
                disabled={disabled || noExercise}
                aria-disabled={feedback !== null}
                onClick={() => {
                    // Ignore taps while the feedback is shown, so a double tap records one set.
                    if (feedback === null) onRecord();
                }}
            >
                {feedback ? `✓ ${feedback}` : "Record set"}
            </button>
        </section>
    );
}

import type { Exercise } from "../../api/types.ts";
import { formatShortDay } from "../../lib/dates.ts";
import { formatSetShort } from "../../lib/format.ts";
import Sheet from "../../components/Sheet.tsx";
import ExercisePicker from "./ExercisePicker.tsx";
import NumberStepper from "./NumberStepper.tsx";
import styles from "./RecordSheet.module.css";

export type LastTime =
    | { status: "loading" }
    | { status: "none" }
    | { status: "loaded"; day: string; sets: { weight: number; reps: number }[] };

/**
 * Opened with Record set at the bottom of Session: the exercise for the next set, last time, weight and reps,
 * and Record set. It starts with the values of the last set, so recording the same set again is open → Record set.
 * See "Recording a set" in docs/screens.md.
 */
export default function RecordSheet({ open, onClose, setNumber, exercise, lastTime, nextNumber, weight, reps, onWeight, onReps, onChange, onRecord }: {
    open: boolean;
    onClose: () => void;
    /** The number of the next set in the session, for the title. */
    setNumber: number;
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
}) {
    const noExercise = exercise === null;

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title={`Set ${setNumber}`}
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
        >
            <div className={styles.form}>
                <ExercisePicker name={exercise?.name ?? null} onChange={onChange} />

                {exercise && (
                    <div className={styles.lastTime}>
                        <span className="text-label-caps">
                            {lastTime.status === "loaded" ? `Last time · ${formatShortDay(lastTime.day)}` : "Last time"}
                        </span>
                        <span className={`text-secondary ${styles.lastSets}`}>
                            {lastTime.status === "loading" && "…"}
                            {/* Not "First time": the exercise may already have sets today. */}
                            {lastTime.status === "none" && "No previous session"}
                            {lastTime.status === "loaded" && lastTime.sets.map((set, i) => (
                                <span key={i} className={i === nextNumber ? styles.current : undefined}>
                                    {i > 0 && " · "}{formatSetShort(set)}
                                </span>
                            ))}
                        </span>
                    </div>
                )}

                <div className={styles.steppers}>
                    <NumberStepper
                        label="Weight (kg)"
                        hint={exercise ? `± ${exercise.weight_step} kg` : undefined}
                        value={weight}
                        onChange={onWeight}
                        step={exercise?.weight_step ?? 2.5}
                        min={0}
                        decimal
                        disabled={noExercise}
                    />
                    <NumberStepper
                        label="Reps"
                        value={reps}
                        onChange={onReps}
                        step={1}
                        min={1}
                        decimal={false}
                        disabled={noExercise}
                    />
                </div>

                <button type="button" className="btn btn-primary text-button" disabled={noExercise} onClick={onRecord}>
                    Record set
                </button>
            </div>
        </Sheet>
    );
}

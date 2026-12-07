import { useState } from "react";
import { ApiError, api } from "../api/client.ts";
import type { Category, Exercise, WeightStep } from "../api/types.ts";
import CategoryPicker from "./CategoryPicker.tsx";
import { AlertCircleIcon } from "./icons.tsx";
import SegmentedControl from "./SegmentedControl.tsx";
import Sheet from "./Sheet.tsx";
import styles from "./ExerciseFormSheet.module.css";

const weightSteps: WeightStep[] = [1, 2, 2.5, 5];

/**
 * Adds an exercise, or with exercise, renames, recategorizes or deletes it.
 * See "Sheets" and "Deleting an exercise" in docs/screens.md.
 */
export default function ExerciseFormSheet({ open, onClose, onSaved, onDeleted, initialCategory, exercise }: {
    open: boolean;
    onClose: () => void;
    onSaved: (exercise: Exercise) => void;
    /** Only with exercise. */
    onDeleted?: () => void;
    initialCategory: Category;
    /** The exercise to edit. Without it, the form adds a new one. */
    exercise?: Exercise;
}) {
    const formId = "exercise-form";
    const [canSave, setCanSave] = useState(exercise !== undefined);

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title={exercise ? "Edit exercise" : "New exercise"}
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
            trailing={<button type="submit" form={formId} className="link" disabled={!canSave}>Save</button>}
        >
            <ExerciseForm
                id={formId}
                initialCategory={initialCategory}
                exercise={exercise}
                onSaved={onSaved}
                onDeleted={onDeleted}
                onValidChange={setCanSave}
            />
        </Sheet>
    );
}

function ExerciseForm({ id, initialCategory, exercise, onSaved, onDeleted, onValidChange }: {
    id: string;
    initialCategory: Category;
    exercise: Exercise | undefined;
    onSaved: (exercise: Exercise) => void;
    onDeleted: (() => void) | undefined;
    onValidChange: (valid: boolean) => void;
}) {
    const [name, setName] = useState(exercise?.name ?? "");
    const [category, setCategory] = useState(exercise?.category ?? initialCategory);
    const [weightStep, setWeightStep] = useState<WeightStep>(exercise?.weight_step ?? 2.5);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Set when the API refused the delete. It stays until the sheet closes, because trying again gives the same result.
    const [refused, setRefused] = useState(false);

    const save = async () => {
        if (busy || name.trim() === "") return;
        setBusy(true);
        setError(null);
        try {
            const body = { name: name.trim(), category, weight_step: weightStep };
            onSaved(await (exercise ? api.exercises.update(exercise.id, body) : api.exercises.create(body)));
        } catch {
            setError("Couldn't save the exercise. Check your connection and try again.");
            setBusy(false);
        }
    };

    const remove = async () => {
        if (busy || !exercise) return;
        setBusy(true);
        setError(null);
        try {
            await api.exercises.delete(exercise.id);
            onDeleted?.();
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) {
                setRefused(true);
            } else {
                setError("Couldn't delete the exercise. Check your connection and try again.");
            }
            setBusy(false);
        }
    };

    return (
        <form
            id={id}
            className={styles.form}
            onSubmit={(e) => {
                e.preventDefault();
                void save();
            }}
        >
            <label className={styles.field}>
                <span className="text-label-caps">Name</span>
                <input
                    className={`text-body ${styles.input}`}
                    value={name}
                    placeholder="Bench press"
                    data-autofocus={exercise ? undefined : true}
                    onChange={(e) => {
                        setName(e.target.value);
                        onValidChange(e.target.value.trim() !== "");
                    }}
                />
            </label>
            <div className={styles.field}>
                <span className="text-label-caps" id="exercise-form-category">Category</span>
                <CategoryPicker value={category} onChange={setCategory} labelledBy="exercise-form-category" />
            </div>
            <div className={styles.field}>
                <span className="text-label-caps" id="exercise-form-step">Weight step</span>
                <SegmentedControl
                    options={weightSteps.map((step) => ({ value: String(step), label: `${step} kg` }))}
                    value={String(weightStep)}
                    onChange={(value) => setWeightStep(Number(value) as WeightStep)}
                    labelledBy="exercise-form-step"
                />
                <p className="text-secondary">The − and + buttons change the weight by this much. New exercises start at 2.5 kg.</p>
            </div>
            {error && <p className={`text-secondary ${styles.error}`} role="alert">{error}</p>}
            {exercise && (
                <div className={styles.delete}>
                    {refused && (
                        <div className={styles.refused} role="alert">
                            <AlertCircleIcon size={20} className={styles.refusedIcon} />
                            <div>
                                <p className={`text-body ${styles.refusedTitle}`}>Can't delete this exercise</p>
                                <p className="text-secondary">
                                    It is used by recorded sets, including sets of sessions in the trash. Delete those sessions first, or keep the exercise.
                                </p>
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        className="btn btn-destructive text-body"
                        disabled={busy || refused}
                        onClick={() => void remove()}
                    >
                        Delete exercise
                    </button>
                </div>
            )}
        </form>
    );
}

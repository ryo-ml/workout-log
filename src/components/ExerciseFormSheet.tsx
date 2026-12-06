import { useState } from "react";
import { api } from "../api/client.ts";
import type { Category, Exercise, WeightStep } from "../api/types.ts";
import CategoryPicker from "./CategoryPicker.tsx";
import SegmentedControl from "./SegmentedControl.tsx";
import Sheet from "./Sheet.tsx";
import styles from "./ExerciseFormSheet.module.css";

const weightSteps: WeightStep[] = [1, 2, 2.5, 5];

/**
 * Adds an exercise. Editing and deleting are added with Exercise history.
 * See "Sheets" in docs/screens.md.
 */
export default function ExerciseFormSheet({ open, onClose, onSaved, initialCategory }: {
    open: boolean;
    onClose: () => void;
    onSaved: (exercise: Exercise) => void;
    initialCategory: Category;
}) {
    const formId = "exercise-form";
    const [canSave, setCanSave] = useState(false);

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="New exercise"
            leading={<button type="button" className="link" onClick={onClose}>Cancel</button>}
            trailing={<button type="submit" form={formId} className="link" disabled={!canSave}>Save</button>}
        >
            <ExerciseForm id={formId} initialCategory={initialCategory} onSaved={onSaved} onValidChange={setCanSave} />
        </Sheet>
    );
}

function ExerciseForm({ id, initialCategory, onSaved, onValidChange }: {
    id: string;
    initialCategory: Category;
    onSaved: (exercise: Exercise) => void;
    onValidChange: (valid: boolean) => void;
}) {
    const [name, setName] = useState("");
    const [category, setCategory] = useState(initialCategory);
    const [weightStep, setWeightStep] = useState<WeightStep>(2.5);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = async () => {
        if (saving || name.trim() === "") return;
        setSaving(true);
        setError(null);
        try {
            onSaved(await api.exercises.create({ name: name.trim(), category, weight_step: weightStep }));
        } catch {
            setError("Couldn't save the exercise. Check your connection and try again.");
            setSaving(false);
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
                    data-autofocus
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
        </form>
    );
}

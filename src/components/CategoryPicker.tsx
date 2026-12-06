import type { Category } from "../api/types.ts";
import { categories, categoryLabels } from "../lib/categories.ts";
import SegmentedControl from "./SegmentedControl.tsx";

/** Push / Pull / Legs. The chosen one takes the colors of its category chip. */
export default function CategoryPicker({ value, onChange, labelledBy }: {
    value: Category;
    onChange: (category: Category) => void;
    labelledBy: string;
}) {
    return (
        <SegmentedControl
            options={categories.map((category) => ({ value: category, label: categoryLabels[category] }))}
            value={value}
            onChange={onChange}
            labelledBy={labelledBy}
            selectedStyle={{ background: `var(--${value}-bg)`, color: `var(--${value}-fg)` }}
        />
    );
}

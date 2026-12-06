import type { Category } from "../api/types.ts";
import { categoryLabels } from "../lib/categories.ts";
import styles from "./CategoryChip.module.css";

export default function CategoryChip({ category }: { category: Category }) {
    return <span className={`text-label ${styles.chip} ${styles[category]}`}>{categoryLabels[category]}</span>;
}

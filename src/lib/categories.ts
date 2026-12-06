import type { Category } from "../api/types.ts";

export const categories: Category[] = ["push", "pull", "legs"];

export const categoryLabels: Record<Category, string> = {
    push: "Push",
    pull: "Pull",
    legs: "Legs",
};

/** The category after the given one, in the rotation Push → Pull → Legs → Push. */
export function nextCategory(category: Category | undefined): Category {
    if (!category) {
        return "push";
    }
    return categories[(categories.indexOf(category) + 1) % categories.length];
}

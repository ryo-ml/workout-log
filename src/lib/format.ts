/** Rounds away floating-point noise, e.g. 0.1 + 0.2. Weights have at most two decimals (18.75). */
export function roundWeight(weight: number): number {
    return Math.round(weight * 100) / 100;
}

/** "62.5", "60" */
export function formatWeight(weight: number): string {
    return String(roundWeight(weight));
}

/** "62.5 kg × 8" */
export function formatSet(set: { weight: number; reps: number }): string {
    return `${formatWeight(set.weight)} kg × ${set.reps}`;
}

/** "62.5 × 8", for places with little room. */
export function formatSetShort(set: { weight: number; reps: number }): string {
    return `${formatWeight(set.weight)} × ${set.reps}`;
}

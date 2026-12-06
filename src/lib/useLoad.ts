import { useCallback, useEffect, useState } from "react";

export type LoadState<T> =
    | { status: "loading" }
    | { status: "error"; error: unknown }
    | { status: "success"; data: T };

/**
 * Runs load when the component mounts and whenever reload is called.
 * load must be stable (defined outside the component or wrapped in useCallback).
 */
export function useLoad<T>(load: () => Promise<T>): [LoadState<T>, () => void] {
    const [state, setState] = useState<LoadState<T>>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        load().then(
            (data) => {
                if (!cancelled) setState({ status: "success", data });
            },
            (error: unknown) => {
                if (!cancelled) setState({ status: "error", error });
            },
        );
        return () => {
            cancelled = true;
        };
    }, [load, attempt]);

    const reload = useCallback(() => {
        setState({ status: "loading" });
        setAttempt((n) => n + 1);
    }, []);

    return [state, reload];
}

/** True only after value has stayed true for delayMs, so fast loads do not flash a placeholder. */
export function useDelayedFlag(value: boolean, delayMs = 300): boolean {
    const [delayed, setDelayed] = useState(false);

    useEffect(() => {
        if (!value) {
            return;
        }
        const timer = setTimeout(() => setDelayed(true), delayMs);
        return () => {
            clearTimeout(timer);
            setDelayed(false);
        };
    }, [value, delayMs]);

    return value && delayed;
}

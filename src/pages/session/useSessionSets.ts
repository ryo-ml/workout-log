import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError, api } from "../../api/client.ts";
import type { CreateSet, WorkoutSet } from "../../api/types.ts";

export type SetStatus =
    /** Saved on the server. */
    | "saved"
    /** Being sent. */
    | "sending"
    /** Could not reach the server. Sent again when the connection comes back. */
    | "unsent"
    /** The server rejected it, or sending failed for another reason. Sent again with retry. */
    | "failed";

export type SetItem = {
    /** Stable key for React, also before the set has an id. */
    key: string;
    exercise_id: number;
    weight: number;
    reps: number;
    status: SetStatus;
    /** The saved set, once the server has it. */
    saved: WorkoutSet | null;
};

const fromSaved = (set: WorkoutSet): SetItem => ({
    key: `set-${set.id}`,
    exercise_id: set.exercise_id,
    weight: set.weight,
    reps: set.reps,
    status: "saved",
    saved: set,
});

/**
 * The sets of a session, with sets that are recorded but not saved yet.
 * A recorded set is added to the list at once and sent in the background, so recording never waits for the network.
 * Sets are sent one at a time, in the order they were recorded, so the server gives them positions in that order.
 *
 * Unsent sets are kept in memory only for now: they are lost when the page is reloaded.
 */
export function useSessionSets(sessionId: number, initialSets: WorkoutSet[]) {
    const [items, setItems] = useState<SetItem[]>(() =>
        [...initialSets].sort((a, b) => a.position - b.position).map(fromSaved),
    );
    // The latest items, for sends that run after later renders.
    const itemsRef = useRef(items);
    useLayoutEffect(() => {
        itemsRef.current = items;
    }, [items]);
    const queue = useRef<Promise<void>>(Promise.resolve());

    const update = (key: string, change: Partial<SetItem>) =>
        setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));

    const send = useCallback((key: string) => {
        update(key, { status: "sending" });
        queue.current = queue.current.then(async () => {
            const item = itemsRef.current.find((i) => i.key === key);
            if (!item) return;
            const body: CreateSet = { exercise_id: item.exercise_id, weight: item.weight, reps: item.reps };
            try {
                const saved = await api.sessions.addSet(sessionId, body);
                update(key, { status: "saved", saved });
            } catch (error) {
                const offline = error instanceof ApiError && error.isNetworkError;
                update(key, { status: offline ? "unsent" : "failed" });
            }
        });
    }, [sessionId]);

    /** Adds a set to the list at once and sends it. Returns its key. */
    const record = useCallback((set: CreateSet): string => {
        const key = `new-${crypto.randomUUID()}`;
        const item: SetItem = { key, ...set, status: "sending", saved: null };
        itemsRef.current = [...itemsRef.current, item];
        setItems((current) => [...current, item]);
        send(key);
        return key;
    }, [send]);

    // Send the unsent sets again when the connection comes back.
    useEffect(() => {
        const onOnline = () => {
            for (const item of itemsRef.current) {
                if (item.status === "unsent") send(item.key);
            }
        };
        window.addEventListener("online", onOnline);
        return () => window.removeEventListener("online", onOnline);
    }, [send]);

    return { items, record, retry: send };
}

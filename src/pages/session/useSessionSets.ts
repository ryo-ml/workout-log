import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
    /** The set as the server has it, once saved. */
    saved: WorkoutSet | null;
    /** Deleted on screen, waiting for Undo to time out before the delete is sent. */
    deleting: boolean;
};

export type SetValues = Pick<SetItem, "exercise_id" | "weight" | "reps">;

/** How long Undo is offered after deleting a set. The delete is sent when it runs out. */
export const UNDO_MS = 5000;

const fromSaved = (set: WorkoutSet): SetItem => ({
    key: `set-${set.id}`,
    exercise_id: set.exercise_id,
    weight: set.weight,
    reps: set.reps,
    status: "saved",
    saved: set,
    deleting: false,
});

/**
 * Keys for sets not saved yet. They only need to be unique on this page.
 * Not crypto.randomUUID(): it exists only on HTTPS and localhost, and the app is also opened over plain HTTP on the LAN.
 */
let lastNewKey = 0;
const newKey = () => `new-${++lastNewKey}`;

const sameValues = (a: SetValues, b: SetValues) =>
    a.exercise_id === b.exercise_id && a.weight === b.weight && a.reps === b.reps;

/**
 * The sets of a session, as shown on screen, and the changes still to be sent.
 *
 * - Changes show at once and are sent in the background, so the screen never waits for the network.
 * - Every request goes through one queue, in order, so the server's positions match the screen.
 * - A recorded set that cannot be sent stays as "unsent" and is sent again when the connection comes back.
 *   It is kept in memory only for now: it is lost when the page is reloaded.
 * - A deleted set disappears at once, but the delete is sent only after Undo runs out.
 */
export function useSessionSets(sessionId: number, initialSets: WorkoutSet[]) {
    const [items, setItems] = useState<SetItem[]>(() =>
        [...initialSets].sort((a, b) => a.position - b.position).map(fromSaved),
    );
    /** A message for a change that could not be saved and was undone on screen. */
    const [notice, setNotice] = useState<string | null>(null);

    // The latest items, for requests that run after later renders.
    const itemsRef = useRef(items);
    useLayoutEffect(() => {
        itemsRef.current = items;
    }, [items]);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const deleteTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    const find = (key: string) => itemsRef.current.find((item) => item.key === key);
    const patch = (key: string, change: Partial<SetItem>) =>
        setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));
    const drop = (key: string) => setItems((current) => current.filter((item) => item.key !== key));
    const enqueue = (task: () => Promise<void>) => {
        queue.current = queue.current.then(task).catch(() => {});
    };

    const send = useCallback((key: string) => {
        patch(key, { status: "sending" });
        enqueue(async () => {
            const item = find(key);
            if (!item || item.saved) return;
            try {
                const saved = await api.sessions.addSet(sessionId, {
                    exercise_id: item.exercise_id,
                    weight: item.weight,
                    reps: item.reps,
                });
                patch(key, { status: "saved", saved });
                // Edited while it was being sent: send the edit too.
                const latest = find(key);
                if (latest && !sameValues(latest, saved)) {
                    const updated = await api.sets.update(saved.id, {
                        exercise_id: latest.exercise_id,
                        weight: latest.weight,
                        reps: latest.reps,
                    });
                    patch(key, { saved: updated });
                }
            } catch (error) {
                const offline = error instanceof ApiError && error.isNetworkError;
                patch(key, { status: offline ? "unsent" : "failed" });
            }
        });
    }, [sessionId]);

    /** Adds a set to the list at once and sends it. Returns its key. */
    const record = useCallback((set: CreateSet): string => {
        const key = newKey();
        const item: SetItem = { key, ...set, status: "sending", saved: null, deleting: false };
        itemsRef.current = [...itemsRef.current, item];
        setItems((current) => [...current, item]);
        send(key);
        return key;
    }, [send]);

    /** Changes the exercise, weight or reps of a set. */
    const edit = useCallback((key: string, values: SetValues) => {
        const before = find(key);
        if (!before || sameValues(before, values)) return;
        patch(key, values);
        // Not on the server yet: the new values are sent with the set.
        if (!before.saved) return;
        enqueue(async () => {
            const item = find(key);
            if (!item?.saved) return;
            try {
                const updated = await api.sets.update(item.saved.id, values);
                patch(key, { saved: updated });
            } catch {
                patch(key, { exercise_id: before.exercise_id, weight: before.weight, reps: before.reps });
                setNotice("Couldn't save the change to the set.");
            }
        });
    }, []);

    const sendDelete = useCallback((key: string) => {
        deleteTimers.current.delete(key);
        enqueue(async () => {
            const item = find(key);
            if (!item) return;
            if (!item.saved) {
                // Never reached the server: nothing to delete there.
                drop(key);
                return;
            }
            try {
                await api.sets.delete(item.saved.id);
                drop(key);
            } catch (error) {
                if (error instanceof ApiError && error.status === 404) {
                    drop(key);
                    return;
                }
                patch(key, { deleting: false });
                setNotice("Couldn't delete the set. It is back in the list.");
            }
        });
    }, []);

    /** Hides a set at once and deletes it when Undo runs out. */
    const remove = useCallback((key: string) => {
        patch(key, { deleting: true });
        deleteTimers.current.set(key, setTimeout(() => sendDelete(key), UNDO_MS));
    }, [sendDelete]);

    /** Brings back a set whose delete has not been sent yet. */
    const undoRemove = useCallback((key: string) => {
        const timer = deleteTimers.current.get(key);
        if (timer === undefined) return;
        clearTimeout(timer);
        deleteTimers.current.delete(key);
        patch(key, { deleting: false });
    }, []);

    const flushDeletes = useCallback(() => {
        for (const [key, timer] of deleteTimers.current) {
            clearTimeout(timer);
            sendDelete(key);
        }
    }, [sendDelete]);

    /**
     * Moves a set within the visible list. Only for sets that are all saved: the UI hides the handles otherwise.
     * Pending deletes are sent first, so the position counts only the sets that stay.
     */
    const move = useCallback((key: string, toIndex: number) => {
        flushDeletes();
        const visible = itemsRef.current.filter((item) => !item.deleting);
        const fromIndex = visible.findIndex((item) => item.key === key);
        if (fromIndex < 0 || fromIndex === toIndex) return;
        const previousOrder = visible.map((item) => item.key);
        const reordered = [...visible];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(toIndex, 0, moved);
        const deleting = itemsRef.current.filter((item) => item.deleting);
        setItems([...reordered, ...deleting]);
        enqueue(async () => {
            const item = find(key);
            if (!item?.saved) return;
            try {
                await api.sets.update(item.saved.id, { position: toIndex + 1 });
            } catch {
                // Put the list back in the order it had before the move.
                const rank = new Map(previousOrder.map((k, i) => [k, i]));
                setItems((current) =>
                    [...current].sort((a, b) => (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity)),
                );
                setNotice("Couldn't move the set.");
            }
        });
    }, [flushDeletes]);

    // Send the unsent sets again when the connection comes back.
    useEffect(() => {
        const onOnline = () => {
            for (const item of itemsRef.current) {
                if (item.status === "unsent" && !item.deleting) send(item.key);
            }
        };
        window.addEventListener("online", onOnline);
        return () => window.removeEventListener("online", onOnline);
    }, [send]);

    // Leaving the page or closing the tab sends pending deletes at once instead of dropping them.
    useEffect(() => {
        window.addEventListener("pagehide", flushDeletes);
        return () => {
            window.removeEventListener("pagehide", flushDeletes);
            flushDeletes();
        };
    }, [flushDeletes]);

    const visibleItems = useMemo(() => items.filter((item) => !item.deleting), [items]);

    return {
        items: visibleItems,
        record,
        retry: send,
        edit,
        remove,
        undoRemove,
        move,
        notice,
        clearNotice: useCallback(() => setNotice(null), []),
    };
}

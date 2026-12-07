import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../../src/api/client.ts";
import type { WorkoutSet } from "../../src/api/types.ts";
import { UNDO_MS, useSessionSets } from "../../src/pages/session/useSessionSets.ts";

// Only the requests are replaced. ApiError stays real, because the hook checks it.
vi.mock("../../src/api/client.ts", async (importOriginal) => ({
    ...await importOriginal<typeof import("../../src/api/client.ts")>(),
    api: {
        sessions: { addSet: vi.fn() },
        sets: { update: vi.fn(), delete: vi.fn() },
    },
}));

const addSet = vi.mocked(api.sessions.addSet);
const update = vi.mocked(api.sets.update);
const remove = vi.mocked(api.sets.delete);

const SESSION_ID = 1;
let nextId = 100;

function saved(values: Partial<WorkoutSet> = {}): WorkoutSet {
    const id = values.id ?? nextId++;
    return {
        id,
        session_id: SESSION_ID,
        position: 1,
        exercise_id: 1,
        weight: 60,
        reps: 8,
        created_at: "2026-12-06T10:00:00Z",
        ...values,
    };
}

/** A promise that the test resolves or rejects, to hold a request in flight. */
function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

/** Lets the request queue run: its tasks are chained promises. */
const settle = () => act(async () => {
    await vi.advanceTimersByTimeAsync(0);
});

const offline = () => new ApiError(0, "network error");

function setup(initialSets: WorkoutSet[] = []) {
    return renderHook(() => useSessionSets(SESSION_ID, initialSets));
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    // By default the server accepts everything.
    addSet.mockImplementation(async (_sessionId, body) => saved({ ...body }));
    update.mockImplementation(async (id, body) => saved({ id, ...body }));
    remove.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("loading", () => {
    it("shows the initial sets in position order", () => {
        const { result } = setup([saved({ id: 2, position: 2 }), saved({ id: 1, position: 1 })]);

        expect(result.current.items.map((i) => i.saved?.id)).toEqual([1, 2]);
        expect(result.current.items.every((i) => i.status === "saved")).toBe(true);
    });
});

describe("record", () => {
    it("shows the set at once and marks it saved when the server accepts it", async () => {
        const { result } = setup();

        act(() => {
            result.current.record({ exercise_id: 1, weight: 62.5, reps: 8 });
        });
        expect(result.current.items).toMatchObject([{ weight: 62.5, reps: 8, status: "sending" }]);

        await settle();
        expect(addSet).toHaveBeenCalledWith(SESSION_ID, { exercise_id: 1, weight: 62.5, reps: 8 });
        expect(result.current.items).toMatchObject([{ status: "saved", saved: { weight: 62.5 } }]);
    });

    it("sends sets one at a time, in the order they were recorded", async () => {
        const first = deferred<WorkoutSet>();
        addSet.mockReturnValueOnce(first.promise);
        const { result } = setup();

        act(() => {
            result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
            result.current.record({ exercise_id: 1, weight: 60, reps: 7 });
        });
        await settle();
        // The second set waits for the first, so the server gives them positions in order.
        expect(addSet).toHaveBeenCalledTimes(1);

        await act(async () => first.resolve(saved({ reps: 8 })));
        await settle();
        expect(addSet).toHaveBeenCalledTimes(2);
        expect(addSet.mock.calls[1][1]).toMatchObject({ reps: 7 });
    });

    it("marks the set unsent when offline and sends it when the connection comes back", async () => {
        addSet.mockRejectedValueOnce(offline());
        const { result } = setup();

        act(() => {
            result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
        });
        await settle();
        expect(result.current.items[0].status).toBe("unsent");

        act(() => {
            window.dispatchEvent(new Event("online"));
        });
        await settle();
        expect(addSet).toHaveBeenCalledTimes(2);
        expect(result.current.items[0].status).toBe("saved");
    });

    it("marks the set failed when the server rejects it, and retry sends it again", async () => {
        addSet.mockRejectedValueOnce(new ApiError(500, "server error"));
        const { result } = setup();

        let key = "";
        act(() => {
            key = result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
        });
        await settle();
        expect(result.current.items[0].status).toBe("failed");

        act(() => {
            result.current.retry(key);
        });
        await settle();
        expect(result.current.items[0].status).toBe("saved");
    });
});

describe("edit", () => {
    it("sends the change of a saved set", async () => {
        const set = saved({ id: 1 });
        const { result } = setup([set]);

        act(() => {
            result.current.edit("set-1", { exercise_id: 1, weight: 65, reps: 6 });
        });
        expect(result.current.items[0]).toMatchObject({ weight: 65, reps: 6 });

        await settle();
        expect(update).toHaveBeenCalledWith(1, { exercise_id: 1, weight: 65, reps: 6 });
    });

    it("sends nothing when the values did not change", async () => {
        const { result } = setup([saved({ id: 1, weight: 60, reps: 8 })]);

        act(() => {
            result.current.edit("set-1", { exercise_id: 1, weight: 60, reps: 8 });
        });
        await settle();
        expect(update).not.toHaveBeenCalled();
    });

    it("sends an edit made while the set was being sent, after the set is saved", async () => {
        const post = deferred<WorkoutSet>();
        addSet.mockReturnValueOnce(post.promise);
        const { result } = setup();

        let key = "";
        act(() => {
            key = result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
        });
        act(() => {
            result.current.edit(key, { exercise_id: 1, weight: 60, reps: 10 });
        });
        await act(async () => post.resolve(saved({ id: 7, reps: 8 })));
        await settle();

        expect(update).toHaveBeenCalledWith(7, { exercise_id: 1, weight: 60, reps: 10 });
        expect(result.current.items[0]).toMatchObject({ reps: 10, status: "saved" });
    });

    it("puts the old values back and shows a notice when the change cannot be saved", async () => {
        update.mockRejectedValueOnce(offline());
        const { result } = setup([saved({ id: 1, weight: 60, reps: 8 })]);

        act(() => {
            result.current.edit("set-1", { exercise_id: 1, weight: 65, reps: 6 });
        });
        await settle();

        expect(result.current.items[0]).toMatchObject({ weight: 60, reps: 8 });
        expect(result.current.notice).toBe("Couldn't save the change to the set.");
    });
});

describe("remove", () => {
    it("hides the set at once and sends the delete when Undo runs out", async () => {
        const { result } = setup([saved({ id: 1 }), saved({ id: 2, position: 2 })]);

        act(() => {
            result.current.remove("set-1");
        });
        expect(result.current.items.map((i) => i.key)).toEqual(["set-2"]);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(UNDO_MS - 1);
        });
        expect(remove).not.toHaveBeenCalled();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1);
        });
        expect(remove).toHaveBeenCalledWith(1);
        expect(result.current.items.map((i) => i.key)).toEqual(["set-2"]);
    });

    it("brings the set back with Undo and sends nothing", async () => {
        const { result } = setup([saved({ id: 1 })]);

        act(() => {
            result.current.remove("set-1");
        });
        act(() => {
            result.current.undoRemove("set-1");
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(UNDO_MS);
        });

        expect(remove).not.toHaveBeenCalled();
        expect(result.current.items.map((i) => i.key)).toEqual(["set-1"]);
    });

    it("brings the set back with a notice when the delete fails", async () => {
        remove.mockRejectedValueOnce(offline());
        const { result } = setup([saved({ id: 1 })]);

        act(() => {
            result.current.remove("set-1");
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(UNDO_MS);
        });

        expect(result.current.items.map((i) => i.key)).toEqual(["set-1"]);
        expect(result.current.notice).toBe("Couldn't delete the set. It is back in the list.");
    });

    it("treats a set already gone from the server (404) as deleted", async () => {
        remove.mockRejectedValueOnce(new ApiError(404, "not found"));
        const { result } = setup([saved({ id: 1 })]);

        act(() => {
            result.current.remove("set-1");
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(UNDO_MS);
        });

        expect(result.current.items).toEqual([]);
        expect(result.current.notice).toBeNull();
    });

    it("does not send a delete for a set that never reached the server", async () => {
        addSet.mockRejectedValueOnce(offline());
        const { result } = setup();

        let key = "";
        act(() => {
            key = result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
        });
        await settle();
        act(() => {
            result.current.remove(key);
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(UNDO_MS);
        });

        expect(remove).not.toHaveBeenCalled();
        expect(result.current.items).toEqual([]);
    });

    it("sends a pending delete at once when the page is left", async () => {
        const { result, unmount } = setup([saved({ id: 1 })]);

        act(() => {
            result.current.remove("set-1");
        });
        unmount();
        await vi.advanceTimersByTimeAsync(0);

        expect(remove).toHaveBeenCalledWith(1);
    });

    it("sends a pending delete at once on pagehide", async () => {
        const { result } = setup([saved({ id: 1 })]);

        act(() => {
            result.current.remove("set-1");
        });
        act(() => {
            window.dispatchEvent(new Event("pagehide"));
        });
        await settle();

        expect(remove).toHaveBeenCalledWith(1);
    });
});

describe("move", () => {
    const three = () => [
        saved({ id: 1, position: 1 }),
        saved({ id: 2, position: 2 }),
        saved({ id: 3, position: 3 }),
    ];

    it("reorders at once and sends the new position", async () => {
        const { result } = setup(three());

        act(() => {
            result.current.move("set-1", 2);
        });
        expect(result.current.items.map((i) => i.key)).toEqual(["set-2", "set-3", "set-1"]);

        await settle();
        expect(update).toHaveBeenCalledWith(1, { position: 3 });
    });

    it("puts the old order back with a notice when the move fails", async () => {
        update.mockRejectedValueOnce(offline());
        const { result } = setup(three());

        act(() => {
            result.current.move("set-3", 0);
        });
        await settle();

        expect(result.current.items.map((i) => i.key)).toEqual(["set-1", "set-2", "set-3"]);
        expect(result.current.notice).toBe("Couldn't move the set.");
    });

    it("sends pending deletes first, so the position counts only the sets that stay", async () => {
        const { result } = setup(three());

        act(() => {
            result.current.remove("set-1");
        });
        act(() => {
            // Visible: set-2, set-3. Move set-3 to the top.
            result.current.move("set-3", 0);
        });
        await settle();

        expect(remove).toHaveBeenCalledWith(1);
        expect(update).toHaveBeenCalledWith(3, { position: 1 });
        expect(remove.mock.invocationCallOrder[0]).toBeLessThan(update.mock.invocationCallOrder[0]);
        expect(result.current.items.map((i) => i.key)).toEqual(["set-3", "set-2"]);
    });
});

describe("plain HTTP", () => {
    // On the LAN the app is opened over http://, where crypto.randomUUID does not exist.
    it("records without crypto.randomUUID", async () => {
        vi.stubGlobal("crypto", {});
        try {
            const { result } = setup();
            act(() => {
                result.current.record({ exercise_id: 1, weight: 60, reps: 8 });
                result.current.record({ exercise_id: 1, weight: 60, reps: 7 });
            });
            await settle();

            const keys = result.current.items.map((i) => i.key);
            expect(new Set(keys).size).toBe(2);
            expect(result.current.items.every((i) => i.status === "saved")).toBe(true);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});

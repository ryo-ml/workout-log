import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../../worker/index.ts";
import { TRASHED_AT, insertExercise, insertSession, insertSet, sendJson } from "./helpers.ts";

/** Returns the ids of the sets in a session, ordered by position. */
async function idsInOrder(sessionId: number) {
    const { results } = await env.DB
        .prepare("SELECT id FROM sets WHERE session_id = ? ORDER BY position")
        .bind(sessionId)
        .all<{ id: number }>();
    return results.map((s) => s.id);
}

/** Returns the positions of the sets in a session, in ascending order. */
async function positions(sessionId: number) {
    const { results } = await env.DB
        .prepare("SELECT position FROM sets WHERE session_id = ? ORDER BY position")
        .bind(sessionId)
        .all<{ position: number }>();
    return results.map((s) => s.position);
}

/** Creates a session with five sets at positions 1 to 5. */
async function setUpFiveSets() {
    const exercise = await insertExercise();
    const session = await insertSession();
    const sets = [];
    for (let i = 0; i < 5; i++) {
        sets.push(await insertSet({ session_id: session.id, exercise_id: exercise.id }));
    }
    const [a, b, c, d, e] = sets;
    return { exercise, session, a, b, c, d, e };
}

describe("PATCH /api/sets/:id", () => {
    it("updates only the fields sent", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id, weight: 60, reps: 10 });

        const res = await sendJson("PATCH", `/api/sets/${set.id}`, { weight: 62.5 });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ...set, weight: 62.5 });
    });

    it("changes the exercise", async () => {
        const squat = await insertExercise({ name: "Squat" });
        const bench = await insertExercise({ name: "Bench Press", category: "push" });
        const session = await insertSession();
        const set = await insertSet({ session_id: session.id, exercise_id: squat.id });

        const res = await sendJson("PATCH", `/api/sets/${set.id}`, { exercise_id: bench.id });

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ exercise_id: bench.id });
    });

    it("moves a set back and pulls the sets in between forward", async () => {
        const { session, a, b, c, d, e } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${b.id}`, { position: 4 });

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ id: b.id, position: 4 });
        expect(await idsInOrder(session.id)).toEqual([a.id, c.id, d.id, b.id, e.id]);
        expect(await positions(session.id)).toEqual([1, 2, 3, 4, 5]);
    });

    it("moves a set forward and pushes the sets in between back", async () => {
        const { session, a, b, c, d, e } = await setUpFiveSets();

        await sendJson("PATCH", `/api/sets/${d.id}`, { position: 2 });

        expect(await idsInOrder(session.id)).toEqual([a.id, d.id, b.id, c.id, e.id]);
        expect(await positions(session.id)).toEqual([1, 2, 3, 4, 5]);
    });

    it.each([
        ["the first to the last", 0, 5],
        ["the last to the first", 4, 1],
    ])("moves a set from %s", async (_label, fromIndex, to) => {
        const { session, a, b, c, d, e } = await setUpFiveSets();
        const ids = [a.id, b.id, c.id, d.id, e.id];
        const [moved] = ids.splice(fromIndex, 1);
        ids.splice(to - 1, 0, moved);

        await sendJson("PATCH", `/api/sets/${moved}`, { position: to });

        expect(await idsInOrder(session.id)).toEqual(ids);
        expect(await positions(session.id)).toEqual([1, 2, 3, 4, 5]);
    });

    it("keeps the order when position is the current one", async () => {
        const { session, a, b, c, d, e } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${c.id}`, { position: 3 });

        expect(res.status).toBe(200);
        expect(await idsInOrder(session.id)).toEqual([a.id, b.id, c.id, d.id, e.id]);
    });

    it("updates fields and moves the set in one request", async () => {
        const { session, a, b, c } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${a.id}`, { reps: 5, position: 3 });

        expect(await res.json()).toMatchObject({ id: a.id, reps: 5, position: 3 });
        expect((await idsInOrder(session.id)).slice(0, 3)).toEqual([b.id, c.id, a.id]);
    });

    it("does not touch the sets of other sessions", async () => {
        const { exercise, b } = await setUpFiveSets();
        const other = await insertSession();
        const otherSet = await insertSet({ session_id: other.id, exercise_id: exercise.id });

        await sendJson("PATCH", `/api/sets/${b.id}`, { position: 4 });

        expect(await idsInOrder(other.id)).toEqual([otherSet.id]);
        expect(await positions(other.id)).toEqual([1]);
    });

    it("returns 400 and keeps the order when position is greater than the number of sets", async () => {
        const { session, a, b, c, d, e } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${a.id}`, { position: 6 });

        expect(res.status).toBe(400);
        expect(await idsInOrder(session.id)).toEqual([a.id, b.id, c.id, d.id, e.id]);
    });

    it("returns 400 when position is 0", async () => {
        const { a } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${a.id}`, { position: 0 });

        expect(res.status).toBe(400);
    });

    it("returns 400 when the exercise does not exist", async () => {
        const { a } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${a.id}`, { exercise_id: 9999 });

        expect(res.status).toBe(400);
    });

    it.each([
        ["weight is negative", { weight: -1 }],
        ["reps is 0", { reps: 0 }],
        ["reps is not an integer", { reps: 1.5 }],
        ["the body is empty", {}],
    ])("returns 400 when %s", async (_label, body) => {
        const { a } = await setUpFiveSets();

        const res = await sendJson("PATCH", `/api/sets/${a.id}`, body);

        expect(res.status).toBe(400);
    });

    it("returns 404 when the set does not exist", async () => {
        const res = await sendJson("PATCH", "/api/sets/9999", { reps: 5 });

        expect(res.status).toBe(404);
    });

    it("returns 404 and keeps the set unchanged when its session is in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await sendJson("PATCH", `/api/sets/${set.id}`, { reps: 5 });

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT * FROM sets WHERE id = ?").bind(set.id).first();
        expect(row).toEqual(set);
    });
});

describe("DELETE /api/sets/:id", () => {
    it("deletes the set and returns 204", async () => {
        const { b } = await setUpFiveSets();

        const res = await app.request(`/api/sets/${b.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(204);
        expect(await res.text()).toBe("");
        const row = await env.DB.prepare("SELECT * FROM sets WHERE id = ?").bind(b.id).first();
        expect(row).toBeNull();
    });

    it("renumbers the sets after the deleted one", async () => {
        const { session, a, b, c, d, e } = await setUpFiveSets();

        await app.request(`/api/sets/${b.id}`, { method: "DELETE" }, env);

        expect(await idsInOrder(session.id)).toEqual([a.id, c.id, d.id, e.id]);
        expect(await positions(session.id)).toEqual([1, 2, 3, 4]);
    });

    it.each([
        ["the first set", "a"],
        ["the last set", "e"],
    ] as const)("keeps positions contiguous when deleting %s", async (_label, key) => {
        const sets = await setUpFiveSets();

        await app.request(`/api/sets/${sets[key].id}`, { method: "DELETE" }, env);

        expect(await positions(sets.session.id)).toEqual([1, 2, 3, 4]);
    });

    it("does not touch the sets of other sessions", async () => {
        const { exercise, b } = await setUpFiveSets();
        const other = await insertSession();
        const otherSet = await insertSet({ session_id: other.id, exercise_id: exercise.id });

        await app.request(`/api/sets/${b.id}`, { method: "DELETE" }, env);

        expect(await idsInOrder(other.id)).toEqual([otherSet.id]);
        expect(await positions(other.id)).toEqual([1]);
    });

    it("returns 404 when the set does not exist", async () => {
        const res = await app.request("/api/sets/9999", { method: "DELETE" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 404 and keeps the set when its session is in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/sets/${set.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT * FROM sets WHERE id = ?").bind(set.id).first();
        expect(row).toEqual(set);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/sets/abc", { method: "DELETE" }, env);

        expect(res.status).toBe(400);
    });
});

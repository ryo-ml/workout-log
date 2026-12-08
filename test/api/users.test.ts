import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import {
    OTHER_SUB,
    TEST_SUB,
    TRASHED_AT,
    insertExercise,
    insertSession,
    insertSet,
    send,
    sendJson,
    userIdOf,
} from "./helpers.ts";

// Each test makes data that belongs to another user (OTHER_SUB) and checks that the test user
// can neither see nor change it. Another user's data answers 404, as if it did not exist,
// so that its ids are not given away.

/** A session of the other user with one set, and the other user's exercise used by it. */
async function othersData({ trashed = false } = {}) {
    const exercise = await insertExercise({ sub: OTHER_SUB });
    const session = await insertSession({ sub: OTHER_SUB, deleted_at: trashed ? TRASHED_AT : null });
    const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });
    return { exercise, session, set };
}

describe("users", () => {
    it("adds a user on their first request and keeps the same id after that", async () => {
        await send("/api/sessions", {}, "auth0|new-user");
        await send("/api/sessions", {}, "auth0|new-user");

        const { results } = await env.DB
            .prepare("SELECT * FROM users WHERE auth0_sub = ?")
            .bind("auth0|new-user")
            .all();
        expect(results).toHaveLength(1);
    });

    it("adds a user only once when their first requests arrive together", async () => {
        const responses = await Promise.all([
            send("/api/sessions", {}, "auth0|new-user"),
            send("/api/sessions", {}, "auth0|new-user"),
        ]);

        expect(responses.map((r) => r.status)).toEqual([200, 200]);
        const { results } = await env.DB
            .prepare("SELECT * FROM users WHERE auth0_sub = ?")
            .bind("auth0|new-user")
            .all();
        expect(results).toHaveLength(1);
    });

    it("gives the data a user creates to that user", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Squat", category: "legs" }, OTHER_SUB);

        expect(await res.json()).toMatchObject({ user_id: await userIdOf(OTHER_SUB) });
    });
});

describe("another user's exercises", () => {
    it("are left out of GET /api/exercises", async () => {
        await othersData();
        await insertExercise({ name: "Mine" });

        const res = await send("/api/exercises");

        expect(await res.json()).toMatchObject([{ name: "Mine" }]);
    });

    it("cannot be changed", async () => {
        const { exercise } = await othersData();

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { name: "Changed" });

        expect(res.status).toBe(404);
    });

    it("cannot be deleted, and answer 404 even when used by sets", async () => {
        const { exercise } = await othersData();

        const res = await send(`/api/exercises/${exercise.id}`, { method: "DELETE" });

        expect(res.status).toBe(404);
    });

    it("cannot be deleted when unused either", async () => {
        const exercise = await insertExercise({ sub: OTHER_SUB });

        const res = await send(`/api/exercises/${exercise.id}`, { method: "DELETE" });

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT 1 FROM exercises WHERE id = ?").bind(exercise.id).first();
        expect(row).not.toBeNull();
    });

    it("have no history to read", async () => {
        const { exercise } = await othersData();

        const res = await send(`/api/exercises/${exercise.id}/sets`);

        expect(res.status).toBe(404);
    });

    it("cannot be used for a new set", async () => {
        const { exercise } = await othersData();
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, { exercise_id: exercise.id, weight: 60, reps: 10 });

        expect(res.status).toBe(400);
    });

    it("cannot be put on an existing set", async () => {
        const { exercise } = await othersData();
        const session = await insertSession();
        const set = await insertSet({ session_id: session.id, exercise_id: (await insertExercise()).id });

        const res = await sendJson("PATCH", `/api/sets/${set.id}`, { exercise_id: exercise.id });

        expect(res.status).toBe(400);
    });

    it("do not show up as the last set of the user's own exercise", async () => {
        // An exercise only gets sets of its owner, so this checks the list query keeps users apart.
        const mine = await insertExercise({ name: "Mine" });
        await othersData();

        const res = await send("/api/exercises");

        expect(await res.json()).toEqual([expect.objectContaining({ id: mine.id, last_set: null })]);
    });
});

describe("another user's sessions", () => {
    it("are left out of GET /api/sessions", async () => {
        await othersData();

        const res = await send("/api/sessions");

        expect(await res.json()).toEqual([]);
    });

    it("cannot be read", async () => {
        const { session } = await othersData();

        const res = await send(`/api/sessions/${session.id}`);

        expect(res.status).toBe(404);
    });

    it("cannot be changed", async () => {
        const { session } = await othersData();

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { notes: "changed" });

        expect(res.status).toBe(404);
    });

    it("cannot be moved to the trash", async () => {
        const { session } = await othersData();

        const res = await send(`/api/sessions/${session.id}`, { method: "DELETE" });

        expect(res.status).toBe(404);
    });

    it("have no sets to read", async () => {
        const { session } = await othersData();

        const res = await send(`/api/sessions/${session.id}/sets`);

        expect(res.status).toBe(404);
    });

    it("cannot get sets added", async () => {
        const { session } = await othersData();
        const exercise = await insertExercise();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, { exercise_id: exercise.id, weight: 60, reps: 10 });

        expect(res.status).toBe(404);
    });
});

describe("another user's sets", () => {
    it("cannot be changed", async () => {
        const { set } = await othersData();

        const res = await sendJson("PATCH", `/api/sets/${set.id}`, { reps: 1 });

        expect(res.status).toBe(404);
    });

    it("cannot be deleted", async () => {
        const { set } = await othersData();

        const res = await send(`/api/sets/${set.id}`, { method: "DELETE" });

        expect(res.status).toBe(404);
    });
});

describe("another user's trash", () => {
    it("is left out of GET /api/trash/sessions", async () => {
        await othersData({ trashed: true });

        const res = await send("/api/trash/sessions");

        expect(await res.json()).toEqual([]);
    });

    it("cannot be restored", async () => {
        const { session } = await othersData({ trashed: true });

        const res = await send(`/api/trash/sessions/${session.id}/restore`, { method: "POST" });

        expect(res.status).toBe(404);
    });

    it("cannot be deleted forever", async () => {
        const { session } = await othersData({ trashed: true });

        const res = await send(`/api/trash/sessions/${session.id}`, { method: "DELETE" });

        expect(res.status).toBe(404);
    });
});

it("keeps the test user's own data reachable while another user's exists", async () => {
    await othersData();
    const session = await insertSession({ sub: TEST_SUB });

    const res = await send(`/api/sessions/${session.id}`);

    expect(res.status).toBe(200);
});

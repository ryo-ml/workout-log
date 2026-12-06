import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../../worker/index.ts";
import { TRASHED_AT, insertExercise, insertSession, insertSet, sendJson } from "./helpers.ts";

describe("GET /api/exercises", () => {
    it("returns an empty array when there are no exercises", async () => {
        const res = await app.request("/api/exercises", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([]);
    });

    it("returns all exercises in the order they were created", async () => {
        await insertExercise({ name: "Squat", category: "legs" });
        await insertExercise({ name: "Bench Press", category: "push" });

        const res = await app.request("/api/exercises", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject([
            { name: "Squat", category: "legs" },
            { name: "Bench Press", category: "push" },
        ]);
    });

    it("returns null for last_day and last_set when the exercise has no sets", async () => {
        const exercise = await insertExercise();

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toEqual([{ ...exercise, last_day: null, last_set: null }]);
    });

    it("returns the day and the last set of the newest session that has the exercise", async () => {
        const exercise = await insertExercise();
        const older = await insertSession({ day: "2026-12-01" });
        const newer = await insertSession({ day: "2026-12-03" });
        // Inserted last but with a day in between, so id order alone would pick it.
        const middle = await insertSession({ day: "2026-12-02" });
        await insertSet({ session_id: older.id, exercise_id: exercise.id, weight: 50 });
        await insertSet({ session_id: middle.id, exercise_id: exercise.id, weight: 55 });
        await insertSet({ session_id: newer.id, exercise_id: exercise.id, weight: 60, reps: 10 });
        await insertSet({ session_id: newer.id, exercise_id: exercise.id, weight: 62.5, reps: 8 });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([
            { id: exercise.id, last_day: "2026-12-03", last_set: { weight: 62.5, reps: 8 } },
        ]);
    });

    it("picks the set with the highest position, not the latest inserted", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        await insertSet({ session_id: session.id, exercise_id: exercise.id, position: 2, weight: 62.5 });
        await insertSet({ session_id: session.id, exercise_id: exercise.id, position: 1, weight: 60 });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([{ last_set: { weight: 62.5 } }]);
    });

    it("picks the later-created session when sessions share a day", async () => {
        const exercise = await insertExercise();
        const morning = await insertSession({ day: "2026-12-04" });
        const evening = await insertSession({ day: "2026-12-04" });
        await insertSet({ session_id: evening.id, exercise_id: exercise.id, weight: 70 });
        await insertSet({ session_id: morning.id, exercise_id: exercise.id, weight: 65 });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([{ last_set: { weight: 70 } }]);
    });

    it("ignores the sets of other exercises in the same session", async () => {
        const squat = await insertExercise({ name: "Squat" });
        const lunge = await insertExercise({ name: "Lunge" });
        const session = await insertSession();
        await insertSet({ session_id: session.id, exercise_id: squat.id, weight: 100 });
        await insertSet({ session_id: session.id, exercise_id: lunge.id, weight: 20 });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([
            { id: squat.id, last_set: { weight: 100 } },
            { id: lunge.id, last_set: { weight: 20 } },
        ]);
    });

    it("leaves out the sets of sessions in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ day: "2026-12-01" });
        const trashed = await insertSession({ day: "2026-12-03", deleted_at: TRASHED_AT });
        await insertSet({ session_id: session.id, exercise_id: exercise.id, weight: 60 });
        await insertSet({ session_id: trashed.id, exercise_id: exercise.id, weight: 80 });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([{ last_day: "2026-12-01", last_set: { weight: 60 } }]);
    });

    it("returns null when the only sets are in sessions in the trash", async () => {
        const exercise = await insertExercise();
        const trashed = await insertSession({ deleted_at: TRASHED_AT });
        await insertSet({ session_id: trashed.id, exercise_id: exercise.id });

        const res = await app.request("/api/exercises", {}, env);

        expect(await res.json()).toMatchObject([{ last_day: null, last_set: null }]);
    });
});

describe("POST /api/exercises", () => {
    it("creates an exercise and returns 201", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Squat", category: "legs" });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ name: "Squat", category: "legs" });
    });

    it("uses a weight step of 2.5 when weight_step is not given", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Squat", category: "legs" });

        expect(await res.json()).toMatchObject({ weight_step: 2.5 });
    });

    it("saves the given weight step", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Incline DB Press", category: "push", weight_step: 2 });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ weight_step: 2 });
    });

    it("returns 400 when weight_step is not 1, 2, 2.5 or 5", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Squat", category: "legs", weight_step: 3 });

        expect(res.status).toBe(400);
    });

    it("returns 400 when name is empty", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "", category: "legs" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when category is invalid", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Curl", category: "arms" });

        expect(res.status).toBe(400);
    });
});

describe("PATCH /api/exercises/:id", () => {
    it("updates only the name and keeps the category", async () => {
        const exercise = await insertExercise({ name: "Squat", category: "legs" });

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { name: "Back Squat" });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ id: exercise.id, name: "Back Squat", category: "legs", weight_step: 2.5 });
    });

    it("updates only the category and keeps the name", async () => {
        const exercise = await insertExercise({ name: "Dip", category: "push" });

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { category: "pull" });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ id: exercise.id, name: "Dip", category: "pull", weight_step: 2.5 });
    });

    it("updates only the weight step and keeps the other fields", async () => {
        const exercise = await insertExercise({ name: "Leg Press", category: "legs" });

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { weight_step: 5 });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ id: exercise.id, name: "Leg Press", category: "legs", weight_step: 5 });
    });

    it("keeps the weight step when other fields change", async () => {
        const exercise = await insertExercise({ weight_step: 1 });

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { name: "Goblet Squat" });

        expect(await res.json()).toMatchObject({ weight_step: 1 });
    });

    it("saves the change to the database", async () => {
        const exercise = await insertExercise({ name: "Squat" });

        await sendJson("PATCH", `/api/exercises/${exercise.id}`, { name: "Front Squat" });

        const row = await env.DB
            .prepare("SELECT name FROM exercises WHERE id = ?")
            .bind(exercise.id)
            .first<{ name: string }>();
        expect(row?.name).toBe("Front Squat");
    });

    it("returns 404 when the exercise does not exist", async () => {
        const res = await sendJson("PATCH", "/api/exercises/9999", { name: "Squat" });

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await sendJson("PATCH", "/api/exercises/abc", { name: "Squat" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when category is invalid", async () => {
        const exercise = await insertExercise();

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { category: "arms" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when weight_step is not 1, 2, 2.5 or 5", async () => {
        const exercise = await insertExercise();

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { weight_step: 0.5 });

        expect(res.status).toBe(400);
    });

    it("returns 400 when the body is empty", async () => {
        const exercise = await insertExercise();

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, {});

        expect(res.status).toBe(400);
    });
});

describe("DELETE /api/exercises/:id", () => {
    it("deletes the exercise and returns 204", async () => {
        const exercise = await insertExercise();

        const res = await app.request(`/api/exercises/${exercise.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(204);
        expect(await res.text()).toBe("");
        const row = await env.DB.prepare("SELECT * FROM exercises WHERE id = ?").bind(exercise.id).first();
        expect(row).toBeNull();
    });

    it("does not give the id of a deleted exercise to a new one", async () => {
        const exercise = await insertExercise();
        await app.request(`/api/exercises/${exercise.id}`, { method: "DELETE" }, env);

        const res = await sendJson("POST", "/api/exercises", { name: "Leg Press", category: "legs" });

        expect(res.status).toBe(201);
        const created = await res.json<{ id: number }>();
        expect(created.id).toBeGreaterThan(exercise.id);
    });

    it("returns 409 and keeps the exercise when sets use it", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/exercises/${exercise.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(409);
        const row = await env.DB.prepare("SELECT * FROM exercises WHERE id = ?").bind(exercise.id).first();
        expect(row).toEqual(exercise);
    });

    it("returns 409 and keeps the exercise when only sets of sessions in the trash use it", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/exercises/${exercise.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(409);
        const row = await env.DB.prepare("SELECT * FROM exercises WHERE id = ?").bind(exercise.id).first();
        expect(row).toEqual(exercise);
    });

    it("returns 404 when the exercise does not exist", async () => {
        const res = await app.request("/api/exercises/9999", { method: "DELETE" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/exercises/abc", { method: "DELETE" }, env);

        expect(res.status).toBe(400);
    });
});

describe("GET /api/exercises/:id/sets", () => {
    it("returns the sets of the exercise with the day of their session", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ day: "2026-12-04" });
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/exercises/${exercise.id}/sets`, {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([{ ...set, day: "2026-12-04" }]);
    });

    it("returns the newest day first and keeps position order within a session", async () => {
        const exercise = await insertExercise();
        const older = await insertSession({ day: "2026-12-01" });
        const newer = await insertSession({ day: "2026-12-03" });
        // Inserted last but with a day in between, so id order alone would put it first.
        const middle = await insertSession({ day: "2026-12-02" });
        const olderSet = await insertSet({ session_id: older.id, exercise_id: exercise.id });
        const middleSet = await insertSet({ session_id: middle.id, exercise_id: exercise.id });
        // Inserted in reverse order, so id order alone would give the wrong result.
        const newerSecond = await insertSet({ session_id: newer.id, exercise_id: exercise.id, position: 2 });
        const newerFirst = await insertSet({ session_id: newer.id, exercise_id: exercise.id, position: 1 });

        const res = await app.request(`/api/exercises/${exercise.id}/sets`, {}, env);

        const sets = (await res.json()) as { id: number }[];
        expect(sets.map((s) => s.id)).toEqual([newerFirst.id, newerSecond.id, middleSet.id, olderSet.id]);
    });

    it("returns the later-created session first when sessions share a day", async () => {
        const exercise = await insertExercise();
        const morning = await insertSession({ day: "2026-12-04" });
        const evening = await insertSession({ day: "2026-12-04" });
        const morningSet = await insertSet({ session_id: morning.id, exercise_id: exercise.id });
        const eveningSet = await insertSet({ session_id: evening.id, exercise_id: exercise.id });

        const res = await app.request(`/api/exercises/${exercise.id}/sets`, {}, env);

        const sets = (await res.json()) as { id: number }[];
        expect(sets.map((s) => s.id)).toEqual([eveningSet.id, morningSet.id]);
    });

    it("does not return the sets of other exercises", async () => {
        const squat = await insertExercise({ name: "Squat" });
        const bench = await insertExercise({ name: "Bench Press", category: "push" });
        const session = await insertSession();
        const squatSet = await insertSet({ session_id: session.id, exercise_id: squat.id });
        await insertSet({ session_id: session.id, exercise_id: bench.id });

        const res = await app.request(`/api/exercises/${squat.id}/sets`, {}, env);

        const sets = (await res.json()) as { id: number }[];
        expect(sets.map((s) => s.id)).toEqual([squatSet.id]);
    });

    it("leaves out the sets of sessions in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const trashed = await insertSession({ deleted_at: TRASHED_AT });
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });
        await insertSet({ session_id: trashed.id, exercise_id: exercise.id });

        const res = await app.request(`/api/exercises/${exercise.id}/sets`, {}, env);

        const sets = (await res.json()) as { id: number }[];
        expect(sets.map((s) => s.id)).toEqual([set.id]);
    });

    it("returns an empty array when the exercise has no sets", async () => {
        const exercise = await insertExercise();

        const res = await app.request(`/api/exercises/${exercise.id}/sets`, {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([]);
    });

    it("returns 404 when the exercise does not exist", async () => {
        const res = await app.request("/api/exercises/9999/sets", {}, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/exercises/abc/sets", {}, env);

        expect(res.status).toBe(400);
    });
});

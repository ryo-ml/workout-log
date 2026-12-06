import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../../worker/index.ts";
import { TRASHED_AT, insertExercise, insertSession, insertSet, sendJson } from "./helpers.ts";

describe("GET /api/sessions", () => {
    it("returns an empty array when there are no sessions", async () => {
        const res = await app.request("/api/sessions", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([]);
    });

    it("returns sessions with the newest day first", async () => {
        const older = await insertSession({ day: "2026-12-01" });
        const newer = await insertSession({ day: "2026-12-03" });
        // Inserted last but with a day in between, so id order alone would put it first.
        const middle = await insertSession({ day: "2026-12-02" });

        const res = await app.request("/api/sessions", {}, env);

        expect(res.status).toBe(200);
        const sessions = (await res.json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([newer.id, middle.id, older.id]);
    });

    it("returns the later-created session first when sessions share a day", async () => {
        const morning = await insertSession({ day: "2026-12-04" });
        const evening = await insertSession({ day: "2026-12-04" });

        const res = await app.request("/api/sessions", {}, env);

        const sessions = (await res.json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([evening.id, morning.id]);
    });

    it("leaves out sessions in the trash", async () => {
        const session = await insertSession();
        await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request("/api/sessions", {}, env);

        const sessions = (await res.json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([session.id]);
    });
});

describe("POST /api/sessions", () => {
    it("creates a session and returns 201", async () => {
        const res = await sendJson("POST", "/api/sessions", {
            day: "2026-12-04",
            notes: "heavy day",
            category: "push",
        });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({
            day: "2026-12-04",
            notes: "heavy day",
            category: "push",
        });
    });

    it("saves the session to the database", async () => {
        const res = await sendJson("POST", "/api/sessions", { day: "2026-12-04", category: "legs" });
        const { id } = (await res.json()) as { id: number };

        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(id).first();
        expect(row).toEqual({ id, day: "2026-12-04", notes: null, category: "legs", deleted_at: null });
    });

    it("stores notes as null when notes are not sent", async () => {
        const res = await sendJson("POST", "/api/sessions", { day: "2026-12-04", category: "push" });

        expect(await res.json()).toMatchObject({ notes: null });
    });

    it.each([
        ["an empty string", ""],
        ["whitespace only", "   "],
        ["null", null],
    ])("stores notes as null when notes are %s", async (_label, notes) => {
        const res = await sendJson("POST", "/api/sessions", { day: "2026-12-04", notes, category: "push" });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ notes: null });
    });

    it("trims surrounding whitespace from notes", async () => {
        const res = await sendJson("POST", "/api/sessions", {
            day: "2026-12-04",
            notes: "  heavy day  ",
            category: "push",
        });

        expect(await res.json()).toMatchObject({ notes: "heavy day" });
    });

    it.each([
        ["a date that does not exist", "2026-02-30"],
        ["slashes instead of hyphens", "2026/12/04"],
        ["an unpadded day", "2026-12-4"],
    ])("returns 400 when day is %s", async (_label, day) => {
        const res = await sendJson("POST", "/api/sessions", { day, category: "push" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when day is missing", async () => {
        const res = await sendJson("POST", "/api/sessions", { category: "push" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when category is invalid", async () => {
        const res = await sendJson("POST", "/api/sessions", { day: "2026-12-04", category: "arms" });

        expect(res.status).toBe(400);
    });
});

describe("GET /api/sessions/:id", () => {
    it("returns the session", async () => {
        const session = await insertSession({ day: "2026-12-04", notes: "heavy day", category: "legs" });

        const res = await app.request(`/api/sessions/${session.id}`, {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual(session);
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await app.request("/api/sessions/9999", {}, env);

        expect(res.status).toBe(404);
    });

    it("returns 404 when the session is in the trash", async () => {
        const session = await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request(`/api/sessions/${session.id}`, {}, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/sessions/abc", {}, env);

        expect(res.status).toBe(400);
    });
});

describe("PATCH /api/sessions/:id", () => {
    it("updates only the fields sent", async () => {
        const session = await insertSession({ day: "2026-12-01", notes: "heavy day", category: "push" });

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { day: "2026-12-02" });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ...session, day: "2026-12-02" });
    });

    it("keeps notes when notes are not sent", async () => {
        const session = await insertSession({ notes: "heavy day", category: "push" });

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { category: "pull" });

        expect(await res.json()).toMatchObject({ notes: "heavy day", category: "pull" });
    });

    it("updates notes", async () => {
        const session = await insertSession({ notes: "heavy day" });

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { notes: "light day" });

        expect(await res.json()).toMatchObject({ notes: "light day" });
    });

    it.each([
        ["null", null],
        ["an empty string", ""],
    ])("clears notes when notes are %s", async (_label, notes) => {
        const session = await insertSession({ notes: "heavy day" });

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { notes });

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ notes: null });
    });

    it("saves the change to the database", async () => {
        const session = await insertSession({ notes: "heavy day" });

        await sendJson("PATCH", `/api/sessions/${session.id}`, { notes: null });

        const row = await env.DB
            .prepare("SELECT notes FROM sessions WHERE id = ?")
            .bind(session.id)
            .first<{ notes: string | null }>();
        expect(row?.notes).toBeNull();
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await sendJson("PATCH", "/api/sessions/9999", { notes: "heavy day" });

        expect(res.status).toBe(404);
    });

    it("returns 404 and keeps the session unchanged when it is in the trash", async () => {
        const session = await insertSession({ notes: "heavy day", deleted_at: TRASHED_AT });

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { notes: "light day" });

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toEqual(session);
    });

    it("returns 400 when the body is empty", async () => {
        const session = await insertSession();

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, {});

        expect(res.status).toBe(400);
    });

    it("returns 400 when day is a date that does not exist", async () => {
        const session = await insertSession();

        const res = await sendJson("PATCH", `/api/sessions/${session.id}`, { day: "2026-02-30" });

        expect(res.status).toBe(400);
    });
});

describe("DELETE /api/sessions/:id", () => {
    it("moves the session to the trash and returns 204", async () => {
        const session = await insertSession({ notes: "heavy day" });

        const res = await app.request(`/api/sessions/${session.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(204);
        expect(await res.text()).toBe("");
        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toEqual({ ...session, deleted_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/) });
    });

    it("keeps the sets of the session", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const first = await insertSet({ session_id: session.id, exercise_id: exercise.id });
        const second = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        await app.request(`/api/sessions/${session.id}`, { method: "DELETE" }, env);

        const { results } = await env.DB.prepare("SELECT * FROM sets ORDER BY position").all();
        expect(results).toEqual([first, second]);
    });

    it("leaves other sessions out of the trash", async () => {
        const target = await insertSession();
        const other = await insertSession();

        await app.request(`/api/sessions/${target.id}`, { method: "DELETE" }, env);

        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(other.id).first();
        expect(row).toEqual(other);
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await app.request("/api/sessions/9999", { method: "DELETE" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 404 and keeps the original deleted_at when the session is already in the trash", async () => {
        const session = await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request(`/api/sessions/${session.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT deleted_at FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toEqual({ deleted_at: TRASHED_AT });
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/sessions/abc", { method: "DELETE" }, env);

        expect(res.status).toBe(400);
    });
});

describe("GET /api/sessions/:id/sets", () => {
    it("returns the sets of the session ordered by position", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const first = await insertSet({ session_id: session.id, exercise_id: exercise.id, position: 2 });
        const second = await insertSet({ session_id: session.id, exercise_id: exercise.id, position: 1 });

        const res = await app.request(`/api/sessions/${session.id}/sets`, {}, env);

        expect(res.status).toBe(200);
        // Inserted in reverse order, so id order alone would give the wrong result.
        expect(await res.json()).toEqual([second, first]);
    });

    it("does not return the sets of other sessions", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const other = await insertSession();
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });
        await insertSet({ session_id: other.id, exercise_id: exercise.id });

        const res = await app.request(`/api/sessions/${session.id}/sets`, {}, env);

        expect(await res.json()).toEqual([set]);
    });

    it("returns an empty array when the session has no sets", async () => {
        const session = await insertSession();

        const res = await app.request(`/api/sessions/${session.id}/sets`, {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([]);
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await app.request("/api/sessions/9999/sets", {}, env);

        expect(res.status).toBe(404);
    });

    it("returns 404 when the session is in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/sessions/${session.id}/sets`, {}, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/sessions/abc/sets", {}, env);

        expect(res.status).toBe(400);
    });
});

describe("POST /api/sessions/:id/sets", () => {
    it("creates a set and returns 201", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 62.5,
            reps: 8,
        });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({
            session_id: session.id,
            position: 1,
            exercise_id: exercise.id,
            weight: 62.5,
            reps: 8,
        });
    });

    it("saves the set to the database", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
        });
        const created = await res.json();

        const row = await env.DB
            .prepare("SELECT * FROM sets WHERE id = ?")
            .bind((created as { id: number }).id)
            .first();
        expect(row).toEqual(created);
    });

    it("appends the set after the last one", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        await insertSet({ session_id: session.id, exercise_id: exercise.id });
        await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
        });

        expect(await res.json()).toMatchObject({ position: 3 });
    });

    it("numbers positions per session", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const other = await insertSession();
        await insertSet({ session_id: other.id, exercise_id: exercise.id });
        await insertSet({ session_id: other.id, exercise_id: exercise.id });

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
        });

        expect(await res.json()).toMatchObject({ position: 1 });
    });

    it("ignores a position sent by the client", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
            position: 5,
        });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ position: 1 });
    });

    it("returns 404 when the session does not exist", async () => {
        const exercise = await insertExercise();

        const res = await sendJson("POST", "/api/sessions/9999/sets", {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
        });

        expect(res.status).toBe(404);
    });

    it("returns 404 and adds no set when the session is in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: exercise.id,
            weight: 60,
            reps: 10,
        });

        expect(res.status).toBe(404);
        const { results } = await env.DB.prepare("SELECT * FROM sets").all();
        expect(results).toEqual([]);
    });

    it("returns 400 when the exercise does not exist", async () => {
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, {
            exercise_id: 9999,
            weight: 60,
            reps: 10,
        });

        expect(res.status).toBe(400);
    });

    it.each([
        ["exercise_id is missing", { weight: 60, reps: 10 }],
        ["weight is missing", { exercise_id: 1, reps: 10 }],
        ["reps is missing", { exercise_id: 1, weight: 60 }],
        ["weight is negative", { exercise_id: 1, weight: -1, reps: 10 }],
        ["weight is a string", { exercise_id: 1, weight: "60", reps: 10 }],
        ["reps is 0", { exercise_id: 1, weight: 60, reps: 0 }],
        ["reps is not an integer", { exercise_id: 1, weight: 60, reps: 1.5 }],
    ])("returns 400 when %s", async (_label, body) => {
        const session = await insertSession();

        const res = await sendJson("POST", `/api/sessions/${session.id}/sets`, body);

        expect(res.status).toBe(400);
    });
});

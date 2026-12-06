import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../../worker/index.ts";
import { TRASHED_AT, insertExercise, insertSession, insertSet } from "./helpers.ts";

describe("GET /api/trash/sessions", () => {
    it("returns an empty array when the trash is empty", async () => {
        await insertSession();

        const res = await app.request("/api/trash/sessions", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([]);
    });

    it("returns only the sessions in the trash", async () => {
        await insertSession();
        const trashed = await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request("/api/trash/sessions", {}, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual([trashed]);
    });

    it("returns the most recently trashed session first", async () => {
        const older = await insertSession({ deleted_at: "2026-12-01T00:00:00Z" });
        const newer = await insertSession({ deleted_at: "2026-12-03T00:00:00Z" });
        // Inserted last but trashed in between, so id order alone would put it first.
        const middle = await insertSession({ deleted_at: "2026-12-02T00:00:00Z" });

        const res = await app.request("/api/trash/sessions", {}, env);

        const sessions = (await res.json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([newer.id, middle.id, older.id]);
    });

    it("returns the later-created session first when sessions were trashed at the same time", async () => {
        const first = await insertSession({ deleted_at: TRASHED_AT });
        const second = await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request("/api/trash/sessions", {}, env);

        const sessions = (await res.json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([second.id, first.id]);
    });
});

describe("POST /api/trash/sessions/:id/restore", () => {
    it("restores the session and returns it", async () => {
        const session = await insertSession({ notes: "heavy day", deleted_at: TRASHED_AT });

        const res = await app.request(`/api/trash/sessions/${session.id}/restore`, { method: "POST" }, env);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ...session, deleted_at: null });
    });

    it("makes the session and its sets available again", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        await app.request(`/api/trash/sessions/${session.id}/restore`, { method: "POST" }, env);

        const sessions = (await (await app.request("/api/sessions", {}, env)).json()) as { id: number }[];
        expect(sessions.map((s) => s.id)).toEqual([session.id]);
        const sets = await (await app.request(`/api/sessions/${session.id}/sets`, {}, env)).json();
        expect(sets).toEqual([set]);
    });

    it("undoes DELETE /api/sessions/:id", async () => {
        const session = await insertSession({ notes: "heavy day" });

        await app.request(`/api/sessions/${session.id}`, { method: "DELETE" }, env);
        await app.request(`/api/trash/sessions/${session.id}/restore`, { method: "POST" }, env);

        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toEqual(session);
    });

    it("returns 404 when the session is not in the trash", async () => {
        const session = await insertSession();

        const res = await app.request(`/api/trash/sessions/${session.id}/restore`, { method: "POST" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await app.request("/api/trash/sessions/9999/restore", { method: "POST" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/trash/sessions/abc/restore", { method: "POST" }, env);

        expect(res.status).toBe(400);
    });
});

describe("DELETE /api/trash/sessions/:id", () => {
    it("permanently deletes the session and returns 204", async () => {
        const session = await insertSession({ deleted_at: TRASHED_AT });

        const res = await app.request(`/api/trash/sessions/${session.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(204);
        expect(await res.text()).toBe("");
        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toBeNull();
    });

    it("deletes the sets of the session and keeps the sets of other sessions", async () => {
        const exercise = await insertExercise();
        const trashed = await insertSession({ deleted_at: TRASHED_AT });
        const other = await insertSession();
        await insertSet({ session_id: trashed.id, exercise_id: exercise.id });
        await insertSet({ session_id: trashed.id, exercise_id: exercise.id });
        const otherSet = await insertSet({ session_id: other.id, exercise_id: exercise.id });

        await app.request(`/api/trash/sessions/${trashed.id}`, { method: "DELETE" }, env);

        const { results } = await env.DB.prepare("SELECT * FROM sets").all();
        expect(results).toEqual([otherSet]);
    });

    it("lets the exercise used only by the deleted session be deleted", async () => {
        const exercise = await insertExercise();
        const session = await insertSession({ deleted_at: TRASHED_AT });
        await insertSet({ session_id: session.id, exercise_id: exercise.id });

        await app.request(`/api/trash/sessions/${session.id}`, { method: "DELETE" }, env);
        const res = await app.request(`/api/exercises/${exercise.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(204);
    });

    it("returns 404 and keeps the session and its sets when the session is not in the trash", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
        const set = await insertSet({ session_id: session.id, exercise_id: exercise.id });

        const res = await app.request(`/api/trash/sessions/${session.id}`, { method: "DELETE" }, env);

        expect(res.status).toBe(404);
        const row = await env.DB.prepare("SELECT * FROM sessions WHERE id = ?").bind(session.id).first();
        expect(row).toEqual(session);
        const { results } = await env.DB.prepare("SELECT * FROM sets").all();
        expect(results).toEqual([set]);
    });

    it("returns 404 when the session does not exist", async () => {
        const res = await app.request("/api/trash/sessions/9999", { method: "DELETE" }, env);

        expect(res.status).toBe(404);
    });

    it("returns 400 when the id is not a number", async () => {
        const res = await app.request("/api/trash/sessions/abc", { method: "DELETE" }, env);

        expect(res.status).toBe(400);
    });
});

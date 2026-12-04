import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../worker/index.ts";
import { insertSession, sendJson } from "./helpers.ts";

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
        expect(row).toEqual({ id, day: "2026-12-04", notes: null, category: "legs" });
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
    it.todo("returns the session");
    it.todo("returns 404 when the session does not exist");
});

describe("PATCH /api/sessions/:id", () => {
    it.todo("updates only the fields sent");
    it.todo("keeps notes when notes are not sent");
    it.todo("clears notes when notes are null or an empty string");
    it.todo("returns 404 when the session does not exist");
});

describe("DELETE /api/sessions/:id", () => {
    it.todo("deletes the session and its sets");
    it.todo("returns 404 when the session does not exist");
});

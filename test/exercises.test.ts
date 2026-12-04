import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../worker/index.ts";
import { insertExercise, insertSession, insertSet, sendJson } from "./helpers.ts";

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
});

describe("POST /api/exercises", () => {
    it("creates an exercise and returns 201", async () => {
        const res = await sendJson("POST", "/api/exercises", { name: "Squat", category: "legs" });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ name: "Squat", category: "legs" });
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
        expect(await res.json()).toEqual({ id: exercise.id, name: "Back Squat", category: "legs" });
    });

    it("updates only the category and keeps the name", async () => {
        const exercise = await insertExercise({ name: "Dip", category: "push" });

        const res = await sendJson("PATCH", `/api/exercises/${exercise.id}`, { category: "pull" });

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ id: exercise.id, name: "Dip", category: "pull" });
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

    it("returns 409 and keeps the exercise when sets use it", async () => {
        const exercise = await insertExercise();
        const session = await insertSession();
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

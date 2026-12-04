import { env } from "cloudflare:workers";
import { describe, it, expect } from "vitest";
import app from "../worker/index.ts";

function postJson(path: string, body: unknown) {
    return app.request(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    }, env);
}

describe("POST /api/exercises", () => {
    it("creates an exercise and returns 201", async () => {
        const res = await postJson("/api/exercises", { name: "Squat", category: "legs" });

        expect(res.status).toBe(201);
        expect(await res.json()).toMatchObject({ name: "Squat", category: "legs" });
    });

    it("returns 400 when name is empty", async () => {
        const res = await postJson("/api/exercises", { name: "", category: "legs" });

        expect(res.status).toBe(400);
    });

    it("returns 400 when category is invalid", async () => {
        const res = await postJson("/api/exercises", { name: "Curl", category: "arms" });

        expect(res.status).toBe(400);
    });
});

import { env } from "cloudflare:workers";
import { generateKeyPair } from "jose";
import { describe, it, expect } from "vitest";
import app from "../../worker/index.ts";
import { makeToken, send } from "./helpers.ts";

/** Requests the session list with the given Authorization header, or none. */
function requestWith(authorization?: string) {
    return app.request("/api/sessions", { headers: authorization ? { authorization } : {} }, env);
}

describe("access tokens", () => {
    it("lets a request with a valid token through", async () => {
        const res = await send("/api/sessions");

        expect(res.status).toBe(200);
    });

    it("rejects a request without a token", async () => {
        const res = await requestWith();

        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "unauthorized" });
    });

    it("rejects an Authorization header that is not a Bearer token", async () => {
        const res = await requestWith(`Basic ${btoa("user:password")}`);

        expect(res.status).toBe(401);
    });

    it("rejects a token that is not a JWT", async () => {
        const res = await requestWith("Bearer not-a-token");

        expect(res.status).toBe(401);
    });

    it("rejects an expired token", async () => {
        const token = await makeToken({ exp: Math.floor(Date.now() / 1000) - 60 });

        const res = await requestWith(`Bearer ${token}`);

        expect(res.status).toBe(401);
    });

    it("rejects a token for another API", async () => {
        const token = await makeToken({ aud: "https://other/api" });

        const res = await requestWith(`Bearer ${token}`);

        expect(res.status).toBe(401);
    });

    it("rejects a token from another issuer", async () => {
        const token = await makeToken({ iss: "https://other.jp.auth0.com/" });

        const res = await requestWith(`Bearer ${token}`);

        expect(res.status).toBe(401);
    });

    it("rejects a token signed with another key", async () => {
        const { privateKey } = await generateKeyPair("RS256");
        const token = await makeToken({}, privateKey);

        const res = await requestWith(`Bearer ${token}`);

        expect(res.status).toBe(401);
    });

    it("rejects a token without a user (sub)", async () => {
        const token = await makeToken({ sub: undefined });

        const res = await requestWith(`Bearer ${token}`);

        expect(res.status).toBe(401);
    });

    it("leaves /api/health open without a token", async () => {
        const res = await app.request("/api/health", {}, env);

        expect(res.status).toBe(200);
    });
});

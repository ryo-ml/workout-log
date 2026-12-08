import { env } from "cloudflare:workers";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import type { z } from "zod";
import { setKeysForTesting } from "../../worker/auth.ts";
import app from "../../worker/index.ts";
import type { createExerciseSchema, createSessionSchema, createSetSchema } from "../../worker/schemas.ts";

// The API checks access tokens against Auth0's public key. Tests use a key pair of their own instead,
// so they can sign tokens without Auth0 or the network.
const { publicKey, privateKey } = await generateKeyPair("RS256");
setKeysForTesting(createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: "RS256" }] }));

/** The Auth0 user id (sub) of the user that send and sendJson act as. */
export const TEST_SUB = "auth0|test-user";

/**
 * An access token like the ones Auth0 issues for this API, signed with the test key.
 * Override the claims to make an invalid one, e.g. { aud: "https://other/api" } or { exp: 0 }.
 */
export function makeToken(claims: JWTPayload = {}, key: CryptoKey = privateKey) {
    return new SignJWT({
        iss: `https://${env.AUTH0_DOMAIN}/`,
        aud: env.AUTH0_AUDIENCE,
        sub: TEST_SUB,
        exp: Math.floor(Date.now() / 1000) + 60 * 60,
        ...claims,
    })
        .setProtectedHeader({ alg: "RS256" })
        .sign(key);
}

/** Sends a request to the app as the test user, with a valid access token and the test bindings. */
export async function send(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await makeToken()}`);
    return app.request(path, { ...init, headers }, env);
}

/** Sends a request with a JSON body to the app as the test user. */
export function sendJson(method: string, path: string, body: unknown) {
    return send(path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
}

type ExerciseInput = z.infer<typeof createExerciseSchema>;
type Exercise = ExerciseInput & { id: number };

/**
 * Inserts an exercise directly into the test DB, bypassing the API and its validation.
 * Defaults: name "Squat", category "legs", weight_step 2.5.
 */
export async function insertExercise({
    name = "Squat",
    category = "legs",
    weight_step = 2.5,
}: Partial<ExerciseInput> = {}): Promise<Exercise> {
    const row = await env.DB
        .prepare("INSERT INTO exercises (name, category, weight_step) VALUES (?, ?, ?) RETURNING *")
        .bind(name, category, weight_step)
        .first<Exercise>();
    if (!row) {
        throw new Error("insertExercise: INSERT returned no row");
    }
    return row;
}

/** A deleted_at value for inserting sessions that are already in the trash. */
export const TRASHED_AT = "2026-12-05T00:00:00Z";

type SessionInput = z.infer<typeof createSessionSchema> & { deleted_at: string | null };
type Session = Required<SessionInput> & { id: number };

/**
 * Inserts a session directly into the test DB, bypassing the API and its validation.
 * Pass deleted_at to insert a session that is already in the trash.
 * Defaults: day "2026-12-01", notes null, category "push", deleted_at null.
 */
export async function insertSession({
    day = "2026-12-01",
    notes = null,
    category = "push",
    deleted_at = null,
}: Partial<SessionInput> = {}): Promise<Session> {
    const row = await env.DB
        .prepare("INSERT INTO sessions (day, notes, category, deleted_at) VALUES (?, ?, ?, ?) RETURNING *")
        .bind(day, notes, category, deleted_at)
        .first<Session>();
    if (!row) {
        throw new Error("insertSession: INSERT returned no row");
    }
    return row;
}

type SetInput = z.infer<typeof createSetSchema> & { session_id: number; position: number };
// Named WorkoutSet to avoid shadowing the built-in Set.
type WorkoutSet = SetInput & { id: number; created_at: string };

/**
 * Inserts a set directly into the test DB, bypassing the API and its validation.
 * session_id and exercise_id are required because the rows they point to must exist.
 * Defaults: position next after the last set in the session, weight 60, reps 10.
 */
export async function insertSet({
    session_id,
    exercise_id,
    position,
    weight = 60,
    reps = 10,
}: Pick<SetInput, "session_id" | "exercise_id"> & Partial<SetInput>): Promise<WorkoutSet> {
    const row = await env.DB
        .prepare(`
            INSERT INTO sets (session_id, position, exercise_id, weight, reps)
            VALUES (?, COALESCE(?, (SELECT COALESCE(MAX(position), 0) + 1 FROM sets WHERE session_id = ?)), ?, ?, ?)
            RETURNING *
        `)
        .bind(session_id, position ?? null, session_id, exercise_id, weight, reps)
        .first<WorkoutSet>();
    if (!row) {
        throw new Error("insertSet: INSERT returned no row");
    }
    return row;
}

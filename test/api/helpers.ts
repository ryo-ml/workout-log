import { env } from "cloudflare:workers";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import type { z } from "zod";
import { auth0 } from "../../shared/auth0.ts";
import { setKeysForTesting } from "../../worker/auth.ts";
import app from "../../worker/index.ts";
import type { createExerciseSchema, createSessionSchema, createSetSchema } from "../../worker/schemas.ts";

// The API checks access tokens against Auth0's public key. Tests use a key pair of their own instead,
// so they can sign tokens without Auth0 or the network.
const { publicKey, privateKey } = await generateKeyPair("RS256");
setKeysForTesting(createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: "RS256" }] }));

/** The Auth0 user id (sub) of the user that send and sendJson act as. */
export const TEST_SUB = "auth0|test-user";

/** The sub of a second user, for checking that users cannot see or change each other's data. */
export const OTHER_SUB = "auth0|other-user";

/**
 * The id in the users table of the user with this sub, adding the user if needed,
 * the same way the API does on a user's first request.
 */
export async function userIdOf(sub: string): Promise<number> {
    const row = await env.DB
        .prepare(`
            INSERT INTO users (auth0_sub) VALUES (?)
            ON CONFLICT (auth0_sub) DO UPDATE SET auth0_sub = excluded.auth0_sub
            RETURNING id
        `)
        .bind(sub)
        .first<{ id: number }>();
    if (!row) {
        throw new Error("userIdOf: the users upsert returned no row");
    }
    return row.id;
}

/**
 * An access token like the ones Auth0 issues for this API, signed with the test key.
 * Override the claims to make an invalid one, e.g. { aud: "https://other/api" } or { exp: 0 }.
 */
export function makeToken(claims: JWTPayload = {}, key: CryptoKey = privateKey) {
    return new SignJWT({
        iss: `https://${auth0.domain}/`,
        aud: auth0.audience,
        sub: TEST_SUB,
        exp: Math.floor(Date.now() / 1000) + 60 * 60,
        ...claims,
    })
        .setProtectedHeader({ alg: "RS256" })
        .sign(key);
}

/** Sends a request to the app with a valid access token and the test bindings, as the test user unless sub is given. */
export async function send(path: string, init: RequestInit = {}, sub = TEST_SUB) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await makeToken({ sub })}`);
    return app.request(path, { ...init, headers }, env);
}

/** Sends a request with a JSON body to the app, as the test user unless sub is given. */
export function sendJson(method: string, path: string, body: unknown, sub = TEST_SUB) {
    return send(path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    }, sub);
}

type ExerciseInput = z.infer<typeof createExerciseSchema>;
type Exercise = ExerciseInput & { id: number; user_id: number };

/**
 * Inserts an exercise directly into the test DB, bypassing the API and its validation.
 * Defaults: owned by the test user (pass sub for another), name "Squat", category "legs", weight_step 2.5.
 */
export async function insertExercise({
    sub = TEST_SUB,
    name = "Squat",
    category = "legs",
    weight_step = 2.5,
}: Partial<ExerciseInput> & { sub?: string } = {}): Promise<Exercise> {
    const row = await env.DB
        .prepare("INSERT INTO exercises (user_id, name, category, weight_step) VALUES (?, ?, ?, ?) RETURNING *")
        .bind(await userIdOf(sub), name, category, weight_step)
        .first<Exercise>();
    if (!row) {
        throw new Error("insertExercise: INSERT returned no row");
    }
    return row;
}

/** A deleted_at value for inserting sessions that are already in the trash. */
export const TRASHED_AT = "2026-12-05T00:00:00Z";

type SessionInput = z.infer<typeof createSessionSchema> & { deleted_at: string | null };
type Session = Required<SessionInput> & { id: number; user_id: number };

/**
 * Inserts a session directly into the test DB, bypassing the API and its validation.
 * Pass deleted_at to insert a session that is already in the trash.
 * Defaults: owned by the test user (pass sub for another), day "2026-12-01", notes null, category "push", deleted_at null.
 */
export async function insertSession({
    sub = TEST_SUB,
    day = "2026-12-01",
    notes = null,
    category = "push",
    deleted_at = null,
}: Partial<SessionInput> & { sub?: string } = {}): Promise<Session> {
    const row = await env.DB
        .prepare("INSERT INTO sessions (user_id, day, notes, category, deleted_at) VALUES (?, ?, ?, ?, ?) RETURNING *")
        .bind(await userIdOf(sub), day, notes, category, deleted_at)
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

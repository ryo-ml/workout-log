import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";
import { auth0 } from "../shared/auth0.ts";

/** The Hono environment of every route behind requireAuth: the bindings, and the logged-in user's id. */
export type AppEnv = { Bindings: Env; Variables: { userId: number } };

/** Auth0's public keys. Fetched on first use, then cached for the life of the Worker instance. */
let jwks: JWTVerifyGetKey | undefined;

/** For tests: verify tokens with these keys instead of Auth0's, so tests can sign their own tokens. */
export function setKeysForTesting(keys: JWTVerifyGetKey) {
    jwks = keys;
}

/**
 * Lets a request through only with a valid Auth0 access token for this API; otherwise 401.
 * The user's id in the users table is passed on as c.var.userId.
 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
    const payload = await verify(c.req.header("authorization"));
    if (!payload?.sub) return c.json({ error: "unauthorized" }, 401);
    c.set("userId", await userIdFor(payload.sub, c.env.DB));
    await next();
});

/**
 * The id of the user with this Auth0 id, adding the user on their first request.
 * Sign-ups are closed in Auth0, so only users added there get a valid token and reach this.
 */
async function userIdFor(sub: string, db: D1Database): Promise<number> {
    // Read first: after the first request the user is always there, and a read is cheaper than a write in D1.
    const existing = await db
        .prepare("SELECT id FROM users WHERE auth0_sub = ?")
        .bind(sub)
        .first<{ id: number }>();
    if (existing) return existing.id;

    // An upsert, not a plain INSERT: two first requests at once would both get here.
    // DO UPDATE rather than DO NOTHING, so RETURNING gives the existing row too.
    const user = await db
        .prepare(`
            INSERT INTO users (auth0_sub) VALUES (?)
            ON CONFLICT (auth0_sub) DO UPDATE SET auth0_sub = excluded.auth0_sub
            RETURNING id
        `)
        .bind(sub)
        .first<{ id: number }>();
    if (!user) throw new Error("userIdFor: the users upsert returned no row");
    return user.id;
}

/** The claims of the token in "Bearer <token>", or null when there is none or it is not valid for this API. */
async function verify(header: string | undefined): Promise<JWTPayload | null> {
    if (!header?.startsWith("Bearer ")) return null;
    const token = header.slice("Bearer ".length);

    jwks ??= createRemoteJWKSet(new URL(`https://${auth0.domain}/.well-known/jwks.json`));
    try {
        // Checks the signature, the issuer, the audience and the expiry.
        const { payload } = await jwtVerify(token, jwks, {
            issuer: `https://${auth0.domain}/`,
            audience: auth0.audience,
        });
        return payload;
    } catch {
        return null;
    }
}

import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";

/** Auth0's public keys. Fetched on first use, then cached for the life of the Worker instance. */
let jwks: JWTVerifyGetKey | undefined;

/** For tests: verify tokens with these keys instead of Auth0's, so tests can sign their own tokens. */
export function setKeysForTesting(keys: JWTVerifyGetKey) {
    jwks = keys;
}

/**
 * Lets a request through only with a valid Auth0 access token for this API; otherwise 401.
 * The user's Auth0 id (the token's sub) is passed on as c.var.sub.
 */
export const requireAuth = createMiddleware<{ Bindings: Env; Variables: { sub: string } }>(async (c, next) => {
    const payload = await verify(c.req.header("authorization"), c.env);
    if (!payload?.sub) return c.json({ error: "unauthorized" }, 401);
    c.set("sub", payload.sub);
    await next();
});

/** The claims of the token in "Bearer <token>", or null when there is none or it is not valid for this API. */
async function verify(header: string | undefined, env: Env): Promise<JWTPayload | null> {
    if (!header?.startsWith("Bearer ")) return null;
    const token = header.slice("Bearer ".length);

    jwks ??= createRemoteJWKSet(new URL(`https://${env.AUTH0_DOMAIN}/.well-known/jwks.json`));
    try {
        // Checks the signature, the issuer, the audience and the expiry.
        const { payload } = await jwtVerify(token, jwks, {
            issuer: `https://${env.AUTH0_DOMAIN}/`,
            audience: env.AUTH0_AUDIENCE,
        });
        return payload;
    } catch {
        return null;
    }
}

import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach } from "vitest";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// Storage is shared between tests in the same file, so start every test with empty tables.
// sets goes first because exercises are protected by ON DELETE RESTRICT, and users last
// because exercises and sessions refer to them.
beforeEach(async () => {
    await env.DB.batch([
        env.DB.prepare("DELETE FROM sets"),
        env.DB.prepare("DELETE FROM sessions"),
        env.DB.prepare("DELETE FROM exercises"),
        env.DB.prepare("DELETE FROM users"),
    ]);
});

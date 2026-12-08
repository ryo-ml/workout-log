import { Hono } from "hono";
import { requireAuth, type AppEnv } from "./auth.ts";
import exercises from "./routes/exercises.ts";
import sessions from "./routes/sessions.ts";
import sets from "./routes/sets.ts";
import trash from "./routes/trash.ts";

const app = new Hono<AppEnv>().basePath("/api");

// Open without a token, so the Worker can be checked from outside.
app.get("/health", (c) => c.json({ ok: true }));

// Every route registered after this needs a valid access token. /health above answers first.
app.use("*", requireAuth);

app.route("/exercises", exercises);
app.route("/sessions", sessions);
app.route("/sets", sets);
app.route("/trash", trash);

export default app;

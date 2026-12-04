import { Hono } from "hono";
import exercises from "./routes/exercises.ts";
import sessions from "./routes/sessions.ts";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.get("/health", (c) => c.json({ ok: true }));
app.route("/exercises", exercises);
app.route("/sessions", sessions);

export default app;

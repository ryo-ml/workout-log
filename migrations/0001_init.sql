-- Migration number: 0001 	 2026-11-18T14:02:32.467Z
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    auth0_sub TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('push', 'pull', 'legs')),
    weight_step REAL NOT NULL DEFAULT 2.5 CHECK(weight_step IN (1, 2, 2.5, 5))
);

CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    day TEXT NOT NULL CHECK(date(day) IS day),
    notes TEXT,
    category TEXT NOT NULL CHECK(category IN ('push', 'pull', 'legs')),
    deleted_at TEXT
);

CREATE TABLE sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK(position > 0),
    exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
    weight REAL NOT NULL CHECK(weight >= 0),
    reps INTEGER NOT NULL CHECK(reps > 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE(session_id, position)
);

CREATE INDEX idx_sets_exercise_id ON sets(exercise_id);
CREATE INDEX idx_exercises_user_id ON exercises(user_id);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);

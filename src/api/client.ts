import type {
    CreateExercise,
    CreateSession,
    CreateSet,
    Exercise,
    ExerciseHistorySet,
    ExerciseWithLast,
    Session,
    UpdateExercise,
    UpdateSession,
    UpdateSet,
    WorkoutSet,
} from "./types.ts";

/**
 * A request that did not succeed.
 * status is the HTTP status, or 0 when the request did not reach the server (offline, DNS, etc.)
 * or the access token could not be obtained.
 */
export class ApiError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }

    get isNetworkError() {
        return this.status === 0;
    }
}

/** Returns the access token for the API. null until set after login. */
let getToken: (() => Promise<string | undefined>) | null = null;

/** Set once after login. Every request then sends the token as "Authorization: Bearer ...". */
export function setTokenGetter(fn: () => Promise<string | undefined>) {
    getToken = fn;
}

async function request<T>(method: string, path: string, body?: unknown, init?: { keepalive?: boolean }): Promise<T> {
    let res: Response;
    try {
        const headers: Record<string, string> = {};
        if (body !== undefined) headers["content-type"] = "application/json";
        // Inside the try: a token that cannot be renewed (e.g. offline) fails like a network error.
        const token = await getToken?.();
        if (token) headers.authorization = `Bearer ${token}`;

        res = await fetch(`/api${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            keepalive: init?.keepalive,
        });
    } catch (error) {
        throw new ApiError(0, error instanceof Error ? error.message : "network error");
    }

    if (!res.ok) {
        // Errors are { "error": "..." }, except validation errors, which have the validator's own body.
        const data: unknown = await res.json().catch(() => null);
        const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
            ? data.error
            : `${method} ${path} failed with ${res.status}`;
        throw new ApiError(res.status, message);
    }
    if (res.status === 204) {
        return undefined as T;
    }
    return res.json() as Promise<T>;
}

export const api = {
    exercises: {
        list: () => request<ExerciseWithLast[]>("GET", "/exercises"),
        create: (body: CreateExercise) => request<Exercise>("POST", "/exercises", body),
        update: (id: number, body: UpdateExercise) => request<Exercise>("PATCH", `/exercises/${id}`, body),
        delete: (id: number) => request<void>("DELETE", `/exercises/${id}`),
        sets: (id: number) => request<ExerciseHistorySet[]>("GET", `/exercises/${id}/sets`),
    },
    sessions: {
        list: () => request<Session[]>("GET", "/sessions"),
        get: (id: number) => request<Session>("GET", `/sessions/${id}`),
        create: (body: CreateSession) => request<Session>("POST", "/sessions", body),
        update: (id: number, body: UpdateSession) => request<Session>("PATCH", `/sessions/${id}`, body),
        /** Moves the session to the trash. */
        delete: (id: number) => request<void>("DELETE", `/sessions/${id}`),
        sets: (id: number) => request<WorkoutSet[]>("GET", `/sessions/${id}/sets`),
        addSet: (id: number, body: CreateSet) => request<WorkoutSet>("POST", `/sessions/${id}/sets`, body),
    },
    sets: {
        update: (id: number, body: UpdateSet) => request<WorkoutSet>("PATCH", `/sets/${id}`, body),
        /** keepalive: the delete is also sent when the page is closing. See useSessionSets. */
        delete: (id: number) => request<void>("DELETE", `/sets/${id}`, undefined, { keepalive: true }),
    },
    trash: {
        list: () => request<Session[]>("GET", "/trash/sessions"),
        restore: (id: number) => request<Session>("POST", `/trash/sessions/${id}/restore`),
        /** Permanently deletes the session and its sets. Cannot be undone. */
        delete: (id: number) => request<void>("DELETE", `/trash/sessions/${id}`),
    },
};

# API Specification

## APIs
| Method | Path | Use | Success |
|---|---|---|---|
| GET | /api/exercises | Get all exercises | 200 |
| POST | /api/exercises | Add a new exercise | 201 |
| PATCH | /api/exercises/:id | Modify the specified exercise | 200 |
| DELETE | /api/exercises/:id | Delete the specified exercise | 204 |
| GET | /api/exercises/:id/sets | Get all sets of the specified exercise | 200 |
| GET | /api/sessions | Get all sessions | 200 |
| POST | /api/sessions | Add a new session | 201 |
| GET | /api/sessions/:id | Get the specified session | 200 |
| PATCH | /api/sessions/:id | Modify the specified session | 200 |
| DELETE | /api/sessions/:id | Move the specified session to the trash | 204 |
| GET | /api/sessions/:id/sets | Get all sets in the specified session | 200 |
| POST | /api/sessions/:id/sets | Add a new set | 201 |
| PATCH | /api/sets/:id | Modify the specified set (including its position) | 200 |
| DELETE | /api/sets/:id | Delete the specified set | 204 |
| GET | /api/trash/sessions | Get all sessions in the trash | 200 |
| POST | /api/trash/sessions/:id/restore | Restore the specified session from the trash | 200 |
| DELETE | /api/trash/sessions/:id | Permanently delete the specified session and its sets | 204 |
| GET | /api/health | Check that the Worker is running. The only path that needs no access token | 200 |

## Authentication
Every request except `GET /api/health` needs an Auth0 access token for this API, in the header `Authorization: Bearer <token>`. The Worker checks the token's signature against Auth0's public keys, its issuer (`https://<AUTH0_DOMAIN>/`), its audience (`AUTH0_AUDIENCE`) and its expiry. Both come from [shared/auth0.ts](../shared/auth0.ts), which the frontend uses to log in.

Each request acts for the user in the token. The user is added to `users` on their first request (see [database.md](database.md)). A user only sees and changes their own exercises, sessions and sets: another user's data answers 404, as if it did not exist, and another user's exercise in a request body answers 400, like an exercise that does not exist.

## Conventions
- Request and response bodies are JSON. Keys are snake_case and match the database columns (see [database.md](database.md)). Exercises and sessions in responses include `user_id`, which is always the user of the request.
- POST and PATCH return the created or updated row. DELETE returns no body.
- Errors return a JSON body of the form `{ "error": "..." }`, except validation errors (400), which return the validator's own body.

| Status | When |
|---|---|
| 400 Bad Request | The `:id` is not a positive integer, the body fails validation, or the body refers to an exercise that does not exist or belongs to another user |
| 401 Unauthorized | The access token is missing, or not valid for this API. The body is `{ "error": "unauthorized" }` |
| 404 Not Found | The resource in the URL does not exist or belongs to another user. Outside `/api/trash`, a session in the trash and its sets count as not existing |
| 409 Conflict | `DELETE /api/exercises/:id` on an exercise that is still used by sets |

## Request bodies
### Exercises
| Field | Type | POST | PATCH | Rules |
|---|---|---|---|---|
| `name` | string | required | optional | Trimmed. Must not be empty |
| `category` | string | required | optional | `push`, `pull` or `legs` |
| `weight_step` | number | optional | optional | `1`, `2`, `2.5` or `5`. Defaults to `2.5` on POST |

### Sessions
| Field | Type | POST | PATCH | Rules |
|---|---|---|---|---|
| `day` | string | required | optional | A real calendar date in `YYYY-MM-DD` |
| `notes` | string or null | optional | optional | See [Session notes](#session-notes) |
| `category` | string | required | optional | `push`, `pull` or `legs` |

### Sets
| Field | Type | POST | PATCH | Rules |
|---|---|---|---|---|
| `exercise_id` | integer | required | optional | Must refer to an existing exercise, otherwise 400 |
| `weight` | number | required | optional | 0 or greater |
| `reps` | integer | required | optional | 1 or greater |
| `position` | integer | ignored | optional | See [`position` in `PATCH /api/sets/:id`](#position-in-patch-apisetsid) |

- Numbers must be JSON numbers. Strings such as `"60"` are rejected.
- Keys that are not listed are ignored.

## Responses
### Ordering
| Endpoint | Order |
|---|---|
| `GET /api/exercises` | Created order (`id` ascending) |
| `GET /api/sessions` | Newest `day` first. Sessions on the same day: the later-created one first |
| `GET /api/sessions/:id/sets` | `position` ascending |
| `GET /api/exercises/:id/sets` | Same session order as `GET /api/sessions`, then `position` ascending within a session |
| `GET /api/trash/sessions` | Most recently trashed first (`deleted_at` descending) |

### Sessions
- Session rows include `deleted_at`. It is always `null` outside the trash, and the time the session was trashed inside it.

### Last set of each exercise
- `GET /api/exercises` returns each exercise with two extra fields, so the Exercises list does not need one request per exercise:
  - `last_day`: the `day` of the newest session that has the exercise, in the same order as `GET /api/sessions`.
  - `last_set`: `{ "weight": 62.5, "reps": 8 }`, the set of the exercise with the highest `position` in that session.
- Both are `null` when the exercise has no sets. Sessions in the trash are left out.
- They are computed from the sets on every request, not stored. The other exercise endpoints return exercise rows as they are, without them.

```json
{ "id": 1, "name": "Bench press", "category": "push", "weight_step": 2.5,
  "last_day": "2026-12-05", "last_set": { "weight": 62.5, "reps": 8 } }
```

### Sets of an exercise
- `GET /api/exercises/:id/sets` returns each set with an extra `day` field, the `day` of its session, so the history of an exercise can be shown without fetching the sessions.
- The other set endpoints return set rows as they are, without `day`.

## Behaviors
### PATCH
- Only the fields that are sent are changed. The others keep their values.
- At least one field must be sent. An empty body `{}` returns `400 Bad Request`.

### Session notes
- An empty string, a whitespace-only string and `null` are all stored as `null`, so "no notes" is always `null`.
- Other strings are stored with the surrounding whitespace trimmed.
- In PATCH, sending `null` or `""` clears the notes. Omitting `notes` keeps them.

### Deletion
- `DELETE /api/sessions/:id` does not delete the session. It moves the session to the trash, together with its sets. See [Trash](#trash).
- `DELETE /api/sets/:id` deletes the set immediately. Sets have no trash.
- An exercise that is used by any set cannot be deleted. The API returns `409 Conflict`. This includes sets of sessions in the trash, so that those sessions can still be restored. Delete those sets, or permanently delete those sessions, first.

### Trash
- Only sessions can be moved to the trash. A session in the trash keeps its id and its sets.
- Outside `/api/trash`, a session in the trash and its sets are treated as if they did not exist:
  - `GET /api/sessions`, `GET /api/exercises/:id/sets` and the last set in `GET /api/exercises` leave them out.
  - The other endpoints return `404 Not Found` for them: `GET`, `PATCH` and `DELETE /api/sessions/:id`, `GET` and `POST /api/sessions/:id/sets`, and `PATCH` and `DELETE /api/sets/:id`.
- `POST /api/trash/sessions/:id/restore` moves the session back with its sets unchanged and returns the restored session.
- `DELETE /api/trash/sessions/:id` permanently deletes the session and its sets (`ON DELETE CASCADE`). This cannot be undone.
- Both trash endpoints return `404 Not Found` when the session is not in the trash, including when it exists but has not been trashed. A session must be moved to the trash before it can be permanently deleted.
- Sessions stay in the trash until they are restored or permanently deleted. They are not removed automatically.

### Set positions
- Positions within a session are always contiguous: 1, 2, ..., N, where N is the number of sets in the session.
- `POST /api/sessions/:id/sets` appends the new set at position N + 1. The client does not send `position`.
- `DELETE /api/sets/:id` renumbers the sets after the deleted one, shifting each of them down by one, so no gap is left.
- The set and position changes of a move or a delete run in a single `db.batch`, so they either all apply or none do.
- A set always stays in the session it was created in. `session_id` cannot be changed.

## Validation
### `position` in `PATCH /api/sets/:id`
- `position` is the 1-based target order of the set within its session.
- It must be an integer from 1 to N, where N is the number of sets in the session. Otherwise the API returns `400 Bad Request`.
- When a set moves, the other sets between its old and new positions shift by one to fill the gap.
- This range keeps every position far below the temporary offset (1,000,000) used while shifting, so the shift never collides with existing positions.

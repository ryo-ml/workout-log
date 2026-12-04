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
| DELETE | /api/sessions/:id | Delete the specified session | 204 |
| GET | /api/sessions/:id/sets | Get all sets in the specified session | 200 |
| POST | /api/sessions/:id/sets | Add a new set | 201 |
| PATCH | /api/sets/:id | Modify the specified set (including its position) | 200 |
| DELETE | /api/sets/:id | Delete the specified set | 204 |

## Conventions
- Request and response bodies are JSON. Keys are snake_case and match the database columns (see [database.md](database.md)).
- POST and PATCH return the created or updated row. DELETE returns no body.
- Errors return a JSON body of the form `{ "error": "..." }`, except validation errors (400), which return the validator's own body.

| Status | When |
|---|---|
| 400 Bad Request | The `:id` is not a positive integer, the body fails validation, or the body refers to an exercise that does not exist |
| 404 Not Found | The resource in the URL does not exist |
| 409 Conflict | `DELETE /api/exercises/:id` on an exercise that is still used by sets |

## Request bodies
### Exercises
| Field | Type | POST | PATCH | Rules |
|---|---|---|---|---|
| `name` | string | required | optional | Trimmed. Must not be empty |
| `category` | string | required | optional | `push`, `pull` or `legs` |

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
- Deleting a session also deletes its sets (`ON DELETE CASCADE`).
- An exercise that is used by any set cannot be deleted. The API returns `409 Conflict`. Delete those sets first.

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

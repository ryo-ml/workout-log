# API Specification

## APIs
| Method | Path | Use |
|---|---|---|
| GET | /api/exercises | Get all exercises |
| POST | /api/exercises | Add a new exercise |
| PATCH | /api/exercises/:id | Modify the specified exercise |
| DELETE | /api/exercises/:id | Delete the specified exercise |
| GET | /api/exercises/:id/sets | Get all sets of the specified exercise |
| GET | /api/sessions | Get all sessions |
| POST | /api/sessions | Add a new session |
| GET | /api/sessions/:id | Get the specified session |
| PATCH | /api/sessions/:id | Modify the specified session |
| DELETE | /api/sessions/:id | Delete the specified session |
| GET | /api/sessions/:id/sets | Get all sets in the specified session |
| POST | /api/sessions/:id/sets | Add a new set |
| PATCH | /api/sets/:id | Modify the specified set (including its position) |
| DELETE | /api/sets/:id | Delete the specified set |

## Behaviors
### Set positions
- Positions within a session are always contiguous: 1, 2, ..., N, where N is the number of sets in the session.
- `POST /api/sessions/:id/sets` appends the new set at position N + 1. The client does not send `position`.
- `DELETE /api/sets/:id` renumbers the sets after the deleted one, shifting each of them down by one, so no gap is left.
- The set and position changes of a move or a delete run in a single `db.batch`, so they either all apply or none do.

## Validation
### `position` in `PATCH /api/sets/:id`
- `position` is the 1-based target order of the set within its session.
- It must be an integer from 1 to N, where N is the number of sets in the session. Otherwise the API returns `400 Bad Request`.
- When a set moves, the other sets between its old and new positions shift by one to fill the gap.
- This range keeps every position far below the temporary offset (1,000,000) used while shifting, so the shift never collides with existing positions.

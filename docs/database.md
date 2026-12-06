# DB Specification

## ER Diagram
```mermaid
erDiagram
    exercises ||--o{ sets: ""
    sessions ||--o{ sets : ""

    exercises {
        int id PK
        string name
        string category
        float weight_step
    }

    sets {
        int id PK
        int session_id FK, UK
        int position UK
        int exercise_id FK
        float weight
        int reps
        datetime created_at
    }

    sessions {
        int id PK
        date day
        string notes
        string category
        datetime deleted_at
    }
```

## Tables
### exercises
| column | type | constraints | description |
|---|---|---|---|
| id | int | PK, AUTOINCREMENT | |
| name | string | NOT NULL | |
| category | string | NOT NULL, push \| pull \| legs | |
| weight_step | float | NOT NULL, DEFAULT 2.5, 1 \| 2 \| 2.5 \| 5 | kg. How much the ± buttons change the weight for this exercise |

### sets
| column | type | constraints | description |
|---|---|---|---|
| id | int | PK, AUTOINCREMENT | |
| session_id | int | NOT NULL, FK → sessions.id (ON DELETE CASCADE), UNIQUE (session_id, position) | |
| position | int | NOT NULL, UNIQUE (session_id, position), > 0 | Order within the session |
| exercise_id | int | NOT NULL, FK → exercises.id (ON DELETE RESTRICT) | |
| weight | float | NOT NULL, >= 0 | kg |
| reps | int | NOT NULL, > 0 | |
| created_at | datetime | NOT NULL, DEFAULT now | UTC, `YYYY-MM-DDTHH:MM:SSZ` |

### sessions
| column | type | constraints | description |
|---|---|---|---|
| id | int | PK, AUTOINCREMENT | |
| day | date | NOT NULL, valid date | JST, `YYYY-MM-DD` |
| notes | string | | |
| category | string | NOT NULL, push \| pull \| legs | |
| deleted_at | datetime | | UTC, `YYYY-MM-DDTHH:MM:SSZ`. NULL unless the session is in the trash |

## Indexes
| table | columns | purpose |
|---|---|---|
| sets | session_id, position | Created implicitly by the UNIQUE constraint; serves per-session queries and `ON DELETE CASCADE` |
| sets | exercise_id | Per-exercise history queries; avoids a full scan on `ON DELETE RESTRICT` checks |

## Design Principles
- `exercises.category` describes a category for each exercise, while `sessions.category` describes a category for a session. A session can contain exercises from multiple categories.
- `sets.position` enables alternating exercises. The set number for each exercise is computed from it.
- `sets.position` is kept contiguous (1..N) within a session: deleting a set renumbers the sets after it.
- Ids use `AUTOINCREMENT`, so the id of a deleted row is never given to a new one. A URL such as `/exercises/6` of a deleted exercise then shows "not found" instead of another exercise.
- `sets.id` identifies a set, and `sets.position` only represents its order, so a set keeps its id when it is moved. Moving a set shifts the other sets' positions in two steps (park them at a large offset, then move them back) to avoid UNIQUE conflicts during the UPDATE.
- Deleting a session is a soft delete: it sets `sessions.deleted_at` and keeps the row and its sets, so the session can be restored with the same id. Only sessions have a trash. Sets are small enough to re-enter, and exercises in use are already protected by `ON DELETE RESTRICT`.
- The trash is a column, not a separate table, because `sets.session_id` references `sessions`. Moving rows to another table would mean moving their sets too, and restoring would mean moving everything back.
- Every query outside the trash must exclude sessions with a non-NULL `deleted_at`, together with their sets.
- `exercises.weight_step` belongs to the exercise, not to the user or the app, because the step depends on the equipment: barbells move in 2.5 kg, dumbbells in 1 or 2 kg, machines often in 5 kg. It only drives the ± buttons; `sets.weight` can still be any value.
- `sets.weight` is 0 for bodyweight exercises. (It might be better to have an `is_bodyweight` column or another column.)

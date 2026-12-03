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
    }

    sets {
        int session_id PK, FK
        int position PK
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
    }
```

## Tables
### exercises
| column | type | constraints | description |
|---|---|---|---|
| id | int | PK | |
| name | string | NOT NULL | |
| category | string | NOT NULL, push \| pull \| legs | |

### sets
| column | type | constraints | description |
|---|---|---|---|
| session_id | int | PK, NOT NULL, FK → sessions.id (ON DELETE CASCADE) | |
| position | int | PK, NOT NULL, > 0 | |
| exercise_id | int | NOT NULL, FK → exercises.id (ON DELETE RESTRICT) | |
| weight | float | NOT NULL, >= 0 | kg |
| reps | int | NOT NULL, > 0 | |
| created_at | datetime | NOT NULL, DEFAULT now | UTC, `YYYY-MM-DDTHH:MM:SSZ` |

### sessions
| column | type | constraints | description |
|---|---|---|---|
| id | int | PK | |
| day | date | NOT NULL, valid date | JST, `YYYY-MM-DD` |
| notes | string | | |
| category | string | NOT NULL, push \| pull \| legs | |

## Indexes
| table | columns | purpose |
|---|---|---|
| sets | exercise_id | Per-exercise history queries; avoids a full scan on `ON DELETE RESTRICT` checks |

## Design Principles
- `exercises.category` describes a category for each exercise, while `sessions.category` describes a category for a session. A session can contain exercises from multiple categories.
- `sets.position` enables alternating exercises. The set number for each exercise is computed from it.
- `sets.weight` is 0 for bodyweight exercises. (It might be better to have an `is_bodyweight` column or another column.)

# Requirements

What the app is for and what it must do. How the app meets these is described in the design documents: [screens.md](screens.md), [api.md](api.md) and [database.md](database.md).

## Purpose
A personal log of strength training. During a workout it records each set (exercise, weight and reps), and it shows what was done last time, to decide the weight for today.

## Users
Mainly one person, the owner. The owner can add a few other people, each with their own data. Workouts follow a Push, Pull and Legs split, and each session has one of these categories.

The app is used mainly on an iPhone at the gym, between sets, and sometimes on a PC at home.

## Use Cases
What the app is used for, grouped by where it is used. Frequency: ★★★ many times per workout, ★★ once per workout or day, ★ occasionally.

### At the gym, during a workout (smartphone)
| Task | Frequency | Notes |
|---|---|---|
| Start today's session (day, category) | ★★ | The day is today unless changed |
| Record a set (exercise, weight, reps) | ★★★ | The main task. See [Primary Task](#primary-task-recording-a-set) |
| See what was done for this exercise last time | ★★★ | Weight and reps of the previous session, to decide today's weight |
| Fix a set entered by mistake (weight, reps, exercise) | ★★ | |
| Delete a set entered by mistake | ★★ | |
| Reorder sets | ★ | When sets were entered in the wrong order |
| Write notes for the session | ★★ | e.g. condition, sleep |
| Add an exercise that is not registered yet | ★ | Without leaving the session |

### After a workout, at home (smartphone or PC)
| Task | Frequency | Notes |
|---|---|---|
| Look back at past sessions | ★★ | Newest first |
| See the history of an exercise | ★★ | How weight and reps changed over time |
| Fix the day, category or notes of a session | ★ | |

### Occasionally
| Task | Frequency | Notes |
|---|---|---|
| Add, rename or recategorize exercises | ★ | |
| Delete an exercise that is no longer used | ★ | Only an exercise that no set uses, so no history is lost |
| Move a session to the trash | ★ | |
| Restore a session from the trash, or delete it permanently | ★ | |

## Primary Task: recording a set
Recording a set is by far the most frequent task, done dozens of times per session, on a smartphone, during the 1–3 minutes of rest between sets. It must be fast and hard to get wrong.

- **Few taps**: Recording the next set when nothing changes takes at most two taps.
- **Prefilled values**: The weight and reps start from the most likely values: the last set of the same exercise in this session, or else the last session that had the exercise.
- **Small changes without a keyboard**: Weight and reps can be changed by one step at a time with buttons. The weight step depends on the exercise (e.g. 2.5 kg for a barbell, 1 kg for a machine).
- **Direct input**: Larger changes can be typed in, including weights off the step (e.g. 62.5, 18.75).
- **One thumb**: Every control used while recording can be tapped reliably with one thumb.
- **Hard to mix up**: Weight and reps cannot be confused with each other, and neither can increase and decrease.
- **Last time at a glance**: The sets of the previous session for the exercise are visible while recording.
- **Easy undo**: A set recorded by mistake can be fixed or deleted right away.
- **No screen changes**: Starting a session leads straight to recording, and recording never needs a screen change.
- **Weak signal**: Recording never waits for the network. The signal in a gym is often weak or missing.

How the screens meet these is in [Recording a set](screens.md#recording-a-set).

## Non-functional Requirements
- **Access**: The app and the API need a login (Auth0). There is no sign-up: the owner adds users in Auth0, and each user sees only their own data.
- **Devices**: iPhone Safari first, at a width of 390 pt. Desktop browsers are also supported. Light and dark appearance.
- **Offline**: Sets recorded without a connection are kept on the phone and sent when the connection is back. Opening the app without a connection is also expected (not built yet; it needs HTTPS, so it comes after deployment).
- **Data**: Data is kept until the owner deletes it. A session moved to the trash stays there until it is deleted forever. Deleting an exercise never deletes sets.
- **Language**: The interface is in English.

## Out of Scope (for now)
- Rest timer between sets
- Workout templates or plans
- Charts of the history (a list first, charts later if needed)
- Sign-up by users themselves, and sharing data between users

## Open Questions
- Should switching to another exercise in the middle of a session (supersets, alternating exercises) be as easy as recording the same one?
- For bodyweight exercises (weight 0), should the weight field be hidden?
- Backups: is Time Travel of Cloudflare D1 (restore to any minute of the last 7 days on the free plan, 30 days on the paid plan) enough, or should the data also be exported somewhere?
- Cost: should the app stay within the free plan of Cloudflare?

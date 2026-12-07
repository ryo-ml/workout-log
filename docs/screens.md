# Screen Specification

Snapshots of the Figma design as of 2026-12-07 are in [design/](design/). The Figma file is the source of truth; the snapshots are not updated with every change.

| Image | Contents |
|---|---|
| [Flow](design/0-flow.png) | Screens and sheets, and how they lead to each other |
| [Main screens](design/1-main-screens.png) | Sessions, Session, Exercises, Exercise history, Trash |
| [Session states](design/2-session-states.png) | Swipe to delete, Undo, edit in place, the previous session, the keypad, after recording a set |
| [Sheets](design/3-sheets.png) | New session, Edit session, Record set, Choose exercise, Notes, Exercise form, Settings |
| [Loading, offline and errors](design/4-loading-offline-errors.png) | Skeletons, load errors, unsent and failed sets |
| [Empty states](design/5-empty-states.png) | Each screen with nothing in it yet |
| [Dark mode](design/6-dark-mode.png) | The main screens and sheets in dark |

## Use Cases
What the app is used for, grouped by where it is used. Frequency: ★★★ many times per workout, ★★ once per workout or day, ★ occasionally.

### At the gym, during a workout (smartphone)
| Task | Frequency | Notes |
|---|---|---|
| Start today's session (day, category) | ★★ | `day` defaults to today |
| Record a set (exercise, weight, reps) | ★★★ | The main task. See [Primary Task](#primary-task) |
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
| Delete an exercise that is no longer used | ★ | Only possible when no set uses it (409) |
| Move a session to the trash | ★ | |
| Restore a session from the trash, or delete it permanently | ★ | |

### Out of scope (for now)
- Rest timer between sets
- Workout templates or plans
- Charts of the history (a list first, charts later if needed)
- Multiple users

## Primary Task
Recording a set during a workout is by far the most frequent task, done dozens of times per session, on a smartphone, between sets. The design is centered on making it fast and hard to get wrong.

### Requirements
- **Few taps**: Recording the next set of the same exercise takes two taps when nothing changes: Record set opens the Record set sheet with the values of the last set, and Record set in the sheet records it. The rest between sets is 1–3 minutes, so one tap more than a fixed panel is acceptable for a list that gets the whole screen.
- **Prefilled values**: The form starts with the exercise, weight and reps of the last set in the session. When another exercise is chosen, the form takes the weight and reps of that exercise's latest set in this session. For the first set of an exercise, it starts with the values from the last session that had that exercise.
- **Easy adjustment**: Weight changes in the weight step of the exercise (1, 2, 2.5 or 5 kg, 2.5 kg by default) and reps in steps of ±1 with buttons, so the keyboard is rarely needed for small changes. See [Weight step](#weight-step).
- **Direct input**: Weight and reps can also be typed in directly, for larger changes or values off the ±2.5 kg steps. Weight opens a decimal keypad (e.g. 62.5, 18.75) and reps a number keypad.
- **Large targets**: The record button and the ± buttons are large enough to tap reliably with one thumb.
- **Hard to mix up**: Weight and reps are in two rows, one above the other, with − and + at the two ends of each row. No two ± buttons sit next to each other.
- **Last time at a glance**: The sets of the previous session for the current exercise are shown next to the form, or "No previous session" when there is none. Not "First time": the exercise may already have sets today.
- **Easy undo**: A set recorded by mistake can be fixed or deleted right away from the list of today's sets.
- **One screen**: Starting a session leads straight to the screen where sets are recorded. Recording never needs a screen change.
- **Weak signal**: A set recorded without a connection is kept on the phone and sent later, so recording never waits for the network. See [Offline and failed sets](#offline-and-failed-sets).

### Open questions
- Should switching to another exercise in the middle of a session (supersets, alternating exercises) be as easy as recording the same one?
- For bodyweight exercises (weight 0), should the weight field be hidden?

## Screens
One screen per main purpose. Tasks that are small or must not take the user away from the current screen open as a sheet (a panel that slides up from the bottom) on top of it instead of a separate screen.

| Screen | URL | Main purpose |
|---|---|---|
| Sessions | `/` | Look back at past sessions and start a new one |
| Session | `/sessions/:id` | Record and fix the sets of a session |
| Exercises | `/exercises` | Manage exercises |
| Exercise history | `/exercises/:id` | See how an exercise progressed over time |
| Trash | `/trash` | Restore or permanently delete sessions |

### Sheets
| Sheet | Opened from | Purpose |
|---|---|---|
| New session | Sessions | Choose the day and category, then go straight to the new session |
| Record set | Session (Record set) | Choose the exercise, weight and reps of the next set and record it |
| Edit session | Session | Change the day, category or notes, or move the session to the trash |
| Notes | Session (the notes) | Write or change the notes only |
| Choose exercise | Record set, Session (a set being edited) | Pick the exercise for the next set, or add a new one on the spot |
| Exercise form | Exercises (Add), Exercise history (Edit), Choose exercise | Add an exercise, or rename, recategorize or delete it |
| Previous session | Session | See every set of the previous session with the same category, read only |
| Settings | Sessions | Choose System, Light or Dark appearance |

### Transitions
How the screens and sheets lead to each other is drawn in [Flow](design/0-flow.png) (and on the Flow page in Figma). The rules below are not visible in the drawing.

- **Back**: Back (the header link or the browser) returns to the previous screen. It is not drawn.
- **Closing a sheet**: Saving or canceling closes the sheet and returns to the screen it was opened from, except where the drawing shows an arrow to another screen.
- **Adding an exercise during a workout**: When Exercise form is opened from Choose exercise, saving selects the new exercise for the next set and returns to Session.
- **Trash**: Restoring or permanently deleting a session removes it from the list, and the user stays on Trash.

### Headers
- **Browse screens** (Sessions, Exercises, Exercise history, Trash): a top bar with back or links, then a large title, with a count under it.
- **Session**: one compact line, so the sets get more room. Back on the left, the day and the category chip in the middle, Edit on the right.

### Counts
- Under the title: the total, such as "9 sessions" on Sessions and Exercise history, "12 exercises" on Exercises, and the number of trashed sessions on Trash.
- Month headings on Sessions and Exercise history show the number of sessions in that month, such as "December 2026 · 3".
- Category headings on Exercises show the number of exercises in that category.
- Every month or category heading after the first has 28 pt above it instead of 16, so each heading reads as part of the card below it, not the one above.
- "Today's sets · 5" on Session shows the number of sets.
- The API has no paging now, so the counts are computed on the frontend from the full list. If lists are ever loaded in pages, the counts must come from the API.

### Buttons
| Kind | Look | Used for |
|---|---|---|
| Primary | Accent fill, white text | The one main action of a screen or sheet: Record set, Done, Start session, Continue today's session. At most one per screen or sheet |
| Secondary | Light accent fill, accent text | Actions that repeat for each item or sit next to another action: Restore, the ± buttons |
| Destructive | Light red fill, red text | Move to trash, Delete set, Delete exercise, Delete forever |
| Disabled | Gray fill, gray text | An action that cannot be done now, such as Delete exercise after it was refused |
| Text link | Accent text, no fill | Navigation and sheet actions: back, Edit, Cancel, Save, Change |

Solid red is used only for the last step of a deletion:
- The trash button revealed by swiping a set. It shows only an icon, so it has the accessible name "Delete set".
- Delete forever in the confirmation dialog on Trash. Cancel next to it has a gray fill and dark text, so the two do not look alike.

### Lists
- Lists that only open another screen (Sessions, Exercises, Exercise history) group their rows in one card per month or category.
- Trash uses one card per session, because each card has its own buttons.

### Today
- **Session day**: Wherever a session's day is shown (Sessions, Exercise history, Trash), the day is shown as "Today · Fri, Dec 5" in the accent color and bold when it is today.
- **Moved to trash**: On Trash, the day a session was moved to the trash is shown as "Moved to trash today" when it is today.

### Editing sets
Sets are fixed, deleted and reordered on Session itself, without a sheet.

- **Rows**: each set is 60 pt tall, enough for two lines (a set marked "Not sent"), so every row has the same height. Shorter than the 64 pt rows of Sessions and Exercises, which always have room for two lines, because a workout can have 15 to 20 sets.
- **Fix**: Tapping a set opens it in place, with the exercise, weight and reps, Delete set and Done. The exercise is in the same gray box with Change › as in the Record set sheet. The Record set button is hidden while a set is open.
- **Closing a set**: Done, a tap on its header ("SET 1" and a ^ at the same place as the ⌄ of a closed set, so it seems to flip; the tap area is 44 pt tall, reaches up and to the sides into the padding, and stays 8 pt above the exercise box), a tap outside the set and Escape all close it and keep the changes. A tap on another set saves this one and opens that one. Scrolling does not close it, and neither do taps in Choose exercise opened from it. There is no Cancel: to undo a change, change the value back.
- **Delete**: Swiping a set to the left deletes it. Only the left is used, because iOS Safari uses a swipe from the left edge for Back.
  - A partial swipe reveals a trash button and stops there. Tapping the button deletes the set. The button shows only an icon, so it has the accessible name "Delete set".
  - A swipe past half the width of the row deletes the set when the finger is released.
  - Either way, an Undo toast is shown for a few seconds. Sets have no trash, so Undo is the only way back.
- **Reorder**: Dragging the ≡ handle moves a set. Only the handle starts a drag, so it does not conflict with swiping or scrolling.

### Saving changes
- **In a sheet**: Edit session, Notes and Exercise form have Cancel and Save. Nothing changes until Save, because a sheet changes several fields at once and leaving it should be a way out.
- **In the list**: a set opened in place applies its changes when it is closed, by Done or any other way. Fixing a number during a workout should take no extra tap.
- Settings applies a choice at once, like the list, so it has only Done.

### Deleting an exercise
An exercise is deleted from the Exercise form sheet, opened with Edit on Exercise history. It can be deleted only when no set uses it, including sets of sessions in the trash.

- **Refused**: When the API refuses the deletion (409), the sheet stays open and shows a message above the Delete exercise button. The message has an alert icon, the title "Can't delete this exercise" in red and the reason: "It is used by recorded sets, including sets of sessions in the trash. Delete those sessions first, or keep the exercise." It has no background, so it does not look like a button.
- **Disabled button**: While the message is shown, Delete exercise is disabled, because trying again gives the same result. Closing the sheet clears the message.

### Where each task is done
| Task | Screen | Sheet |
|---|---|---|
| Start today's session | Sessions | New session |
| Go back to today's session | Sessions (Continue today's session) | |
| Record a set | Session | Record set |
| See what was done for this exercise last time | Session | Record set |
| See the whole previous session | Session | Previous session |
| Fix or delete a set | Session | |
| Reorder sets | Session | |
| Write notes for the session | Session | Notes |
| Add an exercise during a workout | Session | Record set → Choose exercise → Exercise form |
| Look back at past sessions | Sessions | |
| See the history of an exercise | Exercise history | |
| Fix the day or category of a session | Session | Edit session |
| Add an exercise | Exercises | Exercise form |
| Rename or recategorize an exercise | Exercise history | Exercise form |
| Change the weight step of an exercise | Exercise history | Exercise form |
| Delete an exercise | Exercise history | Exercise form |
| Move a session to the trash | Session | Edit session |
| Restore or permanently delete a session | Trash | |
| Switch between light and dark | Sessions | Settings |

## Screen Details
### Sessions
- Newest first, in the order of `GET /api/sessions`, under month headings.
- Each row shows the day, the first line of the notes and the category chip. Tapping a row opens Session.
- The button at the bottom reads "Continue today's session" and opens today's session when one exists. Otherwise it reads "Start session" and opens the New session sheet.
- The top bar has Settings (gear icon) on the left and Trash on the right. Both are links, not tabs, because they are rarely used.

### Session
- **Today's sets**: one list in recorded order. Each row shows the number, the exercise, weight × reps and a ⌄ to open it.
- **Notes** and a **Previous Push day ›** link follow the list. The Notes heading has 20 pt above it, more than Today's sets, so it reads as its own section. Tapping the notes opens the Notes sheet: only the notes, with the cursor at the end, and Cancel and Save. The day and the category are changed with Edit. Without notes, the card reads "+ Add notes" in the accent color, so it is not mistaken for written notes. The link opens the Previous session sheet for the previous session with the same category, found from `GET /api/sessions`. The word "Push" follows the category of the session.
- **Record set** at the bottom: one primary button. It opens the Record set sheet. Before any exercise is chosen (a new session), it opens Choose exercise first, then the Record set sheet.
- **Record set sheet**: the title is the number of the next set ("Set 6"), with Cancel.
  - The exercise for the next set, in a gray box with Change ›. Tapping the box opens Choose exercise. Choosing or Cancel there comes back to this sheet.
  - "LAST TIME · NOV 28" and the sets of that exercise in the last session that had it. The set with the same number as the next set is bold.
  - Weight and reps, then Record set. See [Entering weight and reps](#entering-weight-and-reps). Record set records the set and closes the sheet.

### Exercises
- Grouped by category, each under a category chip with the number of exercises. `GET /api/exercises` returns exercises by id, so the frontend groups them.
- One card per category, with a row per exercise, as on Sessions. Rows in a card have a divider between them, and every row is as tall as a row with two lines, so a card with one row looks the same as a card with many. Each row shows the name, "Last: Dec 5 · 62.5 × 8" (`last_day` and `last_set` from `GET /api/exercises`) and a ›. An exercise with no sets shows "Not done yet". Only those exercises can be deleted.
- Tapping a card opens Exercise history. Renaming, recategorizing and deleting are done there, with Edit.
- Add in the top bar opens an empty Exercise form.

### Exercise history
- Data: `GET /api/exercises/:id/sets`. Each set comes with its `day` and `session_id`.
- **Title**: the exercise name and its category chip, with the number of sessions under it.
- **Best card**: the best set ever and its day, as "Today · Dec 5" when it is today (in plain text, since it is a side note). Best means the heaviest weight; on a tie, more reps. Computed on the frontend.
- **Days**: one card per month with a row per session, newest first, as on Sessions. The sets are in recorded order, and the best set of that day is bold in the accent color.
- Tapping a day opens that Session. There is no tab bar, as on Session.

### Trash
- Most recently trashed first, in the order of `GET /api/trash/sessions`. No month headings: there are few items, and the order is by when they were trashed, not by their day.
- Each session is its own card with the day, the category chip, the notes and "Moved to trash Dec 4", with Restore and Delete forever.
- Cards cannot be tapped, because a session in the trash cannot be opened.
- A note under the list says that sessions stay until they are deleted forever.

### Sheets
- **All sheets**: a grabber, Cancel on the left, Save on the right. Swiping the sheet down is the same as Cancel.
- **New session**: the day starts as today. The category starts as the next one after the last session's category (Push → Pull → Legs → Push).
- **Edit session**: Move to trash closes the sheet and returns to Sessions without a confirmation, because the session can be restored.
- **Day**: New session and Edit session show the day written out, such as "Today, Sun, Dec 6", with a calendar icon on the right, where the search field has its icon. Tapping it opens the system date picker. Not a ⌄: that would suggest a list of choices.
- **Destructive buttons in a sheet**: Move to trash and Delete exercise are below a divider, apart from the fields.
- **Choose exercise**: a search field with a search icon at the top, then the exercises done today, then the exercises of the session's category, then the other categories, each under a category chip. Each row shows the last set as "Last: Dec 5 · 62.5 × 8", or "Last: Today · 62.5 × 8" for an exercise done today, as on Exercises. New exercise at the bottom, in the accent color with a + icon, opens Exercise form.
- **Exercise form**: name, category and weight step. Opened from Add, it is empty (weight step 2.5 kg) and has no Delete. Opened from Edit, it has Delete exercise.
- **Previous session**: the day, the category chip, every set in recorded order and the notes. Read only, with Close instead of Cancel and Save.
- **Settings**: Appearance with three options, each an icon and a label: System (phone), Light (sun) and Dark (moon). A choice applies at once, so there is no Cancel or Save, only Done. See [Dark mode](#dark-mode).

## Recording Details
### Entering weight and reps
- Weight and reps are in two rows, one above the other. Each row has its label on the left, then −, the value and + in one bordered box. The ± buttons are 56 × 48 pt, light accent with an accent icon.
- **Holding − or +**: steps once, then repeats every 80 ms after 0.4 s, until released. − stops at the minimum. The buttons cannot be selected or copied, so a long press does not select text or open a menu. The value field takes typed digits only: copy, cut and paste are blocked.
- When a set is opened for editing in the list, the same rows are used with 48 × 48 pt buttons, because the row is narrower.
- Tapping the value opens a keypad: a decimal keypad for weight and a number keypad for reps. The field being typed in has an accent border. It starts empty with the current value shown faintly: typing replaces it, and leaving it empty keeps it. The value is not selected, because on iOS a selection brings up the blue highlight and the Copy menu.
- **Closing the keypad**: tapping outside the field closes it and keeps the typed value. Record set records the set and closes it. No extra Done button is added, since the iOS decimal keypad has none.

### Weight step
- Each exercise has a weight step: 1, 2, 2.5 or 5 kg. Barbells usually move in 2.5 kg, dumbbells in 1 or 2 kg, machines in 5 kg.
- It is set in the Exercise form. New exercises start at 2.5 kg, so most exercises never need it.
- The ± buttons for weight use the step of the exercise in the Record set sheet, or of the set being edited. The step is shown under "Weight (kg)", such as "± 2 kg", so the jump is not a surprise.
- Typing is not limited by the step: any value such as 18.75 can be entered.

### After recording a set
- **Feedback**: the new row is highlighted with the light accent fill for about 1 second, and the Record set button at the bottom shows a check and "Set 6 recorded" for the same time. The button ignores taps meanwhile, so a double tap does not open the sheet again. There is no vibration: iOS Safari does not support it, and the phone is often on a bench.
- **Scroll**: the list scrolls so the new set sits just above the Record set button. If the user has scrolled up to look at an older set, the list does not jump; a small "↓ Set 16" button appears above the button instead.

### Offline and failed sets
- **Offline**: when there is no connection, a banner under the top bar says "Offline. New sets are kept on this phone and sent when you're back online." A set recorded while offline is added to the list at once and marked "Not sent". It is sent when the connection comes back.
- **Failed**: when the API rejects a set or sending fails for another reason, the set is marked "Not saved · Retry" in red. Tapping Retry sends it again.

### Empty states
Each empty state has an icon, a title and one sentence, and a button when there is an obvious next step.

| Where | Title | Text | Button |
|---|---|---|---|
| Sessions | No sessions yet | Start your first session, then record sets as you go. | Start session |
| Exercises | No exercises yet | Add the exercises you do, like Bench press or Squat. You can also add them while recording. | Add exercise |
| Session (new) | | No sets yet. Tap Record set to record your first set. | |
| Choose exercise | No exercises yet | Create the first exercise. It is selected for the next set. | New exercise |
| Exercise history | No sets yet | Sets you record for this exercise appear here. An exercise with no sets can be deleted from Edit. | |
| Trash | Trash is empty | Sessions you move to the trash appear here until you restore them or delete them forever. | |

- **New session**: Record set opens Choose exercise first. In the Record set sheet, weight, reps and Record set are disabled until an exercise is chosen.
- **First run**: Start session → New session → Session → Record set → Choose exercise → New exercise → Exercise form. Saving selects the new exercise, so the first set can be recorded without leaving Session.

### Loading and load errors
- **Loading**: gray placeholder rows in the shape of the real rows, so nothing jumps when the data arrives. They appear only when loading takes longer than about 300 ms, so fast loads do not flash.
  - Placeholder bars have fixed widths: three widths (such as 45%, 35% and 55%) repeat row by row. No random widths, so the screen does not flicker and screenshots stay the same.
  - On Sessions, the bottom button is a gray block until it is known whether today's session exists (Start or Continue).
- **Load failed**: the same layout as the empty states, with a cloud-off icon, "Couldn't load sessions" (or exercises, this session, …), one sentence and Retry as a secondary button. On Sessions, the bottom button is hidden, since Start and Continue cannot be told apart.

## Appearance
### Dark mode
- System (the default) follows the phone setting (`prefers-color-scheme`). Light or Dark chosen in the Settings sheet overrides it.
- The choice is saved on the device only (`localStorage`), not in the API. It is read before the first render, so the screen does not flash in the wrong colors.
- Dark colors are a neutral gray, as in Material Design: background `#121212`, cards `#1E1E1E`. Cards are lighter than the background instead of using shadows, which do not show on a dark background.
- Category chips use a dark fill with light text. Light red buttons become a dark red fill with light red text. The Undo toast is inverted (light on dark).
- The keypad is the system keypad, so it follows the phone setting by itself.

### Colors
All colors are variables in Figma, so the light and dark values stay paired. The Colors page lists them.

| Group | Variables | Notes |
|---|---|---|
| Neutrals | `text/primary`, `text/secondary`, `text/muted`, `surface/bg`, `surface/card`, `border/default`, `icon/subtle` | Muted is only for placeholders and disabled text |
| Category | `category/{push,pull,legs}/{bg,fg}` | Only for category chips |
| Danger | `danger/text`, `danger/bg`, `danger/solid` | See [Buttons](#buttons) |
| Accent | `color/accent`, `color/accent-text`, `color/on-accent`, `color/accent-subtle`, `color/bg-tint` | Blue only. The user cannot choose another accent: the only colors that keep away from the category hues and from red are close to blue |

### Type
Inter, with one text style per role. The same styles are used in light and dark.

| Style | Size and weight | Used for |
|---|---|---|
| Large title | 32 Bold | Screen titles |
| Value | 28 Bold | Weight and reps in the Record set sheet, the best set |
| Button | 18 Semi Bold | Main buttons |
| Headline | 17 Semi Bold | Sheet titles |
| Body | 16 Medium | List rows, inputs, links |
| Secondary | 14 Regular | Sub lines, notes under rows, help text |
| Label | 13 Semi Bold | Chips, small buttons |
| Label caps | 13 Semi Bold, uppercase, letter spacing 4% | Section headings such as "DECEMBER 2026 · 3" |
| Tab | 12 Semi Bold | Tab bar labels |

- Nothing is smaller than 13, except the tab bar labels, which sit under an icon.
- Secondary text uses `text/secondary`. `text/muted` is only for placeholders and disabled text.

## Open Questions
- **Offline queue**: Where are unsent sets kept (IndexedDB is the likely choice), and can a set be fixed or deleted while it is still "Not sent"?
- **Paging**: If lists are ever loaded in pages, the counts must come from the API. See [Counts](#counts).

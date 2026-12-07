# Task fields

You are creating a task or fixing one a validator flagged. These are the
frontmatter keys. **An empty field is an absent key**: leave `owner`, `due`
or `blocked` out rather than writing «not set».

| Key | Allowed values | What reads it |
|---|---|---|
| `type` | `task` | every query; without it the note is not a task |
| `title` | text | the card |
| `status` | exactly one of the board's `tasks_columns` | the column the card is in |
| `project` (or your own grouping key) | text, or a list when a task belongs to several | the boards' `tasks_filter` |
| `owner` | a name, or a list of names | the card, the owner filter, person boards |
| `due` | `YYYY-MM-DD` | the card; overdue is counted only for a date |
| `due_time` | `HH:MM` | shown beside the date |
| `blocked` | text: what the task waits for | the card, the `blocked` flag |
| `disposition` | `active` (default), `paused`, `cancelled`, `completed` | `cancelled` hides the card |
| `done` | `YYYY-MM-DD` the task reached a done status | folding of old done cards, the iteration it counts in for velocity |
| `points` | a number from the board's `points`, by default 0, 1, 2, 3, 5, 8 | the card's bars, the column sum, velocity; see `points.md` |
| `order` | a map from a board's path without `.md` to a number, lower first: `{"boards/Website": 20}`; or one number for every board | the position inside a column on that board, which is the task's priority there; written by drag or `tasks.py move` |
| `status_conflict` | a list of statuses | left by the migration when boards disagreed; remove it once `status` is set |
| `source` | a wiki link | where the task came from, e.g. an import |

**Priority is the position in the column, per board**: the higher the card,
the sooner it is done, and the board's key in `order` decides it. Never write
a `priority` key; the board ignores it, and a note that already has one keeps
it. Never write `order` by hand either: `tasks.py move` places a task the way
a drag does. A task with no place on a board counts as the lowest there and
`lint` lists it. `list` prints the level on each board: high, medium or low
by thirds of the placed cards of the column.

Any other key is kept as is and shown nowhere.

---
name: tasks-board
description: "Tasks, board, kanban, status, PM: one note per task, boards as views."
version: 0.4.1
---

# Tasks and boards

Use this skill when someone asks about tasks, a board, a kanban, a status,
who does what, what is late, or wants a board for a project or a person.

A task is a note. A board shows task notes that a note query picks. One task
can be on many boards; its status lives in the task note only.

**A status, a list or a report is read in the same turn, with
`python3 scripts/tasks.py list`.** People move cards on the website, and the
local copy of the knowledge base learns of it only at the next pull, which
`list` makes first. Never answer from what was read earlier in the
conversation, from `read_file` or a search of `tasks/`, or from your own
script over the files: each of those can be minutes or hours old.

| Question | File |
|---|---|
| What is a task, what is a board, where does the status live? | `references/data-model.md` |
| Which fields does a task have, and what values may they take? | `references/fields.md` |
| How urgent is a task; how do I raise or lower its priority? | `references/fields.md`: priority is the position in the column on each board (`order`), set with `tasks.py move`, never a `priority` key |
| How do I make a board, a person's board, the page of all boards? | `references/boards.md` |
| Where do the numbers above the columns come from; how do I add one? | `references/metrics.md` |
| How big is a task, what is the velocity, how do I estimate a task? | `references/points.md` |
| How do I tag a task, add a tag, say what a tag means? | `references/tags.md` |
| A note shows a validator warning. What does it mean? | `references/validators.md` |
| What does a click, a drag or «Move» on a phone write into the note? | `references/editing.md` |
| The team has old kanban-plugin boards with card lines. How do they move over? | `references/migration.md` |
| A card is missing, a count is wrong, an owner shows as a colour | `references/troubleshooting.md` |
| Create a task, set a status, list the tasks, write the nightly list from a script | `references/script.md` |

The package also carries the app: `layouts/` goes into `_layouts/`, and
`projects/` (the queries, the validators and their patch) into the knowledge
base. Install them only after the owner says «да».

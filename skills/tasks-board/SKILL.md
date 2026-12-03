---
name: tasks-board
description: "Обнови доску, задачи, board, kanban, status, PM: one note per task, boards as views. «Обнови доску» means a newer release of this skill, see below."
version: 0.3.1
---

# Tasks and boards

Use this skill when someone asks about tasks, a board, a kanban, a status,
who does what, what is late, or wants a board for a project or a person.

**«Обнови мне доску», «обнови доску», «update the board» mean: install a newer
release of this skill, not «show the board».** Look up the newest `tasks-board`
release the way the `skill-install` skill says and compare its version with
`version:` above. Newer: tell the person what changes, and install it with
`skill-install`'s `pull.py` only after their «да». The same: say the board is
up to date. To show the board's contents, they ask «покажи доску».

A task is a note. A board shows task notes that a note query picks. One task
can be on many boards; its status lives in the task note only.

| Question | File |
|---|---|
| What is a task, what is a board, where does the status live? | `references/data-model.md` |
| Which fields does a task have, and what values may they take? | `references/fields.md` |
| How do I make a board, a person's board, the page of all boards? | `references/boards.md` |
| Where do the numbers above the columns come from; how do I add one? | `references/metrics.md` |
| How big is a task, what is the velocity, how do I estimate a task? | `references/points.md` |
| A note shows a validator warning. What does it mean? | `references/validators.md` |
| What does a click, a drag or «Move» on a phone write into the note? | `references/editing.md` |
| The team has old kanban-plugin boards with card lines. How do they move over? | `references/migration.md` |
| A card is missing, a count is wrong, an owner shows as a colour | `references/troubleshooting.md` |
| Create a task, set a status, write the nightly list from a script | `references/script.md` |

The package also carries the app: `layouts/` goes into `_layouts/`, and
`projects/` (the queries, the validators and their patch) into the knowledge
base. Install them only after the owner says «да».

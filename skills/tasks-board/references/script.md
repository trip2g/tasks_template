# The agent's script

You are asked to create a task, move one, make a board, or write the nightly «needs a decision» list. Do it with `scripts/tasks.py`, not by rewriting notes.

The script works on the local copy of the knowledge base,
`$TRIP2G_VAULT_DIR` (default `/opt/data/secondbrain`). Every command first
pulls with `/opt/hermes/docker/secondbrain-sync.sh`, then edits, then pushes,
so a card moved on the website a minute ago is not overwritten.

```bash
S=${HERMES_HOME:-/opt/data}/skills/tasks-board/scripts/tasks.py

python3 $S new --title "Fix the contact form" --project Website --source "[[chats/2026-11-23]]"
python3 $S new --title "Write the December issue" --project Newsletter --owner Sam --due 2026-12-01
python3 $S new --title "Fix the contact form" --project Website --points 2
python3 $S points "tasks/Website/Fix the contact form.md" 3
python3 $S points "tasks/Website/Fix the contact form.md" none
python3 $S status "tasks/Website/Fix the contact form.md" "In progress"
python3 $S status "tasks/Website/Fix the contact form.md" Done --evidence 'Maya: "fixed and deployed"'
python3 $S move "tasks/Website/Fix the contact form.md" --board boards/Website --top
python3 $S move "tasks/Website/Fix the contact form.md" --board boards/Website --before "tasks/Website/Draft the pricing page.md"
python3 $S board --project Website --columns "Inbox,Planned,In progress,Blocked,Done"
python3 $S list
python3 $S list --project Website --json
python3 $S lint --heading "Нужно решение"
python3 $S clean --placeholder "не назначен" --placeholder "не задано" --dry-run
```

`clean` removes the keys `owner`, `due`, `blocked` and `project`
of task notes whose value is one of the placeholders. Run it with `--dry-run`
first and show the counts to the owner before running it for real.

Any other field (owner, due, blocked, disposition) is one frontmatter key:
set it with the `upsert_frontmatter_field` tool of the knowledge base, which
leaves the body as it was. Never rewrite a task note whole to change one
field.


## What the tasks are now

`list` pulls, then prints every task that is not cancelled: title, project,
status, owner, due, done, the blocker and its priority on each board
(«Website: high (2 of 12)», or «Website: low (not placed)»); `--project` narrows it to one
project and `--json` gives the same as a list of objects. Read it before any
answer about a status and before any report, in the same turn: a card moved
on the website reaches the local copy only through this pull.

## The nightly summary

`lint` prints a Markdown section of open tasks that need someone's decision:
no owner, no due date, a due that is not a date, overdue, blocked, a status
that is not a column of its board, a task no board shows, or a task with no
priority on a board (no place in its column there). Paste it as is
under the summary's «Нужно решение» heading; `--json` gives the same list as
data. An empty section says `Nothing.`


## Priority

A task's priority on a board is its place in its column there. `move` sets
it the way a drag on that board does: `--top`, `--bottom` (last of the placed
cards) or `--before` another placed task of the same column; it renumbers the
placed cards of that column on that board and leaves every other board as it
was. Move a task only when a person said where it goes; a task nobody placed
stays at the top with «!» and in `lint`.

## Stop conditions

- **Never invent an owner or a due date.** Write the owner only when a person
  named them, the due date only when someone named a date. Otherwise leave
  the key out: `lint` will put the task in front of a person, which is the
  point.
- **Never write points on your own guess.** Propose an estimate and say
  why, then write it with `--points` or `points` only after the person
  agrees or names another value. Unsure, or nobody answered: leave it out;
  the card shows «?». `tasks.py` refuses a value that is not one of the
  board's `points`. See `points.md`.
- **Close a task only on the owner's word or a link to the result.** The
  script refuses the done column without `--evidence`, and writes the
  evidence and the date into the note.
- **Status is a fact, not a forecast.** Move a task to the in-progress
  column when work has started, not when it is planned; to the blocked
  column with a `blocked` reason that names what it waits for.
- **Use the board's column names exactly.** A status the board does not have
  takes the card off its columns; `lint` reports it.
- **One task, one note.** Before `new`, search the base for the same task;
  update the existing note instead of creating a second one.

# Changelog

## 0.2.0

- Tasks live apart from boards. A board is a note with no cards; a note query
  picks the task notes it shows, so one task can appear on several boards and
  a move on any of them changes one line in the task note.
- The board query flags every card `active`, `overdue` or `blocked`. `done`
  may list several statuses, and a list field matches by any of its values.
- Header metrics count the cards on screen: with an owner picked or a search
  typed, the numbers follow. A board names its metrics in `metrics`.
- A name on a card filters the board in place and in `?owner=`; the boards
  index lists the people, each linked to a board filtered to them.
- Validators for task notes and boards, attached by one frontmatter patch.
- The agent skill is a package: `scripts/pack-skill.sh` assembles it with the
  layouts and the queries it brings.
- `scripts/migrate-kanban-board` turns obsidian-kanban boards into task notes
  and query boards; a status two boards disagree on is a warning.
- End-to-end tests (`npm run e2e`) run Playwright against a throwaway trip2g
  loaded with a demo vault: drag between columns, the status switch beside a
  card, the owner filter, search and the header metrics.
- `npm run demo` starts that same demo on `127.0.0.1` behind basic auth.

Release assets: `tasks.html`, `boards.html`, `tasks.js`, `tasks_board.md`,
`boards_index.md`.

## 0.1.0

First release: board and boards layouts, two note queries, the `tasks.js`
bundle.

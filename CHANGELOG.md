# Changelog

## Unreleased

- `patches/tasks_share.md` shares every task's frontmatter
  (`share_frontmatter: ['*']`) with readers of the task who ask for it,
  so a federated reader sees the task's fields. Replace `*` with a key
  list to share less. Needs trip2g with `share_frontmatter`.
- Priority is the card's position in its column (`order`, lower first,
  written by drag), not a field. The board no longer shows a priority pill
  or a red edge, and the edit window has no Priority field, so Save neither
  writes nor removes `priority`. A note that has the key keeps it; the board
  query no longer returns it.
- `tasks.py clean` no longer looks at `priority` by default; pass
  `--keys` to include it.
- `order` is kept per board: `{"boards/Website": 20, "boards/All tasks": 70}`,
  keyed by the board note's path without `.md`. A drag writes only the key
  of the board it happened on, so a task on two boards is no longer
  reshuffled on the other one. A plain number still places the card on every
  board with no key of its own; when a drag rewrites it, the number stays as
  the key of the other boards that showed the card by it.
- A card's left edge holds the checkbox, the card's number in its column
  and, when it has no place on this board, «!» («Drag to set the
  priority»). Such cards stand at the top, newest first, and count as the
  lowest priority. Done columns show no numbers.
- The task window lists the task's level on every board, by thirds:
  «Website: high (2 of 12)». `boards_index` returns it as each board's
  `places`.
- `tasks.py move <task> --board <board> --top | --bottom | --before <task>`
  sets a task's place on one board; `list` prints the level on each board;
  `lint` lists tasks with no place on a board. `set_field` replaces a nested
  value whole instead of leaving its indented lines behind.
- The task validator accepts `order` as a number or a map of numbers.

## 0.4.1

- The edit window's Cancel and Save lie over the form. Before, a focused
  or hovered Description field under them took the click, so Save did
  nothing until the form was scrolled to its end.
- A tag or a person typed into «New tag» or «Another person» is saved by
  Save; before, only Enter added it and Save dropped the typed text
  without a word. Several names go in at once, separated by commas.
- A message of the edit window (an empty title, a tag name that cannot be
  a note, a refused save) is shown beside Cancel and Save; it sat at the
  end of the form, out of view on a long one.
- Escape closes the task window opened by a click on a card; the focus
  stayed on the card behind it, so the key went nowhere.

## 0.4.0

- `tasks.py list` pulls and prints the tasks as they are now; the skill reads
  every status and report through it in the same turn, so a card moved on the
  website a minute ago is in the agent's answer.
- The done column keeps at most `tasks_done_limit` cards in view, the
  newest by `done` (5 unless the board says otherwise); the rest fold under
  «Done earlier» with the old ones. A busy week no longer stretches the
  column down the page.
- Velocity is shown to two decimals (`1.67`), not rounded down to `1`.
- A text field of the edit window selects its text when the keyboard
  focuses it, so typing replaces the value; before, Tab put the caret at
  the start and a typed date was glued to the old one
  (`2027-03-052027-03-01`), which silently stopped the card being overdue.
- The header metric for cards with a reason in `blocked` reads «Has a
  blocker»; it read «Blocked» and disagreed with the Blocked column, which
  counts the status.
- The page of all boards no longer counts cancelled tasks in its columns,
  so its numbers match the board, which hides them.
- Editing from the task window hides that window until the edit window
  closes, instead of stacking the two; the edit window's heading follows
  the title as it is typed.
- The edit window's Cancel and Save stay in view at the bottom of a long
  form.
- A tag or owner filter is a step in the browser history: Back returns to
  the previous filter instead of leaving the board.
- Tags, as in Kaiten. A tag is a note with `type: task-tag` (by convention
  in `task_tags/`), an optional `color` and a text saying what it means. A
  task links them in `task_tags: ["[[Design]]"]`. Cards show them as chips;
  a click on a chip or the tag list in the header filters the board, puts
  `?tag=` in the address and shows the tag's text above the columns, with a
  pencil that edits it in place. The
  edit window has a checkbox per tag and «New tag», which creates the note.
  The agent skill tags tasks and creates tag notes with a description
  (`tasks.py tag`, `tasks.py tags`); the task validator warns about a
  `task_tags` entry that is not a link.
- A board can switch points off: `points: false` or `points: null` hides the
  bars on its cards, the sums in its column heads and the velocity in its
  header. The board validator accepts both, and the agent skill refuses
  points for a task whose every board has them off.

## 0.3.0

- Points, as in Pivotal Tracker. A task carries `points`; a board lists the
  values a card may take in `points`, `[0, 1, 2, 3, 5, 8]` by default. A
  card shows its estimate as bars, «?» without one, and the number on an
  amber ground for a value off the list; a click on the bars picks another
  value and writes it into the task note. A column head shows its sum.
- Velocity beside the owner list: the average points finished in the last
  three complete iterations of a week from Monday (`velocity_iterations`,
  `iteration_days`), by the `done` date the board already writes. A click
  shows the last eight iterations, the average and how many finished tasks
  had no points.
- The board validator checks `points`, `iteration_days` and
  `velocity_iterations`; the task validator warns about `points` that is not
  a number.
- The agent skill: `tasks.py new --points` and `tasks.py points`, which
  refuse a value off the board's list; the agent proposes points and asks,
  and never writes them on its own guess.

## 0.2.0

- The corner menu of the page closes on a click inside the board and on
  Escape; before, it stayed open until the page was reloaded.
- A done checkbox on every card: it moves the card to the last column and
  stamps `done`; unchecking moves it back to the first open column and removes
  the stamp.
- An edit button on every card (and beside the open task) opens a modal for
  the title, status, owners, due, priority, blocked and the description. It
  writes the note's frontmatter and body.
- A card can be created in a column; the note gets the board's `tasks_filter`
  fields, its `type: task`, the column as `status`, and lands beside the other
  cards of the board.
- Cards in a column can be put in order by dropping one on another; the order
  is the `order` frontmatter field, and a card without one goes after those with.
- The query card carries `priority` and `order`. A board with its own query
  works without them.
- A palette in light and dark: an accent dot per column, a green done column,
  a red edge and a coloured pill by priority, a colour dot per owner, card
  shadows.
- The board follows the system theme until the menu switches it; before, it
  was dark wherever the system was light.
- A click on a card opens the task in a window over the board instead of a
  page beside it: the status as a list, the pencil, Open, and the note's text
  without the site's header, footer or sidebars. The window and the edit
  window put `?task=` and `?edit=` in the address: Back closes them, and a
  link opens them.
- The status is picked from a list, in the task window and in the edit
  window; before, it was a row of tabs that did not fit longer column names.
- A column is at least 16rem wide (85% of the screen on a phone); before, it
  shrank to 14rem and a card's title and pills wrapped word by word.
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

# Points and velocity

The person asks how big a task is, what the team's velocity is, or you are
creating a task. Tasks are estimated in points, the way Pivotal Tracker did
it: the size of the work compared with other tasks, not hours.

- **The values** are the board's `points`: `[0, 1, 2, 3, 5, 8]` unless the
  board lists its own, e.g. `points: [1, 2, 4, 8]`. A task holds one of them
  as `points: 3`. An absent key means not estimated, shown as «?».
- **On the board** a card shows its points as bars, a column head their sum.
  A click on the bars picks another value and writes it into the task note.
- **Velocity** is the average of the points finished in each of the last
  three complete iterations (`velocity_iterations`); an iteration is a week
  from Monday (`iteration_days`). A task counts in the iteration of its
  `done` date. Unestimated finished tasks count as zero; the board says how
  many there were.

A board with `points: false` (or `points: null`) does not estimate: its
cards show no bars, its columns no sums, its header no velocity. When every
board a task stands on says so, propose no points and write none;
`tasks.py` refuses them there.

## Estimating a task

1. When you create a task, propose points with a reason in one line, in the
   person's language: «I'd put it at 3: two pages and a form. OK?»
2. Write them only after the person agrees or names another value:
   `tasks.py new … --points 3`, or later `tasks.py points <path> 3`.
3. Unsure, or no answer: create the task without points. Never write a value
   you guessed; a «?» on the card asks the question for you.
4. A changed estimate is the person's call too: `tasks.py points <path> 5`,
   or `none` to remove it.

## Closing a task

`tasks.py status <path> <done column> --evidence …` writes `done: <today>`
with the status; that date is what velocity reads. If you close a task by
editing its note some other way, set `done` too, or it is not counted.

---
type: note-query
free: true
---

Every board (`layout: tasks`, or any note with `tasks_columns`, whatever its layout) with its counts and the people who own its tasks, boards that need a decision first. A board with its own `tasks_query` is listed without counts: its cards are whatever that query returns.

Each board's `places` gives every task in its open columns its priority on that board: `place` among the cards that have one (`order` keyed by the board's path without `.md`, or a plain number for every board), `of` how many have one, and `level` by thirds, high, medium or low. A task with no place there is `unplaced` and counts as low. Columns in the board's `done` are left out.

Today is the site's date, `now.date`; a page may pass `today` (`YYYY-MM-DD`) for a trip2g that has no `now` yet.

```jsonnet
local today = if std.objectHas(params, 'today') then params.today else std.parseJson(std.extVar('now')).date;
local defaultQuery = '[[tasks_board]]';
local defaultColumns = ['Inbox', 'Planned', 'In progress', 'Blocked', 'Done'];

local text(v) = if v == null then '' else if std.isString(v) then v else std.toString(v);
local field(n, k) = text(std.get(n.meta, k, null));
local isDate(s) = std.length(s) == 10 && std.substr(s, 4, 1) == '-' && std.substr(s, 7, 1) == '-';

local tasks = [n for n in notes if field(n, 'type') == 'task'];

local values(v) = if std.isArray(v) then [text(x) for x in v] else [text(v)];
local matches(filter, n) = std.all([
  local want = values(filter[k]);
  local have = values(std.get(n.meta, k, null));
  std.length([h for h in have if std.member(want, h)]) > 0
  for k in std.objectFields(filter)
]);

local keyOf(path) = if std.endsWith(path, '.md') then std.substr(path, 0, std.length(path) - 3) else path;
local orderOn(n, key) =
  local order = std.get(n.meta, 'order', null);
  local place = if std.isObject(order) then std.get(order, key, null) else order;
  if std.isNumber(place) then place else null;
local levelOf(place, of) = if place - 1 < of / 3 then 'high' else if place - 1 >= 2 * of / 3 then 'low' else 'medium';

local summary(b) =
  local given = std.get(b.meta, 'tasks_columns', []);
  local columns = if std.isArray(given) && std.length(given) > 0 then given else defaultColumns;
  local doneColumn = columns[std.length(columns) - 1];
  local givenDone = std.get(b.meta, 'done', []);
  local finished = if std.isArray(givenDone) && std.length(givenDone) > 0 then givenDone else [doneColumn];
  local key = keyOf(b.path);
  local filter = std.get(b.meta, 'tasks_filter', {});
  local mine = [n for n in tasks if matches(if std.isObject(filter) then filter else {}, n)];
  local open = [
    n for n in mine
    if field(n, 'status') != doneColumn
    && !std.member(['completed', 'cancelled'], field(n, 'disposition'))
  ];
  local overdue(n) = isDate(field(n, 'due')) && today != '' && field(n, 'due') < today;
  local decision(n) = field(n, 'blocked') != '' || overdue(n) || field(n, 'owner') == '';
  local shown = [n for n in mine if field(n, 'disposition') != 'cancelled'];
  local rank(n) = [orderOn(n, key), if overdue(n) then 0 else 1, if isDate(field(n, 'due')) then field(n, 'due') else '9999', n.title];
  local placesIn(status) =
    local here = [n for n in shown if field(n, 'status') == status];
    local placed = std.sort([n for n in here if orderOn(n, key) != null], rank);
    local of = std.length(placed);
    [
      { path: placed[i].path, board: key, status: status, place: i + 1, of: of, level: levelOf(i + 1, of), unplaced: false }
      for i in std.range(0, of - 1)
    ] + [
      { path: n.path, board: key, status: status, place: 0, of: of, level: 'low', unplaced: true }
      for n in here
      if orderOn(n, key) == null
    ];
  {
    path: b.path,
    title: b.title,
    permalink: b.permalink,
    custom: false,
    columns: [{ status: s, count: std.length([n for n in shown if field(n, 'status') == s]) } for s in columns],
    outside: std.length([n for n in shown if !std.member(columns, field(n, 'status'))]),
    total: std.length(mine),
    overdue: std.length([n for n in open if overdue(n)]),
    no_owner: std.length([n for n in open if field(n, 'owner') == '']),
    no_due: std.length([n for n in open if !isDate(field(n, 'due'))]),
    blocked: std.length([n for n in open if field(n, 'blocked') != '']),
    needs_decision: std.length([n for n in open if decision(n)]),
    owners: std.set(std.flattenArrays([[o for o in values(std.get(n.meta, 'owner', null)) if o != ''] for n in mine])),
    places: {
      [p.path]: { board: p.board, status: p.status, place: p.place, of: p.of, level: p.level, unplaced: p.unplaced }
      for p in std.flattenArrays([placesIn(s) for s in columns if !std.member(finished, s)])
    },
  };

local custom(b) = {
  path: b.path,
  title: b.title,
  permalink: b.permalink,
  custom: true,
  needs_decision: -1,
};

local boards = [n for n in notes if field(n, 'layout') == 'tasks' || std.isArray(std.get(n.meta, 'tasks_columns', null))];
local rows = [
  if std.member(['', defaultQuery], field(b, 'tasks_query')) then summary(b) else custom(b)
  for b in boards
];

std.sort(rows, function(r) [-r.needs_decision, r.title])
```

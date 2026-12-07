Checks a board note: a note with `tasks_columns`. The patch `patches/tasks_validate.md` attaches it.

`flags` lists the flags the board query computes. Keep it in step with `flags(n)` in `queries/tasks_board.md`.

```jsonnet
local flags = ['active', 'overdue', 'blocked'];

local columns = std.get(meta, 'tasks_columns', []);
local done = std.get(meta, 'done', null);
local metrics = std.get(meta, 'metrics', null);
local points = std.get(meta, 'points', null);
local isText(v) = std.isString(v) && v != '';
local isCount(v) = std.isNumber(v) && v >= 1 && std.floor(v) == v;

(
  if !std.isArray(columns) || std.length(columns) == 0 || !std.all([isText(c) for c in columns])
  then [{level: 'error', msg: 'tasks_columns must be a list of column names'}]
  else []
) + (
  if done == null then []
  else if !std.isArray(done) then [{level: 'error', msg: 'done must be a list of statuses, e.g. done: [Done]'}]
  else [
    {level: 'error', msg: 'done "' + d + '" is not one of tasks_columns'}
    for d in done
    if std.isArray(columns) && !std.member(columns, d)
  ]
) + (
  if std.objectHas(meta, 'tasks_filter') && !std.isObject(meta.tasks_filter)
  then [{level: 'error', msg: 'tasks_filter must be a map: field → value or list of values'}]
  else []
) + (
  if points == null || points == false then []
  else if !std.isArray(points) || std.length(points) == 0 || !std.all([std.isNumber(p) && p >= 0 for p in points])
  then [{level: 'error', msg: 'points must be a list of non-negative numbers, e.g. points: [0, 1, 2, 3, 5, 8]'}]
  else if !std.all([points[i - 1] < points[i] for i in std.range(1, std.length(points) - 1)])
  then [{level: 'error', msg: 'points must be sorted and unique: ' + std.toString(points)}]
  else []
) + std.flattenArrays([
  if std.objectHas(meta, k) && !isCount(meta[k]) then [{level: 'error', msg: k + ' must be a whole number of 1 or more'}] else []
  for k in ['iteration_days', 'velocity_iterations', 'tasks_done_limit']
]) + (
  if metrics == null then []
  else if !std.isArray(metrics) then [{level: 'error', msg: 'metrics must be a list of {label, flag}'}]
  else std.flattenArrays([
    (if !std.isObject(m) || !isText(std.get(m, 'label', null)) then [{level: 'error', msg: 'metrics[' + i + '] needs a label'}] else [])
    + (if !std.isObject(m) || !isText(std.get(m, 'flag', null)) then [{level: 'error', msg: 'metrics[' + i + '] needs a flag'}]
       else if !std.member(flags, m.flag) then [{level: 'error', msg: 'metrics[' + i + '] flag "' + m.flag + '" is not computed by the board query: ' + std.join(', ', flags)}]
       else [])
    for i in std.range(0, std.length(metrics) - 1)
    for m in [metrics[i]]
  ])
)
```

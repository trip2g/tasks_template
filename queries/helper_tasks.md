---
type: note-query
free: true
---

```jsonnet
local field(n, k) = std.get(n.meta, k, '');
local row(n) = {
  path: n.path,
  permalink: n.permalink,
  title: field(n, 'title'),
  kind: field(n, 'kind'),
  agent_id: field(n, 'agent_id'),
  client_name: field(n, 'client_name'),
  category: field(n, 'category'),
  status: field(n, 'status'),
  solved_at: field(n, 'solved_at'),
  date: field(n, 'date'),
  severity: field(n, 'severity'),
  buddy_feedback: field(n, 'buddy_feedback'),
  client_feedback: field(n, 'client_feedback'),
  tech_comment: field(n, 'tech_comment'),
};
{
  tasks: [row(n) for n in notes if field(n, 'kind') == 'helper_task' && std.startsWith(n.path, 'helper_tasks/')],
  incidents: [row(n) for n in notes if field(n, 'kind') == 'incident' && std.startsWith(n.path, 'incidents/')],
}
```

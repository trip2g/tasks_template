---
type: frontmatter-patch
include: ["**/*.md"]
---

Every task note shares its frontmatter with whoever can read the note, so a reader that asks for it (`note_html` or `federated_note_html` with `frontmatter: true`) sees the task's fields, not only its text. `*` shares every key, including keys added later; to share less, replace it with a list such as `['status', 'owner', 'due']`.

```jsonnet
if std.get(meta, 'type', '') == 'task' then { share_frontmatter: ['*'] }
else {}
```

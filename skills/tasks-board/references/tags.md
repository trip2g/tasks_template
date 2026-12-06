# Tags

The person wants to mark tasks across projects: «дизайн», «баг», «контент».
A tag is a note, not a `#hashtag`: `task_tags/Design.md` with `type: task-tag`,
an optional `color` (red, orange, yellow, green, teal, blue, cyan, purple,
pink, gray) and a text that says what the tag means and when to use it.

- **A task** links its tags: `task_tags: ["[[Design]]", "[[Bug]]"]`. Not
  `tags:` — that key is Obsidian's own hashtags.
- **On the board** each tag is a coloured chip on the card. A click on it,
  or the tag list in the header, shows only the cards with that tag and
  puts `?tag=Design` in the address; the tag note's text shows above the
  columns.
- **In the edit window** the tags are checkboxes, and «New tag» creates the
  tag note beside the others.

## Tagging a task

1. Use a tag that exists: `tasks.py tags` lists them with what each means.
2. `tasks.py tag <path> Design` adds it; `--remove` takes it off.
3. A tag that does not exist yet is created by the same command. Ask the
   person what it means first and pass it: `--describe "…"`. A tag without
   a meaning is how a list of tags turns into noise.

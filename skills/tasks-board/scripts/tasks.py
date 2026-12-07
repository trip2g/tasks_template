#!/usr/bin/env python3
import argparse
import datetime
import json
import os
import pathlib
import re
import subprocess
import sys

import yaml

DEFAULT_COLUMNS = ['Inbox', 'Planned', 'In progress', 'Blocked', 'Done']
DEFAULT_QUERY = '[[tasks_board]]'
DEFAULT_POINTS = [0, 1, 2, 3, 5, 8]
SYNC = '/opt/hermes/docker/secondbrain-sync.sh'
DATE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
OPENING = re.compile(r'^---\r?\n')
CLOSING = re.compile(r'^(---|\.\.\.)[ \t]*(\r?\n|$)', re.M)


def block_end(content):
    start = OPENING.match(content)
    if not start:
        return -1
    found = CLOSING.search(content, start.end())
    if not found:
        return -1
    return found.end()


def line_pattern(key):
    return re.compile(r'^' + re.escape(key) + r':([ \t]*)(.*?)(\r?)$', re.M)


def plain_safe(value):
    if DATE.match(value):
        return True
    if value == '' or value.strip() != value:
        return False
    if re.match(r'^[-?:,\[\]{}#&*!|>\'"%@`]', value):
        return False
    if re.search(r': |\s#', value):
        return False
    if re.match(r'^(true|false|yes|no|on|off|null|~|[-+.\d][\d._:eE+-]*)$', value, re.I):
        return False
    return True


def encode(value, previous):
    if previous and previous.startswith('"'):
        return json.dumps(value, ensure_ascii=False)
    if previous and previous.startswith("'"):
        return "'" + value.replace("'", "''") + "'"
    return value if plain_safe(value) else json.dumps(value, ensure_ascii=False)


def set_field(content, key, value, number=False):
    end = block_end(content)
    if end < 0:
        raise SystemExit('the note has no frontmatter')
    block = content[:end]
    found = line_pattern(key).search(block)
    if found:
        line = key + ':' + (found.group(1) or ' ') + (value if number else encode(value, found.group(2).strip() or None)) + found.group(3)
        return block[:found.start()] + line + block[found.end():] + content[end:]
    newline = '\r\n' if '\r\n' in block else '\n'
    closing = re.search(r'(---|\.\.\.)[ \t]*(\r?\n)?$', block)
    return block[:closing.start()] + key + ': ' + (value if number else encode(value, None)) + newline + block[closing.start():] + content[end:]


def unset_field(content, key):
    end = block_end(content)
    if end < 0:
        raise SystemExit('the note has no frontmatter')
    found = re.compile(r'^' + re.escape(key) + r':.*(\r?\n|$)', re.M).search(content[:end])
    if not found:
        return content
    return content[:found.start()] + content[found.end():]


def meta_of(content):
    end = block_end(content)
    if end < 0:
        return {}
    start = OPENING.match(content).end()
    closing = CLOSING.search(content, start)
    data = yaml.safe_load(content[start:closing.start()]) or {}
    return data if isinstance(data, dict) else {}


def text(value):
    if value is None:
        return ''
    if isinstance(value, (datetime.date, datetime.datetime)):
        return value.isoformat()[:10]
    return str(value)


def vault_notes(vault):
    for path in sorted(vault.rglob('*.md')):
        rel = path.relative_to(vault).as_posix()
        if rel.startswith('_') or '/.' in '/' + rel:
            continue
        content = path.read_text()
        yield rel, content, meta_of(content)


def matches(meta, flt):
    for key, want in flt.items():
        have = text(meta.get(key))
        if isinstance(want, list):
            if have not in [text(w) for w in want]:
                return False
        elif have != text(want):
            return False
    return True


def columns_of(meta):
    given = meta.get('tasks_columns')
    return [text(c) for c in given] if isinstance(given, list) and given else DEFAULT_COLUMNS


def boards_of(vault, meta):
    return [m for _, _, m in vault_notes(vault) if text(m.get('layout')) == 'tasks' and isinstance(m.get('tasks_filter', {}), dict) and matches(meta, m.get('tasks_filter', {}))]


def points_allowed(boards):
    lists = [b['points'] for b in boards if isinstance(b.get('points'), list) and b['points']]
    return sorted({p for given in lists for p in given}) if lists else DEFAULT_POINTS


def points_off(boards):
    return bool(boards) and all('points' in b and b['points'] in (None, False) for b in boards)


def points_for(value, boards):
    if points_off(boards):
        raise SystemExit('estimates are off on the boards of this task (points: false), so it takes no points')
    return points_text(value, points_allowed(boards))


def points_text(value, allowed):
    try:
        number = float(value)
    except ValueError:
        number = None
    if number is None or number not in allowed:
        raise SystemExit('points take one of the board\'s values: ' + ', '.join(format(p, 'g') for p in allowed))
    return format(number, 'g')


def sync(args):
    if args.no_sync:
        return
    if not os.path.exists(SYNC):
        raise SystemExit(f'no sync script at {SYNC}; pass --no-sync to edit the local copy only')
    subprocess.run([SYNC], check=True, env={**os.environ, 'TRIP2G_VAULT_DIR': str(args.vault)})


def safe_name(name):
    cleaned = re.sub(r'[\\/:*?"<>|#^\[\]]', ' ', name)
    return re.sub(r'\s+', ' ', cleaned).strip()


def today(args):
    return args.today or datetime.date.today().isoformat()


def cmd_new(args):
    sync(args)
    folder = args.vault / 'tasks' / safe_name(args.project)
    note = folder / (safe_name(args.title) + '.md')
    if note.exists():
        raise SystemExit(f'{note.relative_to(args.vault)} already exists')
    if args.due and not DATE.match(args.due):
        raise SystemExit('--due takes YYYY-MM-DD; leave it out when nobody named a date')
    points = points_for(args.points, boards_of(args.vault, {'type': 'task', 'project': args.project})) if args.points else None
    lines = [
        '---',
        'title: ' + json.dumps(args.title, ensure_ascii=False),
        'type: task',
        'project: ' + json.dumps(args.project, ensure_ascii=False),
        'status: ' + json.dumps(args.status, ensure_ascii=False),
    ]
    if args.owner:
        lines.append('owner: ' + json.dumps(args.owner, ensure_ascii=False))
    if args.due:
        lines.append('due: ' + args.due)
    if points is not None:
        lines.append('points: ' + points)
    lines += ['disposition: active', '---', '# ' + args.title, '']
    if args.source:
        lines += ['Source: ' + args.source, '']
    folder.mkdir(parents=True, exist_ok=True)
    note.write_text('\n'.join(lines))
    sync(args)
    print(note.relative_to(args.vault).as_posix())


def cmd_status(args):
    sync(args)
    note = args.vault / args.path
    content = note.read_text()
    meta = meta_of(content)
    boards = boards_of(args.vault, meta)
    done = {columns_of(b)[-1] for b in boards} or {DEFAULT_COLUMNS[-1]}
    if args.status in done and not args.evidence:
        raise SystemExit('closing a task needs --evidence: the owner\'s words or a link to the result')
    content = set_field(content, 'status', args.status)
    if args.status in done:
        content = set_field(content, 'done', today(args))
        content = content.rstrip('\n') + f'\n\n- {today(args)}: {args.status}. {args.evidence}\n'
    elif text(meta.get('status')) in done:
        content = unset_field(content, 'done')
    note.write_text(content)
    sync(args)
    print(f'{args.path}: {text(meta.get("status"))} -> {args.status}')


def cmd_points(args):
    sync(args)
    note = args.vault / args.path
    content = note.read_text()
    meta = meta_of(content)
    if args.points == 'none':
        content = unset_field(content, 'points')
    else:
        content = set_field(content, 'points', points_for(args.points, boards_of(args.vault, meta)), number=True)
    note.write_text(content)
    sync(args)
    print(f'{args.path}: points {text(meta.get("points")) or "?"} -> {"?" if args.points == "none" else args.points}')


def link_name(value):
    raw = text(value).strip()
    if raw.startswith('[[') and raw.endswith(']]'):
        raw = raw[2:-2]
    target = raw.split('|')[0].split('#')[0]
    name = target.rsplit('/', 1)[-1]
    return name[:-3] if name.endswith('.md') else name


def tags_of(meta):
    given = meta.get('task_tags')
    values = given if isinstance(given, list) else [given] if given else []
    return [name for name in (link_name(v) for v in values) if name]


def tag_notes(vault):
    return {rel.rsplit('/', 1)[-1][:-3]: rel for rel, _, meta in vault_notes(vault) if text(meta.get('type')) == 'task-tag'}


def tag_name_ok(name):
    return bool(name.strip()) and not re.search(r'[/\\\[\]|#^]', name)


def cmd_tag(args):
    sync(args)
    note = args.vault / args.path
    content = note.read_text()
    names = tags_of(meta_of(content))
    known = tag_notes(args.vault)
    created = []
    for name in args.tags:
        name = name.strip()
        if args.remove:
            names = [n for n in names if n != name]
            continue
        if not tag_name_ok(name):
            raise SystemExit(f'a tag name cannot hold / \\ [ ] | # ^: {name}')
        if name not in known:
            folder = next(iter(sorted(known.values())), 'task_tags/x.md').rsplit('/', 1)[0]
            tag_note = args.vault / folder / (name + '.md')
            tag_note.parent.mkdir(parents=True, exist_ok=True)
            tag_note.write_text('---\ntype: task-tag\n---\n' + (args.describe + '\n' if args.describe else ''))
            known[name] = tag_note.relative_to(args.vault).as_posix()
            created.append(known[name])
        if name not in names:
            names.append(name)
    if names:
        content = set_field(content, 'task_tags', json.dumps(['[[' + n + ']]' for n in names], ensure_ascii=False), number=True)
    else:
        content = unset_field(content, 'task_tags')
    note.write_text(content)
    sync(args)
    for path in created:
        print(f'{path}: a new tag; say what it means in its text')
    print(f'{args.path}: tags {", ".join(names) or "none"}')


def cmd_tags(args):
    sync(args)
    for name, rel in sorted(tag_notes(args.vault).items()):
        body = (args.vault / rel).read_text()
        end = block_end(body)
        lines = [line.strip() for line in body[end:].splitlines() if line.strip() and not line.startswith('#')] if end >= 0 else []
        print(f'- {name} ({rel}): {lines[0] if lines else "no description yet"}')


def cmd_board(args):
    sync(args)
    note = args.vault / 'boards' / (safe_name(args.project) + '.md')
    if note.exists():
        raise SystemExit(f'{note.relative_to(args.vault)} already exists')
    lines = [
        '---',
        'title: ' + json.dumps(args.title or args.project, ensure_ascii=False),
        'layout: tasks',
        'tasks_filter:',
        '  project: ' + json.dumps(args.project, ensure_ascii=False),
    ]
    if args.columns:
        lines.append('tasks_columns: ' + json.dumps([c.strip() for c in args.columns.split(',')], ensure_ascii=False))
    lines += ['---', '# ' + (args.title or args.project), '']
    note.parent.mkdir(parents=True, exist_ok=True)
    note.write_text('\n'.join(lines))
    sync(args)
    print(note.relative_to(args.vault).as_posix())


def cmd_clean(args):
    sync(args)
    keys = [k.strip() for k in args.keys.split(',') if k.strip()]
    placeholders = set(args.placeholder)
    removed = {}
    notes = 0
    for path, content, meta in vault_notes(args.vault):
        if text(meta.get('type')) != 'task':
            continue
        changed = content
        for key in keys:
            if key in meta and text(meta.get(key)).strip() in placeholders:
                changed = unset_field(changed, key)
                label = f'{key}: {text(meta.get(key)).strip()}'
                removed[label] = removed.get(label, 0) + 1
        if changed != content:
            notes += 1
            if not args.dry_run:
                (args.vault / path).write_text(changed)
    if not args.dry_run:
        sync(args)
    verb = 'would remove' if args.dry_run else 'removed'
    print(f'{verb} {sum(removed.values())} keys in {notes} task notes')
    for label, count in sorted(removed.items(), key=lambda item: -item[1]):
        print(f'  {count}  {label}')


def lint(vault, day):
    notes = list(vault_notes(vault))
    boards = [(p, m) for p, _, m in notes if text(m.get('layout')) == 'tasks' and text(m.get('tasks_query')) in ('', DEFAULT_QUERY)]
    findings = []
    for path, _, meta in notes:
        if text(meta.get('type')) != 'task':
            continue
        if text(meta.get('disposition')) in ('completed', 'cancelled'):
            continue
        status = text(meta.get('status'))
        mine = [(p, m) for p, m in boards if isinstance(m.get('tasks_filter', {}), dict) and matches(meta, m.get('tasks_filter', {}))]
        done = {columns_of(m)[-1] for _, m in mine} or {DEFAULT_COLUMNS[-1]}
        problems = []
        if not mine:
            problems.append('not on any board')
        for board, m in mine:
            if status not in columns_of(m):
                problems.append(f'status "{status}" is not a column of {board}')
        if status not in done:
            owner = text(meta.get('owner'))
            due = text(meta.get('due'))
            if not owner:
                problems.append('no owner')
            if not due:
                problems.append('no due date')
            elif not DATE.match(due):
                problems.append(f'due "{due}" is not a date')
            elif due < day:
                problems.append(f'overdue since {due}')
            if text(meta.get('blocked')):
                problems.append('blocked: ' + text(meta.get('blocked')))
        if problems:
            findings.append({'path': path, 'title': text(meta.get('title')) or pathlib.Path(path).stem, 'owner': text(meta.get('owner')), 'problems': problems})
    return findings


def cmd_lint(args):
    if not args.no_sync:
        sync(args)
    findings = lint(args.vault, today(args))
    if args.json:
        print(json.dumps(findings, ensure_ascii=False, indent=1))
        return
    print(f'## {args.heading}')
    print()
    if not findings:
        print('Nothing.')
        return
    for item in findings:
        owner = item['owner'] or 'no owner'
        print(f'- [[{item["path"][:-3]}|{item["title"]}]] ({owner}): ' + '; '.join(item['problems']))


def current_tasks(vault, project):
    for path, _, meta in vault_notes(vault):
        if text(meta.get('type')) != 'task':
            continue
        if text(meta.get('disposition')) == 'cancelled':
            continue
        if project and text(meta.get('project')) != project:
            continue
        yield {
            'path': path,
            'title': text(meta.get('title')) or pathlib.Path(path).stem,
            'project': text(meta.get('project')),
            'status': text(meta.get('status')),
            'owner': text(meta.get('owner')),
            'due': text(meta.get('due')),
            'done': text(meta.get('done')),
            'blocked': text(meta.get('blocked')),
        }


def cmd_list(args):
    sync(args)
    tasks = list(current_tasks(args.vault, args.project))
    if args.json:
        print(json.dumps(tasks, ensure_ascii=False, indent=1))
        return
    if not tasks:
        print('No tasks.')
        return
    for task in tasks:
        details = [task['status'] or 'no status', task['owner'] or 'no owner']
        if task['due']:
            details.append('due ' + task['due'])
        if task['done']:
            details.append('done ' + task['done'])
        if task['blocked']:
            details.append('blocked: ' + task['blocked'])
        print(f'- [[{task["path"][:-3]}|{task["title"]}]] ({task["project"] or "no project"}): ' + '; '.join(details))


def main():
    parser = argparse.ArgumentParser(description='Task notes and the boards that show them.')
    parser.add_argument('--vault', type=pathlib.Path, default=pathlib.Path(os.environ.get('TRIP2G_VAULT_DIR', '/opt/data/secondbrain')))
    parser.add_argument('--no-sync', action='store_true', help='edit the local copy without pulling or pushing')
    parser.add_argument('--today', help='YYYY-MM-DD, defaults to the system date')
    sub = parser.add_subparsers(dest='command', required=True)

    new = sub.add_parser('new', help='create a task note')
    new.add_argument('--title', required=True)
    new.add_argument('--project', required=True)
    new.add_argument('--status', default=DEFAULT_COLUMNS[0])
    new.add_argument('--owner', help='only a person someone named')
    new.add_argument('--due', help='YYYY-MM-DD, only a date someone named')
    new.add_argument('--source', help='a [[link]] to where the task came from')
    new.add_argument('--points', help='one of the board\'s points, only once the person agreed to it')
    new.set_defaults(run=cmd_new)

    status = sub.add_parser('status', help='set the status line of a task note')
    status.add_argument('path', help='vault path, e.g. tasks/Website/Fix the form.md')
    status.add_argument('status')
    status.add_argument('--evidence', help='the owner\'s words or a [[link]] to the result; required for the done column')
    status.set_defaults(run=cmd_status)

    estimate = sub.add_parser('points', help='set or remove the points of a task note')
    estimate.add_argument('path', help='vault path, e.g. tasks/Website/Fix the form.md')
    estimate.add_argument('points', help='one of the board\'s points, or none to remove them')
    estimate.set_defaults(run=cmd_points)

    tag = sub.add_parser('tag', help='add or remove tags of a task note; a new tag gets its own note')
    tag.add_argument('path', help='vault path, e.g. tasks/Website/Fix the form.md')
    tag.add_argument('tags', nargs='+', help='tag names, e.g. Design')
    tag.add_argument('--remove', action='store_true', help='remove these tags instead')
    tag.add_argument('--describe', help='the text of a tag note this command creates: what the tag means')
    tag.set_defaults(run=cmd_tag)

    tags = sub.add_parser('tags', help='list the tags with what each one means')
    tags.set_defaults(run=cmd_tags)

    board = sub.add_parser('board', help='create a board for a project')
    board.add_argument('--project', required=True)
    board.add_argument('--title')
    board.add_argument('--columns', help='comma-separated statuses, the last one is done')
    board.set_defaults(run=cmd_board)

    clean = sub.add_parser('clean', help='remove keys whose value only says the field is empty')
    clean.add_argument('--placeholder', action='append', required=True, help='a value that means empty, e.g. "не задано"; repeat for each')
    clean.add_argument('--keys', default='owner,due,blocked,priority,project', help='comma-separated keys to look at')
    clean.add_argument('--dry-run', action='store_true', help='count, change nothing')
    clean.set_defaults(run=cmd_clean)

    listing = sub.add_parser('list', help='the tasks as they are now, after a pull')
    listing.add_argument('--project')
    listing.add_argument('--json', action='store_true')
    listing.set_defaults(run=cmd_list)

    check = sub.add_parser('lint', help='tasks that need a decision')
    check.add_argument('--json', action='store_true')
    check.add_argument('--heading', default='Needs a decision')
    check.set_defaults(run=cmd_lint)

    args = parser.parse_args()
    args.run(args)


if __name__ == '__main__':
    main()

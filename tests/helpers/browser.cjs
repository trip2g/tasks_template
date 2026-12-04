const { chromium } = require('@playwright/test')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')

const layout = readFileSync(resolve(__dirname, '../../_layouts/helpers.html'), 'utf8')
const page = editable => layout
  .replace(/{{ json\(map\("editable", currentUser\.IsAdmin\(\)\)\) }}/, JSON.stringify({editable}))
  .replace(/{{.*?}}/g, '')

const task = (path, title, client_name, category, status = 'done') => ({path, title, client_name, category, status, kind: 'helper_task', agent_id: 1, permalink: '/' + path.replace(/\.md$/, ''), solved_at: '2026-01-01', buddy_feedback: '', client_feedback: '', tech_comment: ''})

function vault() {
  const data = {
    tasks: [
      task('helper_tasks/doc.md', 'Документ', 'Клиент А', 'документы'),
      task('helper_tasks/table.md', 'Таблица', 'Клиент Б', 'таблица'),
      task('helper_tasks/wait.md', 'Ожидание', 'Клиент А', 'поиск', 'in_progress')
    ],
    incidents: [{path: 'incidents/a.md', title: 'Ошибка доставки', client_name: 'Клиент А', agent_id: 1, date: '2026-01-01', status: 'open', severity: 'mid', kind: 'incident'}]
  }
  const hashes = {}
  const writes = []
  const row = path => [...data.tasks, ...data.incidents].find(r => r.path === path)
  const content = path => '---\nkind: ' + row(path).kind + '\n---\nОписание <script>alert(1)</script>'
  return {data, writes, async handle(route, editable) {
    const request = route.request()
    if (request.method() !== 'POST') return route.fulfill({contentType: 'text/html', body: page(editable)})
    const {query, variables} = request.postDataJSON()
    if (query.includes('noteQuery(')) return route.fulfill({json: {data: {noteQuery: {__typename: 'NoteQueryPayload', result: JSON.parse(JSON.stringify(data))}}}})
    if (query.includes('notePaths(')) return route.fulfill({json: {data: {notePaths: variables.paths.map(path => ({value: path, content: content(path), latestContentHash: hashes[path] || 'h0'}))}}})
    if (query.includes('updateNotes(')) {
      const meta = variables.input.changes[0].meta
      writes.push(meta)
      if (meta.expectedHash !== (hashes[meta.path] || 'h0')) return route.fulfill({json: {data: {updateNotes: {__typename: 'UpdateNotesHashMismatchPayload', path: meta.path}}}})
      Object.assign(row(meta.path), meta.set)
      hashes[meta.path] = 'h' + writes.length
      return route.fulfill({json: {data: {updateNotes: {__typename: 'UpdateNotesSuccessPayload', updated: [{path: meta.path}]}}}})
    }
    return route.fulfill({status: 400, body: 'unexpected query'})
  }}
}

;(async () => {
  const browser = await chromium.launch({headless: true})
  try {
    const v = vault()
    const context = await browser.newContext()
    const p = await context.newPage()
    await p.route('https://dashboard.test/**', route => v.handle(route, true))
    await p.goto('https://dashboard.test/')
    await p.locator('#list .card').first().waitFor()
    assert.equal(await p.locator('#list .card').count(), 2, 'solved tasks by default')

    await p.locator('#client .pill', {hasText: 'Клиент А'}).click()
    assert.equal(await p.locator('#list .card').count(), 1, 'client pill narrows the list')
    await p.locator('#client .pill', {hasText: 'Все'}).click()
    await p.locator('#category .pill', {hasText: 'таблица'}).click()
    assert.equal(await p.locator('#list .card h2').textContent(), 'Таблица', 'category pill narrows the list')

    const card = p.locator('#list .card').first()
    assert.equal(await card.locator('.fb').count(), 3, 'three comment fields')
    assert.equal(await card.locator('.fb textarea').first().isVisible(), true, 'feedback is shown without expanding')
    assert.equal(await card.locator('details').getAttribute('open'), null, 'description starts collapsed')
    await card.locator('summary').click()
    await card.getByText('Описание <script>alert(1)</script>', {exact: true}).waitFor()

    const buddy = card.locator('.fb[data-field="buddy_feedback"] textarea')
    await buddy.click()
    await buddy.fill('Клиент доволен')
    await buddy.press('Enter')
    await card.locator('.fb[data-field="buddy_feedback"] .saved', {hasText: 'сохранено'}).waitFor()
    assert.deepEqual(v.writes[0], {path: 'helper_tasks/table.md', set: {buddy_feedback: 'Клиент доволен'}, unset: [], expectedHash: 'h0'}, 'writes the field through updateNotes meta')

    const tech = card.locator('.fb[data-field="tech_comment"] textarea')
    await tech.fill('Проверить ещё раз')
    await p.locator('h1').click()
    await card.locator('.fb[data-field="tech_comment"] .saved', {hasText: 'сохранено'}).waitFor()
    assert.equal(v.writes[1].expectedHash, 'h1', 'the second write carries the hash the first one produced')

    await p.reload()
    await p.locator('#list .card').first().waitFor()
    assert.equal(new URL(p.url()).searchParams.get('category'), 'таблица', 'filters survive a reload')
    assert.equal(await p.locator('.fb[data-field="buddy_feedback"] textarea').inputValue(), 'Клиент доволен', 'the edit persists after a reload')
    assert.equal(await p.locator('.fb[data-field="tech_comment"] textarea').inputValue(), 'Проверить ещё раз')

    await p.locator('#category .pill', {hasText: 'Все'}).click()
    await p.locator('#status .pill', {hasText: 'Все'}).click()
    assert.equal(await p.locator('#list .card').count(), 3)

    await p.locator('#incidents').click()
    assert.equal(await p.locator('#list .card').count(), 1)
    assert.equal(await p.locator('#category').isVisible(), false)
    await p.getByText('Описание <script>alert(1)</script>', {exact: true}).waitFor()
    await p.locator('#client .pill', {hasText: 'Клиент Б'}).click()
    await p.getByText('По выбранным фильтрам записей нет').waitFor()

    const guest = await (await browser.newContext()).newPage()
    await guest.route('https://dashboard.test/**', route => v.handle(route, false))
    await guest.goto('https://dashboard.test/')
    await guest.locator('#list .card').first().waitFor()
    assert.equal(await guest.locator('.fb textarea').count(), 0, 'a viewer who cannot edit gets no editor')
    assert.equal(await guest.locator('.fb .ro').count() > 0, true)

    console.log('PASS helper dashboard: filters, comments always shown, inline edit persists after reload, incidents, read-only viewer, escaped text')
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })

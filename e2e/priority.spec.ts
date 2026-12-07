import { expect, test, type FrameLocator, type Page } from '@playwright/test'

const boardA = 'boards/Priority A.md'
const boardB = 'boards/Priority B.md'

const notes: Record<string, string> = {
	[boardA]: '---\ntitle: Priority A\nlayout: tasks\ntasks_filter:\n  project: Priority demo\nfree: true\n---\n',
	[boardB]: '---\ntitle: Priority B\nlayout: tasks\ntasks_filter:\n  project: Priority demo\nfree: true\n---\n',
	'tasks/priority/Alpha.md': task('Alpha', 'Planned', 'order:\n  boards/Priority A: 10\n  boards/Priority B: 5'),
	'tasks/priority/Bravo.md': task('Bravo', 'Planned', 'order:\n  boards/Priority A: 20'),
	'tasks/priority/Charlie.md': task('Charlie', 'Planned', 'order: 30'),
	'tasks/priority/Delta.md': task('Delta', 'Planned', ''),
	'tasks/priority/Echo.md': task('Echo', 'Done', `order:\n  boards/Priority A: 10\ndone: ${new Date().toISOString().slice(0, 10)}`),
}

function task(title: string, status: string, extra: string) {
	return `---\ntitle: ${title}\ntype: task\nproject: Priority demo\nstatus: ${status}\nowner: Leo\n${extra ? extra + '\n' : ''}free: true\n---\n# ${title}\n`
}

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

function column(page: Page, title: string) {
	const heading = board(page).locator('[trip2gtasks_board_column_title]').getByText(title, { exact: true })
	return board(page).locator('[trip2gtasks_board_column]').filter({ has: heading })
}

function cardIn(page: Page, columnTitle: string, title: string) {
	return column(page, columnTitle).locator('[trip2gtasks_board_card]').filter({ hasText: title })
}

function titlesIn(page: Page, title: string) {
	return column(page, title).locator('[trip2gtasks_board_card_title]').allInnerTexts()
}

function placesIn(page: Page, title: string) {
	return column(page, title).locator('[trip2gtasks_board_card_place]').allInnerTexts()
}

async function open(page: Page, path: string, search = '') {
	await page.goto(path + search)
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function levels(page: Page, title: string) {
	await open(page, '/boards/priority_a', '?task=' + encodeURIComponent(`tasks/priority/${title}.md`))
	const lines = board(page).locator('[trip2gtasks_board_task_level]')
	await expect(lines).toHaveCount(2)
	return lines.allInnerTexts()
}

async function graphql(page: Page, query: string, variables: unknown) {
	const res = await page.request.post('/_system/graphql', { data: { query, variables } })
	return (await res.json()).data
}

async function note(page: Page, path: string) {
	const data = await graphql(page, 'query ($paths: [String!]) { notePaths(filter: { paths: $paths }) { content } }', { paths: [path] })
	return (data.notePaths[0]?.content ?? '') as string
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ browser }) => {
	const page = await browser.newPage()
	const changes = Object.entries(notes).map(([path, content]) => ({ upsert: { path, content } }))
	const mutation = 'mutation ($input: UpdateNotesInput!) { updateNotes(input: $input) { __typename ... on ErrorPayload { message } } }'
	const data = await graphql(page, mutation, { input: { changes } })
	expect(data.updateNotes.__typename).toBe('UpdateNotesSuccessPayload')
	await page.close()
})

test.describe('priority is the place in the column, per board', () => {

	test('an unplaced card stands on top with its number and a warning, the placed ones follow in order', async ({ page }) => {
		await open(page, '/boards/priority_a')

		expect(await titlesIn(page, 'Planned')).toEqual(['Delta', 'Alpha', 'Bravo', 'Charlie'])
		expect(await placesIn(page, 'Planned')).toEqual(['1', '2', '3', '4'])

		const warning = cardIn(page, 'Planned', 'Delta').locator('[trip2gtasks_board_card_unplaced]')
		await expect(warning.locator('[trip2gtasks_board_card_unplaced_mark]')).toHaveText('!')
		await warning.hover()
		await expect(board(page).locator('[trip2gtasks_board_card_unplaced_hint]')).toHaveText('Drag to set the priority')
		await expect(column(page, 'Planned').locator('[trip2gtasks_board_card_unplaced]')).toHaveCount(1)
	})

	test('a done column shows neither numbers nor warnings', async ({ page }) => {
		await open(page, '/boards/priority_a')

		await expect(cardIn(page, 'Done', 'Echo')).toBeVisible()
		await expect(column(page, 'Done').locator('[trip2gtasks_board_card_place]')).toHaveCount(0)
		await expect(column(page, 'Done').locator('[trip2gtasks_board_card_unplaced]')).toHaveCount(0)
	})

	test('the task window gives the level on each board by thirds, unplaced reads as low', async ({ page }) => {
		expect(await levels(page, 'Alpha')).toEqual(['Priority A: high (1 of 3)', 'Priority B: high (1 of 2)'])
		expect(await levels(page, 'Bravo')).toEqual(['Priority A: medium (2 of 3)', 'Priority B: low (not placed)'])
		expect(await levels(page, 'Charlie')).toEqual(['Priority A: low (3 of 3)', 'Priority B: medium (2 of 2)'])
		expect(await levels(page, 'Delta')).toEqual(['Priority A: low (not placed)', 'Priority B: low (not placed)'])
	})

	test('the warning on one board does not care about the other', async ({ page }) => {
		await open(page, '/boards/priority_b')

		expect(await titlesIn(page, 'Planned')).toEqual(['Delta', 'Bravo', 'Alpha', 'Charlie'])
		await expect(cardIn(page, 'Planned', 'Bravo').locator('[trip2gtasks_board_card_unplaced]')).toHaveCount(1)
		await expect(cardIn(page, 'Planned', 'Charlie').locator('[trip2gtasks_board_card_unplaced]')).toHaveCount(0)
	})

	test('a drag on one board writes only its key and leaves the other board as it was', async ({ page }) => {
		await open(page, '/boards/priority_b')
		const before = await titlesIn(page, 'Planned')

		await open(page, '/boards/priority_a')
		await cardIn(page, 'Planned', 'Charlie').dragTo(cardIn(page, 'Planned', 'Alpha'))
		await expect.poll(() => titlesIn(page, 'Planned')).toEqual(['Delta', 'Charlie', 'Alpha', 'Bravo'])

		await open(page, '/boards/priority_a')
		expect(await titlesIn(page, 'Planned')).toEqual(['Delta', 'Charlie', 'Alpha', 'Bravo'])
		expect(await placesIn(page, 'Planned')).toEqual(['1', '2', '3', '4'])

		await open(page, '/boards/priority_b')
		expect(await titlesIn(page, 'Planned')).toEqual(before)

		expect(await note(page, 'tasks/priority/Alpha.md')).toMatch(/Priority B"?: 5/)
		expect(await note(page, 'tasks/priority/Charlie.md')).toMatch(/Priority B"?: 30/)
	})

	test('dropping an unplaced card on a placed one gives it that place', async ({ page }) => {
		await open(page, '/boards/priority_a')
		await cardIn(page, 'Planned', 'Delta').dragTo(cardIn(page, 'Planned', 'Bravo'))

		await expect.poll(() => titlesIn(page, 'Planned')).toEqual(['Charlie', 'Alpha', 'Delta', 'Bravo'])
		await expect(column(page, 'Planned').locator('[trip2gtasks_board_card_unplaced]')).toHaveCount(0)
		expect(await levels(page, 'Delta')).toEqual(['Priority A: medium (3 of 4)', 'Priority B: low (not placed)'])
	})

})

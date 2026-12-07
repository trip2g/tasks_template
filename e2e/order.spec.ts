import { expect, test, type FrameLocator, type Page } from '@playwright/test'

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

function column(page: Page, title: string) {
	const heading = board(page).locator('[trip2gtasks_board_column_title]').getByText(title, { exact: true })
	return board(page).locator('[trip2gtasks_board_column]').filter({ has: heading })
}

function card(page: Page, title: string) {
	return board(page).locator('[trip2gtasks_board_card]').filter({ hasText: title })
}

function cardIn(page: Page, columnTitle: string, title: string) {
	return column(page, columnTitle).locator('[trip2gtasks_board_card]').filter({ hasText: title })
}

function titlesIn(page: Page, title: string) {
	return column(page, title).locator('[trip2gtasks_board_card_title]').allInnerTexts()
}

async function placedIn(page: Page, title: string) {
	const placed = column(page, title).locator('[trip2gtasks_board_card]').filter({ hasNot: board(page).locator('[trip2gtasks_board_card_unplaced]') })
	return placed.locator('[trip2gtasks_board_card_title]').allInnerTexts()
}

async function open(page: Page) {
	await page.goto('/boards/mobile')
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function reload(page: Page) {
	await page.reload()
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function note(page: Page, path: string) {
	const query = 'query ($paths: [String!]) { notePaths(filter: { paths: $paths }) { content } }'
	const res = await page.request.post('/_system/graphql', { data: { query, variables: { paths: [path] } } })
	const body = await res.json()
	return (body.data.notePaths[0]?.content ?? '') as string
}

test.describe.configure({ mode: 'serial' })

test.describe('a new card in a column', () => {
	const add = (page: Page, title: string) => column(page, title).locator('[trip2gtasks_board_add_open]')
	const input = (page: Page) => board(page).locator('[trip2gtasks_board_add_title]')

	test('is typed into the column, appears there, and is a task note after a reload', async ({ page }) => {
		await open(page)

		await add(page, 'Planned').click()
		await expect(input(page)).toBeFocused()
		await page.keyboard.type('Draw the app icon')
		await page.keyboard.press('Enter')

		await expect.poll(() => titlesIn(page, 'Planned')).toContain('Draw the app icon')
		await expect(input(page)).toHaveCount(0)

		await reload(page)
		expect(await titlesIn(page, 'Planned')).toContain('Draw the app icon')

		const content = await note(page, 'tasks/mobile/Draw the app icon.md')
		expect(content).toMatch(/^type: "?task"?$/m)
		expect(content).toMatch(/^status: "?Planned"?$/m)
		expect(content).toMatch(/^project: "?Mobile app"?$/m)
		expect(content).toMatch(/^title: "?Draw the app icon"?$/m)
	})

	test('an empty title creates nothing and Escape closes the form', async ({ page }) => {
		await open(page)
		const before = await titlesIn(page, 'Inbox')

		await add(page, 'Inbox').click()
		await page.keyboard.press('Enter')
		await expect(input(page)).toBeVisible()
		await page.keyboard.type('Never created')
		await page.keyboard.press('Escape')

		await expect(input(page)).toHaveCount(0)
		expect(await titlesIn(page, 'Inbox')).toEqual(before)
		expect(await note(page, 'tasks/mobile/Never created.md')).toBe('')
	})

	test('a second card with the same title gets its own note', async ({ page }) => {
		await open(page)

		await add(page, 'Inbox').click()
		await page.keyboard.type('Draw the app icon')
		await page.keyboard.press('Enter')

		await expect.poll(() => titlesIn(page, 'Inbox')).toContain('Draw the app icon')
		expect(await note(page, 'tasks/mobile/Draw the app icon.md')).toMatch(/^status: "?Planned"?$/m)
		await reload(page)
		expect(await titlesIn(page, 'Planned')).toContain('Draw the app icon')
		expect(await titlesIn(page, 'Inbox')).toContain('Draw the app icon')
	})
})

test.describe('the order of cards in a column', () => {
	test('a card dropped on another card stands before it, and the order survives a reload', async ({ page }) => {
		await open(page)
		const before = await titlesIn(page, 'Planned')
		const placed = await placedIn(page, 'Planned')
		const last = before[before.length - 1]
		const first = placed[0]
		expect(last).not.toBe(first)

		await cardIn(page, 'Planned', last).dragTo(cardIn(page, 'Planned', first))

		const rest = before.filter(title => title !== last)
		const expected = [...rest.slice(0, rest.indexOf(first)), last, ...rest.slice(rest.indexOf(first))]
		await expect.poll(() => titlesIn(page, 'Planned')).toEqual(expected)

		await reload(page)
		expect(await titlesIn(page, 'Planned')).toEqual(expected)
		expect(await note(page, `tasks/mobile/${last}.md`)).toMatch(/boards\/Mobile"?: \d+/)
	})

	test('a card dropped on a card of another column joins that column at that place', async ({ page }) => {
		await open(page)
		const target = (await placedIn(page, 'In progress'))[0]

		await cardIn(page, 'Planned', 'Biometric sign-in').dragTo(cardIn(page, 'In progress', target))

		const standsBefore = async () => {
			const titles = await titlesIn(page, 'In progress')
			return titles.includes('Biometric sign-in') && titles.indexOf('Biometric sign-in') === titles.indexOf(target) - 1
		}
		await expect.poll(standsBefore).toBe(true)
		expect(await titlesIn(page, 'Planned')).not.toContain('Biometric sign-in')

		await reload(page)
		expect(await standsBefore()).toBe(true)
		expect(await note(page, 'tasks/mobile/Biometric sign-in.md')).toMatch(/^status: "?In progress"?$/m)
	})

	test('a card dropped on the empty part of a column still only changes its status', async ({ page }) => {
		await open(page)

		await card(page, 'Evaluate a tablet layout').dragTo(column(page, 'Blocked').locator('[trip2gtasks_board_column_head]'))

		await expect.poll(() => titlesIn(page, 'Blocked')).toContain('Evaluate a tablet layout')
		expect(await note(page, 'tasks/mobile/Evaluate a tablet layout.md')).toMatch(/^status: "?Blocked"?$/m)
	})
})

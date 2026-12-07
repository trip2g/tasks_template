import { expect, test, type FrameLocator, type Page } from '@playwright/test'

const columns = ['Inbox', 'Planned', 'In progress', 'Blocked', 'Done']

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

async function open(page: Page, query = '') {
	await page.goto('/boards/mobile' + query)
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function metrics(page: Page) {
	return board(page).locator('[trip2gtasks_board_metric]').allInnerTexts()
}

async function counts(page: Page) {
	const result: Record<string, string> = {}
	for (const title of columns) {
		result[title] = await column(page, title).locator('[trip2gtasks_board_column_count]').innerText()
	}
	return result
}

async function titlesIn(page: Page, title: string) {
	return column(page, title).locator('[trip2gtasks_board_card_title]').allInnerTexts()
}

async function drag(page: Page, cardTitle: string, target: string) {
	await card(page, cardTitle).dragTo(column(page, target))
}

test.describe.configure({ mode: 'serial' })

test.describe('the board as the demo shows it', () => {
	test('columns, header metrics and counts of the visible cards', async ({ page }) => {
		await open(page)

		await expect(board(page).locator('[trip2gtasks_board_column_title]')).toHaveText(columns)
		expect(await metrics(page)).toEqual(['Active: 12', 'Overdue: 4', 'Has a blocker: 2'])
		expect(await counts(page)).toEqual({ Inbox: '3', Planned: '4', 'In progress': '3', Blocked: '2', Done: '3' })

		expect(await titlesIn(page, 'Done')).toEqual(['Implement push notifications'])
		await expect(board(page).getByText('Done earlier: 2')).toBeVisible()
		await expect(board(page).getByText('Cancelled, not shown: 1')).toBeVisible()
		await expect(card(page, 'Switch to the new analytics SDK')).toHaveCount(0)
	})

	test('a click on a name filters the board and writes ?owner= into the address', async ({ page }) => {
		await open(page)

		await card(page, 'Fix the login loop').locator('[trip2gtasks_board_owner_mark]').click()

		await expect.poll(() => new URL(page.url()).searchParams.get('owner')).toBe('Marcus')
		await expect(board(page).locator('[trip2gtasks_board_card]')).toHaveCount(3)
		expect(await titlesIn(page, 'In progress')).toEqual(['Fix the login loop on Android 12'])
		expect(await titlesIn(page, 'Planned')).toEqual(['Localise the app into German'])
		expect(await titlesIn(page, 'Blocked')).toEqual(['Renew the developer certificate'])
		expect(await metrics(page)).toEqual(['Active: 3', 'Overdue: 1', 'Has a blocker: 1'])
		expect(await counts(page)).toEqual({ Inbox: '0', Planned: '1', 'In progress': '1', Blocked: '1', Done: '0' })

		await card(page, 'Fix the login loop').locator('[trip2gtasks_board_owner_mark]').click()

		await expect.poll(() => new URL(page.url()).searchParams.get('owner')).toBeNull()
		expect(await metrics(page)).toEqual(['Active: 12', 'Overdue: 4', 'Has a blocker: 2'])
		await expect(board(page).locator('[trip2gtasks_board_card]')).toHaveCount(13)
	})

	test('a link with ?owner= opens the board already filtered, and a reload keeps it', async ({ page }) => {
		await open(page, '?owner=Priya')

		expect(await metrics(page)).toEqual(['Active: 3', 'Overdue: 2', 'Has a blocker: 1'])
		expect(await titlesIn(page, 'Done')).toEqual(['Implement push notifications'])
		expect(await counts(page)).toEqual({ Inbox: '0', Planned: '1', 'In progress': '1', Blocked: '1', Done: '1' })

		await page.reload()
		await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
		expect(await metrics(page)).toEqual(['Active: 3', 'Overdue: 2', 'Has a blocker: 1'])
	})

	test('the search box narrows the cards and the metrics follow it', async ({ page }) => {
		await open(page)

		await board(page).getByPlaceholder('Search cards').fill('login')

		await expect(board(page).locator('[trip2gtasks_board_card]')).toHaveCount(1)
		expect(await metrics(page)).toEqual(['Active: 1', 'Overdue: 0', 'Has a blocker: 0'])
		expect(await counts(page)).toEqual({ Inbox: '0', Planned: '0', 'In progress': '1', Blocked: '0', Done: '0' })
	})

	test('a card dragged to another column stays there after a reload', async ({ page }) => {
		await open(page)

		await drag(page, 'Evaluate a tablet layout', 'In progress')

		await expect.poll(() => titlesIn(page, 'In progress')).toContain('Evaluate a tablet layout')
		expect(await counts(page)).toMatchObject({ Inbox: '2', 'In progress': '4' })

		await page.reload()
		await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
		expect(await titlesIn(page, 'In progress')).toContain('Evaluate a tablet layout')
		expect(await titlesIn(page, 'Inbox')).not.toContain('Evaluate a tablet layout')
		expect(await counts(page)).toMatchObject({ Inbox: '2', 'In progress': '4' })
	})

	test('the header metrics follow a move into the done column', async ({ page }) => {
		await open(page)
		expect(await metrics(page)).toEqual(['Active: 12', 'Overdue: 4', 'Has a blocker: 2'])

		await drag(page, 'Renew the developer certificate', 'Done')

		await expect.poll(() => metrics(page)).toEqual(['Active: 11', 'Overdue: 3', 'Has a blocker: 1'])
		expect(await titlesIn(page, 'Done')).toContain('Renew the developer certificate')

		await page.reload()
		await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
		expect(await metrics(page)).toEqual(['Active: 11', 'Overdue: 3', 'Has a blocker: 1'])
		expect(await titlesIn(page, 'Done')).toContain('Renew the developer certificate')
	})

	test('a card opened over the board moves to Done from the status list', async ({ page }) => {
		await open(page)

		await card(page, 'Add the dark theme').locator('[trip2gtasks_board_card_title]').click()
		await board(page).locator('[trip2gtasks_board_task_move]').click()
		await board(page).locator('[mol_select_option_row]').getByText('Done', { exact: true }).click()

		await expect.poll(() => titlesIn(page, 'Done')).toContain('Add the dark theme')
		expect(await titlesIn(page, 'Planned')).not.toContain('Add the dark theme')

		await page.reload()
		await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
		expect(await titlesIn(page, 'Done')).toContain('Add the dark theme')
		expect(await metrics(page)).toEqual(['Active: 10', 'Overdue: 3', 'Has a blocker: 1'])
	})
})

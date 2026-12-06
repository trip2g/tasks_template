import { expect, test, type FrameLocator, type Page } from '@playwright/test'

const title = 'Write the App Store description'

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

function column(page: Page, name: string) {
	const heading = board(page).locator('[trip2gtasks_board_column_title]').getByText(name, { exact: true })
	return board(page).locator('[trip2gtasks_board_column]').filter({ has: heading })
}

function card(page: Page, name: string) {
	return board(page).locator('[trip2gtasks_board_card]').filter({ hasText: name })
}

async function open(page: Page) {
	await page.goto('/boards/mobile')
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function plannedPoints(page: Page) {
	const text = await column(page, 'Planned').locator('[trip2gtasks_board_column_points]').innerText()
	return Number(text.replace(' pts', ''))
}

async function note(page: Page) {
	const query = 'query ($paths: [String!]) { notePaths(filter: { paths: $paths }) { content } }'
	const res = await page.request.post('/_system/graphql', { data: { query, variables: { paths: [`tasks/mobile/${title}.md`] } } })
	const body = await res.json()
	return body.data.notePaths[0].content as string
}

test.describe.configure({ mode: 'serial' })

test.describe('points on a card', () => {

	test('an estimated card shows filled bars, an unestimated one a question mark, a column its sum', async ({ page }) => {
		await open(page)

		const biometric = card(page, 'Biometric sign-in').locator('[trip2gtasks_board_points_mark]')
		await expect(biometric.locator('[trip2gtasks_bars_filled="true"]')).toHaveCount(4)
		await expect(biometric).toHaveAttribute('title', 'Points: 5')

		await expect(card(page, title).locator('[trip2gtasks_board_points_mark]')).toHaveText('?')
		await expect(column(page, 'Planned').locator('[trip2gtasks_board_column_points]')).toHaveText(/^\d+ pts$/)
	})

	test('picking a value writes it into the note and the column sum follows', async ({ page }) => {
		await open(page)
		const before = await plannedPoints(page)

		await card(page, title).locator('[trip2gtasks_board_points_mark]').click()
		const options = card(page, title).locator('[trip2gtasks_board_points_option]')
		await expect(options).toHaveText(['?', '0', '1', '2', '3', '5', '8'])
		await expect(board(page).locator('[trip2gtasks_board_task]')).toHaveCount(0)

		await options.filter({ hasText: /^2$/ }).click()

		await expect.poll(() => plannedPoints(page)).toBe(before + 2)
		await expect(options).toHaveCount(0)
		await expect.poll(() => note(page)).toMatch(/^points: 2$/m)

		await page.reload()
		await expect(card(page, title).locator('[trip2gtasks_board_points_mark] [trip2gtasks_bars_filled="true"]')).toHaveCount(2)
	})

	test('the question mark removes the estimate', async ({ page }) => {
		await open(page)
		const before = await plannedPoints(page)

		await card(page, title).locator('[trip2gtasks_board_points_mark]').click()
		await card(page, title).locator('[trip2gtasks_board_points_option]').filter({ hasText: '?' }).click()

		await expect.poll(() => plannedPoints(page)).toBe(before - 2)
		await expect.poll(() => note(page)).not.toMatch(/^points:/m)
	})

})

test.describe('velocity', () => {

	test('the header shows it, a click opens eight iterations with the average and the unestimated count', async ({ page }) => {
		await open(page)

		const trigger = board(page).locator('[trip2gtasks_board_velocity_trigger]')
		await expect(trigger).toHaveText(/^Velocity \d+(\.\d{1,2})?$/)

		await trigger.click()
		await expect(board(page).locator('[trip2gtasks_board_velocity_bar]')).toHaveCount(8)
		await expect(board(page).locator('[trip2gtasks_board_velocity_average]')).toHaveCount(1)
		await expect(board(page).locator('[trip2gtasks_board_velocity_unestimated]')).toHaveText(/^Finished without points: \d+$/)
	})

})

import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

type Rgb = [number, number, number]

function colorOf(target: Locator, property: 'color' | 'backgroundColor', pseudo?: string) {
	return target.evaluate((element, { property, pseudo }) => {
		const css = getComputedStyle(element, pseudo)[property]
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = 1
		const context = canvas.getContext('2d')!
		context.fillStyle = css
		context.fillRect(0, 0, 1, 1)
		return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3)) as Rgb
	}, { property, pseudo })
}

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

async function open(page: Page, scheme: 'light' | 'dark') {
	await page.emulateMedia({ colorScheme: scheme })
	await page.goto('/boards/mobile')
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

function head(page: Page, title: string) {
	const heading = board(page).locator('[trip2gtasks_board_column_title]').getByText(title, { exact: true })
	return board(page).locator('[trip2gtasks_board_column_head]').filter({ has: heading }).locator('[trip2gtasks_board_column_title]')
}

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`the palette in the ${scheme} theme`, () => {
		test('the open columns share one neutral dot and only the done column is green', async ({ page }) => {
			await open(page, scheme)

			const colors = await Promise.all(['Inbox', 'Planned', 'In progress', 'Blocked', 'Done'].map(title => colorOf(head(page, title), 'backgroundColor', '::before')))

			expect(new Set(colors.slice(0, 4).map(String)).size).toBe(1)
			expect(String(colors[4])).not.toBe(String(colors[0]))

			const [red, green] = colors[4]
			expect(green).toBeGreaterThan(red)
		})

		test('a high priority card carries a red edge and a red priority pill; a low one stays neutral', async ({ page }) => {
			await open(page, scheme)

			const high = board(page).locator('[trip2gtasks_board_card_body][trip2gtasks_board_priority="high"]').first()
			await expect(high).toBeVisible()
			expect(await high.evaluate(element => getComputedStyle(element).boxShadow)).toMatch(/inset/)

			const pill = high.locator('[trip2gtasks_board_priority_mark]')
			await expect(pill).toHaveText('High')
			const [red, green] = await colorOf(pill, 'color')
			expect(red).toBeGreaterThan(green)

			const low = board(page).locator('[trip2gtasks_board_priority_mark]').filter({ hasText: 'Low' }).first()
			const [lowRed, lowGreen, lowBlue] = await colorOf(low, 'color')
			expect(Math.max(lowRed, lowGreen, lowBlue) - Math.min(lowRed, lowGreen, lowBlue)).toBeLessThan(48)
		})

		test('owners get their own colour dot, the same one on every card of that person', async ({ page }) => {
			await open(page, scheme)

			const colors = new Map<string, string>()
			for (const name of ['Marcus', 'Priya', 'Tom', 'Elena']) {
				const marks = board(page).locator('[trip2gtasks_board_owner_mark]').filter({ hasText: new RegExp(`^${name}$`) })
				const first = String(await colorOf(marks.first(), 'backgroundColor', '::before'))
				const last = String(await colorOf(marks.last(), 'backgroundColor', '::before'))
				expect(last).toBe(first)
				colors.set(name, first)
			}
			expect(new Set(colors.values()).size).toBeGreaterThan(2)
		})

		test('cards lie on a shadow that deepens under the pointer', async ({ page }) => {
			await open(page, scheme)

			const card = board(page).locator('[trip2gtasks_board_card]').filter({ hasText: 'Add the dark theme' })
			const resting = await card.evaluate(element => getComputedStyle(element).boxShadow)
			expect(resting).not.toBe('none')

			await card.hover()
			await expect.poll(() => card.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe(resting)
		})
	})
}

test('the board follows the system theme', async ({ page }) => {
	await open(page, 'light')
	await expect(board(page).locator('[trip2gtasks_board]').first()).toHaveAttribute('mol_theme', '$mol_theme_light')

	await open(page, 'dark')
	await expect(board(page).locator('[trip2gtasks_board]').first()).toHaveAttribute('mol_theme', '$mol_theme_dark')
})

test('the light and the dark theme use different accents', async ({ page }) => {
	await open(page, 'light')
	const light = String(await colorOf(head(page, 'In progress'), 'backgroundColor', '::before'))

	await open(page, 'dark')
	const dark = String(await colorOf(head(page, 'In progress'), 'backgroundColor', '::before'))

	expect(dark).not.toBe(light)
})

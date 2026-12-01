import { expect, test, type Page } from '@playwright/test'

const burger = '[trip2g_user_space_options_anchor]'
const menuItem = 'Toggle theme'

function board(page: Page) {
	return page.frameLocator('#tasks-frame')
}

async function open(page: Page, path = '/boards/website') {
	await page.goto(path)
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function openMenu(page: Page) {
	await page.locator(burger).click()
	await expect(page.getByText(menuItem)).toBeVisible()
}

test.describe('the corner menu of the page', () => {
	test('a click on the board outside the menu closes it', async ({ page }) => {
		await open(page)
		await openMenu(page)

		await board(page).locator('[trip2gtasks_board_column_head]').first().click({ force: true })

		await expect(page.getByText(menuItem)).toBeHidden()
	})

	test('a click on the empty space of the board closes it', async ({ page }) => {
		await open(page)
		await openMenu(page)

		await page.mouse.click(600, 800)

		await expect(page.getByText(menuItem)).toBeHidden()
	})

	test('Escape closes it while the focus is on the menu', async ({ page }) => {
		await open(page)
		await openMenu(page)

		await page.keyboard.press('Escape')

		await expect(page.getByText(menuItem)).toBeHidden()
	})

	test('Escape closes it while the focus is inside the board', async ({ page }) => {
		await open(page)
		await openMenu(page)

		await board(page).getByPlaceholder('Search cards').focus()
		await board(page).getByPlaceholder('Search cards').press('Escape')

		await expect(page.getByText(menuItem)).toBeHidden()
	})

	test('it can be opened again after it was dismissed', async ({ page }) => {
		await open(page)
		await openMenu(page)
		await page.mouse.click(600, 800)
		await expect(page.getByText(menuItem)).toBeHidden()

		await openMenu(page)
	})

	test('the open menu lies over the cards and takes the click itself', async ({ page }) => {
		await open(page)
		await openMenu(page)

		const box = await page.getByText(menuItem).boundingBox()
		const covered = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.tasks-corner') !== null, { x: box!.x + 10, y: box!.y + 10 })

		expect(covered).toBe(true)
	})

	test('the board answers a click right after the account dialog was closed', async ({ page }) => {
		await open(page)

		await page.locator('[trip2g_user_space_openbutton]').click()
		await expect(page.locator('[trip2g_user_space_dialog]')).toBeVisible()
		await page.locator('[trip2g_user_space_closebutton]').click()
		await expect(page.locator('[trip2g_user_space_dialog]')).toBeHidden()

		await board(page).locator('[trip2gtasks_board_card_title]').first().click()
		await expect(board(page).locator('[trip2gtasks_board_task_page]')).toBeVisible()
	})
})

import { expect, test, type FrameLocator, type Page } from '@playwright/test'

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

async function open(page: Page, path = '/boards/mobile') {
	await page.goto(path)
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

function card(page: Page, title: string) {
	return board(page).locator('[trip2gtasks_board_card]').filter({ hasText: title })
}

test('Tab into the due field selects it, so a typed date replaces the old one', async ({ page }) => {
	await open(page)
	await card(page, 'Localise the app into German').locator('[trip2gtasks_board_card_edit]').click()
	const editor = board(page).locator('[trip2gtasks_board_editor]')
	await editor.locator('[trip2gtasks_board_editor_tag_new]').click()
	await page.keyboard.press('Tab')
	await page.keyboard.type('2027-03-05')
	await expect(editor.locator('[trip2gtasks_board_editor_due]')).toHaveValue('2027-03-05')
})

test('editing from the task window shows one window at a time, and its heading follows the title', async ({ page }) => {
	await open(page)
	await card(page, 'Add the dark theme').click()
	await board(page).locator('[trip2gtasks_board_task_edit]').click()
	await expect(board(page).locator('[trip2gtasks_board_editor]')).toBeVisible()
	await expect(board(page).locator('[trip2gtasks_board_task]')).toHaveCount(0)
	const title = board(page).locator('[trip2gtasks_board_editor_title]')
	await title.fill('Add the dark theme everywhere')
	await expect(board(page).locator('[trip2gtasks_board_editor_heading]')).toHaveText('Add the dark theme everywhere')
	await board(page).locator('[trip2gtasks_board_editor_cancel]').click()
	await expect(board(page).locator('[trip2gtasks_board_task]')).toBeVisible()
})

test('Back after a filter returns to the previous filter, not off the board', async ({ page }) => {
	await open(page)
	await card(page, 'Fix the login loop on Android 12').locator('[trip2gtasks_board_tag_mark]').filter({ hasText: 'Bug' }).click()
	await expect(page).toHaveURL(/tag=Bug/)
	await page.goBack()
	await expect(page).toHaveURL(/\/boards\/mobile$/)
	await expect(card(page, 'Add the dark theme')).toHaveCount(1)
})

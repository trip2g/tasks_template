import { expect, test, type FrameLocator, type Page } from '@playwright/test'

function board(page: Page): FrameLocator {
	return page.frameLocator('#tasks-frame')
}

async function open(page: Page, path = '/boards/website') {
	await page.goto(path)
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

function card(page: Page, title: string) {
	return board(page).locator('[trip2gtasks_board_card]').filter({ hasText: title })
}

test.describe('tags', () => {
	test('a card shows its tags as chips', async ({ page }) => {
		await open(page)
		await expect(card(page, 'Draft the pricing page').locator('[trip2gtasks_board_tag_mark]')).toHaveText(['Content', 'Design'])
	})

	test('a click on a chip filters the board, puts ?tag= in the address and shows what the tag means', async ({ page }) => {
		await open(page)
		await card(page, 'Replace the hero photo').locator('[trip2gtasks_board_tag_mark]').filter({ hasText: 'Design' }).click()

		await expect(page).toHaveURL(/[?&]tag=Design/)
		await expect(board(page).locator('[trip2gtasks_board_tag_about]')).toContainText('A designer looks at it')
		await expect(card(page, 'Collect testimonials')).toHaveCount(0)
		await expect(card(page, 'Draft the pricing page')).toHaveCount(1)

		await board(page).locator('[trip2gtasks_board_tag_about_clear]').click()
		await expect(page).not.toHaveURL(/tag=/)
		await expect(card(page, 'Collect testimonials')).toHaveCount(1)
	})

	test('the pencil beside a tag writes what it means into the tag note', async ({ page }) => {
		await open(page, '/boards/website?tag=Bug')
		await board(page).locator('[trip2gtasks_board_tag_about_edit]').click()
		const text = board(page).locator('[trip2gtasks_board_tag_about_text] textarea')
		await text.fill('A defect a customer can hit. Fix it before new work.')
		await board(page).locator('[trip2gtasks_board_tag_about_save]').click()
		await expect(board(page).locator('[trip2gtasks_board_tag_about_note]')).toContainText('A defect a customer can hit', { timeout: 15000 })
	})

	test('the overdue board filters by tag too', async ({ page }) => {
		await open(page, '/boards/overdue?tag=Bug')
		await expect(card(page, 'Fix the contact form on mobile')).toHaveCount(1)
	})

	test('a link with ?tag= opens the board filtered', async ({ page }) => {
		await open(page, '/boards/website?tag=Bug')
		await expect(board(page).locator('[trip2gtasks_board_card]')).toHaveCount(1)
		await expect(card(page, 'Fix the contact form on mobile')).toHaveCount(1)
	})
})

import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

const taskPath = (title: string) => `tasks/mobile/${title}.md`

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

async function type(field: Locator, text: string) {
	await field.click()
	await field.press('Control+A')
	if (text) await field.pressSequentially(text)
	else await field.press('Delete')
}

function titlesIn(page: Page, title: string) {
	return column(page, title).locator('[trip2gtasks_board_card_title]').allInnerTexts()
}

async function open(page: Page) {
	await page.goto('/boards/mobile')
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function reload(page: Page) {
	await page.reload()
	await board(page).locator('[trip2gtasks_board_column]').first().waitFor()
}

async function note(page: Page, title: string) {
	const query = 'query ($paths: [String!]) { notePaths(filter: { paths: $paths }) { content } }'
	const res = await page.request.post('/_system/graphql', { data: { query, variables: { paths: [taskPath(title)] } } })
	const body = await res.json()
	return body.data.notePaths[0].content as string
}

test.describe.configure({ mode: 'serial' })

test.describe('the done checkbox on a card', () => {
	const title = 'Review accessibility labels'

	test('checking it moves the card to the done column, stamps the date, and survives a reload', async ({ page }) => {
		await open(page)
		await expect(card(page, title).locator('[trip2gtasks_board_card_check]')).toHaveAttribute('aria-checked', 'false')

		await card(page, title).locator('[trip2gtasks_board_card_check]').click()

		await expect.poll(() => titlesIn(page, 'Done')).toContain(title)
		expect(await titlesIn(page, 'Inbox')).not.toContain(title)
		await expect(card(page, title).locator('[trip2gtasks_board_card_check]')).toHaveAttribute('aria-checked', 'true')
		await expect(board(page).locator('[trip2gtasks_board_task]')).toHaveCount(0)

		await reload(page)
		expect(await titlesIn(page, 'Done')).toContain(title)
		await expect(card(page, title).locator('[trip2gtasks_board_card_check]')).toHaveAttribute('aria-checked', 'true')

		const content = await note(page, title)
		expect(content).toMatch(/^status: "?Done"?$/m)
		expect(content).toMatch(/^done: "?\d{4}-\d{2}-\d{2}"?$/m)
	})

	test('unchecking it returns the card to the first column and removes the date', async ({ page }) => {
		await open(page)

		await card(page, title).locator('[trip2gtasks_board_card_check]').click()

		await expect.poll(() => titlesIn(page, 'Inbox')).toContain(title)
		expect(await titlesIn(page, 'Done')).not.toContain(title)

		await reload(page)
		expect(await titlesIn(page, 'Inbox')).toContain(title)
		await expect(card(page, title).locator('[trip2gtasks_board_card_check]')).toHaveAttribute('aria-checked', 'false')
		expect(await note(page, title)).not.toMatch(/^done:/m)
	})

	test('a checked card in a done column is checked from the start', async ({ page }) => {
		await open(page)

		await expect(card(page, 'Implement push notifications').locator('[trip2gtasks_board_card_check]')).toHaveAttribute('aria-checked', 'true')
	})
})

test.describe('the edit-card modal', () => {
	const title = 'Offline mode for the task list'
	const editor = (page: Page) => board(page).locator('[trip2gtasks_board_editor]')

	async function openEditor(page: Page, cardTitle = title) {
		await card(page, cardTitle).locator('[trip2gtasks_board_card_edit]').click()
		await expect(editor(page)).toBeVisible()
	}

	test('shows what the note holds', async ({ page }) => {
		await open(page)
		await openEditor(page)

		await expect(editor(page).locator('[trip2gtasks_board_editor_title]')).toHaveValue(title)
		await expect(editor(page).locator('[trip2gtasks_board_editor_status]').getByText('In progress', { exact: true })).toBeVisible()
		await expect(editor(page).locator('[trip2gtasks_board_editor_due]')).toHaveValue('2027-02-10')
		await expect(editor(page).locator('[trip2gtasks_board_editor_blocked]')).toHaveValue('')
		await expect(editor(page).locator('[trip2gtasks_board_editor_owner_check]').filter({ hasText: 'Tom' })).toHaveAttribute('aria-checked', 'true')
		await expect(editor(page).locator('[trip2gtasks_board_editor_description] [mol_textarea_edit]')).toHaveValue(/Details are kept in the task note\./)
	})

	test('the title is focused on open, so Escape closes it at once', async ({ page }) => {
		await open(page)
		await openEditor(page)
		await expect(editor(page).locator('[trip2gtasks_board_editor_title]')).toBeFocused()

		await page.keyboard.press('Escape')

		await expect(editor(page)).toHaveCount(0)
	})

	test('a click on the empty part of the sheet keeps Escape working', async ({ page }) => {
		await open(page)
		await openEditor(page)

		await editor(page).locator('[trip2gtasks_board_editor_head]').click()
		await page.keyboard.press('Escape')

		await expect(editor(page)).toHaveCount(0)
	})

	test('Escape and the cancel button close it without saving', async ({ page }) => {
		await open(page)
		await openEditor(page)
		await type(editor(page).locator('[trip2gtasks_board_editor_title]'), 'Never saved')

		await editor(page).locator('[trip2gtasks_board_editor_title]').press('Escape')
		await expect(editor(page)).toHaveCount(0)

		await openEditor(page)
		await expect(editor(page).locator('[trip2gtasks_board_editor_title]')).toHaveValue(title)
		await editor(page).locator('[trip2gtasks_board_editor_cancel]').click()
		await expect(editor(page)).toHaveCount(0)
		expect(await note(page, title)).not.toContain('Never saved')
	})

	test('saves every field into the note and shows it after a reload', async ({ page }) => {
		await open(page)
		await openEditor(page)

		await type(editor(page).locator('[trip2gtasks_board_editor_title]'), 'Offline mode for tasks')
		await editor(page).locator('[trip2gtasks_board_editor_status]').click()
		await board(page).locator('[mol_select_option_row]').getByText('Blocked', { exact: true }).click()
		await editor(page).locator('[trip2gtasks_board_editor_owner_check]').filter({ hasText: 'Priya' }).click()
		await type(editor(page).locator('[trip2gtasks_board_editor_due]'), '2027-03-15')
		await type(editor(page).locator('[trip2gtasks_board_editor_blocked]'), 'needs the sync design')
		await editor(page).locator('[trip2gtasks_board_editor_priority]').getByText('High', { exact: true }).click()
		await type(editor(page).locator('[trip2gtasks_board_editor_description] [mol_textarea_edit]'), '# Offline mode')
		await page.keyboard.press('Enter')
		await page.keyboard.press('Enter')
		await page.keyboard.type('Cache the list, sync on reconnect.')
		await editor(page).locator('[trip2gtasks_board_editor_save]').click()

		await expect(editor(page)).toHaveCount(0)
		await expect.poll(() => titlesIn(page, 'Blocked')).toContain('Offline mode for tasks')

		await reload(page)
		const saved = card(page, 'Offline mode for tasks')
		await expect(saved).toHaveCount(1)
		await expect(saved).toContainText('needs the sync design')
		await expect(saved).toContainText('2027-03-15')
		await expect(saved).toContainText('Priya')
		expect(await titlesIn(page, 'Blocked')).toContain('Offline mode for tasks')

		const content = await note(page, title)
		expect(content).toMatch(/^title: "?Offline mode for tasks"?$/m)
		expect(content).toMatch(/^status: "?Blocked"?$/m)
		expect(content).toMatch(/^priority: "?high"?$/m)
		expect(content).toMatch(/^blocked: "?needs the sync design"?$/m)
		expect(content).toMatch(/owner:\s*(\n\s*- |\[)/)
		expect(content).toContain('Cache the list, sync on reconnect.')
		expect(content).toContain('type: task')

		await openEditor(page, 'Offline mode for tasks')
		await expect(editor(page).locator('[trip2gtasks_board_editor_description] [mol_textarea_edit]')).toHaveValue(/Cache the list, sync on reconnect\./)
	})

	test('emptying a field removes its key, and a person can be added by name', async ({ page }) => {
		await open(page)
		await openEditor(page, 'Offline mode for tasks')

		await type(editor(page).locator('[trip2gtasks_board_editor_blocked]'), '')
		await type(editor(page).locator('[trip2gtasks_board_editor_due]'), '')
		await type(editor(page).locator('[trip2gtasks_board_editor_owner_new]'), 'Zoe')
		await editor(page).locator('[trip2gtasks_board_editor_owner_new]').press('Enter')
		await editor(page).locator('[trip2gtasks_board_editor_save]').click()
		await expect(editor(page)).toHaveCount(0)

		await expect.poll(async () => (await note(page, title)).includes('Zoe')).toBe(true)
		const content = await note(page, title)
		expect(content).not.toMatch(/^blocked:/m)
		expect(content).not.toMatch(/^due:/m)
		expect(content).toContain('Zoe')
	})

	test('Save takes the click while the focused description lies under it', async ({ page }) => {
		await open(page)
		await openEditor(page, 'Connect the payments provider')

		await editor(page).locator('[trip2gtasks_board_editor_description] [mol_textarea_edit]').click()
		await page.keyboard.press('Control+End')
		await page.keyboard.type('Sandbox keys first.\n\n\n\n\n\n\n\nThen the live ones.')

		const hit = await editor(page).locator('[trip2gtasks_board_editor_sheet]').evaluate(sheet => {
			const description = sheet.querySelector('[trip2gtasks_board_editor_description]')!
			const actions = sheet.querySelector('[trip2gtasks_board_editor_actions]')!
			const save = sheet.querySelector('[trip2gtasks_board_editor_save]')!
			sheet.scrollTop += description.getBoundingClientRect().top - actions.getBoundingClientRect().top + 40
			const area = description.getBoundingClientRect()
			const button = save.getBoundingClientRect()
			const middle = button.top + button.height / 2
			const top = document.elementFromPoint(button.left + button.width / 2, middle)
			return { focused: description.contains(document.activeElement), under: area.top < middle && area.bottom > middle, save: save.contains(top) }
		})
		expect(hit).toEqual({ focused: true, under: true, save: true })

		await editor(page).locator('[trip2gtasks_board_editor_save]').click()
		await expect(editor(page)).toHaveCount(0)
		await expect.poll(async () => (await note(page, 'Connect the payments provider')).includes('Sandbox keys first.')).toBe(true)
	})

	test('tags and a person typed without Enter are saved by Save, one per comma', async ({ page }) => {
		const cardTitle = 'Connect the payments provider'
		await open(page)
		await openEditor(page, cardTitle)

		await editor(page).locator('[trip2gtasks_board_editor_tag_check]').filter({ hasText: 'Design' }).click()
		await editor(page).locator('[trip2gtasks_board_editor_tag_new]').pressSequentially('urgent, client')
		await editor(page).locator('[trip2gtasks_board_editor_owner_new]').pressSequentially('Zoe')
		await editor(page).locator('[trip2gtasks_board_editor_save]').click()
		await expect(editor(page)).toHaveCount(0)

		await expect.poll(async () => (await note(page, cardTitle)).includes('[[client]]')).toBe(true)
		const content = await note(page, cardTitle)
		expect(content).toContain('[[Design]]')
		expect(content).toContain('[[urgent]]')
		expect(content).not.toContain('urgent, client')
		expect(content).toContain('Zoe')

		await reload(page)
		await expect(card(page, cardTitle).locator('[trip2gtasks_board_tag_mark]')).toHaveText(['Design', 'urgent', 'client'])
	})

	test('a tag name that cannot be a note keeps the window open and says why', async ({ page }) => {
		await open(page)
		await openEditor(page, 'Connect the payments provider')

		await editor(page).locator('[trip2gtasks_board_editor_tag_new]').pressSequentially('a/b')
		await editor(page).locator('[trip2gtasks_board_editor_save]').click()

		await expect(editor(page).locator('[trip2gtasks_board_editor_error]')).toContainText('A tag name cannot hold')
		await expect(editor(page).locator('[trip2gtasks_board_editor_error]')).toBeInViewport()
		expect(await note(page, 'Connect the payments provider')).not.toContain('a/b')
	})

	test('Escape closes the task window opened by a click on the card', async ({ page }) => {
		await open(page)

		await card(page, 'Connect the payments provider').locator('[trip2gtasks_board_card_title]').click()
		await expect(board(page).locator('[trip2gtasks_board_task]')).toBeVisible()
		await expect(board(page).locator('[trip2gtasks_board_task_sheet]')).toBeFocused()
		await page.keyboard.press('Escape')

		await expect(board(page).locator('[trip2gtasks_board_task]')).toHaveCount(0)
	})

	test('the edit button of the card also exists in the open task page', async ({ page }) => {
		await open(page)

		await card(page, 'Add the dark theme').click()
		await board(page).locator('[trip2gtasks_board_task_edit]').click()

		await expect(editor(page)).toBeVisible()
		await expect(editor(page).locator('[trip2gtasks_board_editor_title]')).toHaveValue('Add the dark theme')
	})
})

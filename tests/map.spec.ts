import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test.use({ channel: 'chromium' })

for (const legacy of [false, true]) {
	test(legacy ? 'older query still shows all tasks' : 'map links prerequisites to dependents and opens the board modal', async ({ page }) => {
		const config = { root: '$trip2gtasks_board', title: 'Launch', path: 'Launch.md', editable: false, meta: { points: false } }
		const html = readFileSync('_layouts/tasks.html', 'utf8').replace(/{{ json.*? }}/, JSON.stringify(config)).replace(/{{.*?}}/g, '')
		const result = JSON.parse(readFileSync('tests/queries/dependencies.expected.json', 'utf8'))
		if (legacy) for (const card of result.tasks) {
			delete card.task_id
			delete card.depends_on
		}
		await page.route('**/*', route => {
			const url = route.request().url()
			if (url.endsWith('tasks.js')) return route.fulfill({ path: 'dist/tasks.js', contentType: 'application/javascript' })
			if (url.endsWith('graphql')) {
				const data = { noteQuery: { __typename: 'NoteQueryPayload', result }, note: { html: '<p>Sample description</p>' } }
				return route.fulfill({ json: { data } })
			}
			return route.fulfill({ body: html, contentType: 'text/html' })
		})
		await page.goto('http://localhost/board')
		const board = page.frameLocator('#tasks-frame')
		const toggle = board.locator('[trip2gtasks_board_map_toggle]')
		await toggle.click()
		const rows = board.locator('[trip2gtasks_board_map_row]')
		await expect(rows).toHaveCount(4)
		if (legacy) {
			await expect(rows.locator('[trip2gtasks_board_map_node]')).toHaveCount(4)
			return
		}
		const review = rows.nth(1)
		const source = review.locator('[trip2gtasks_board_sources] [trip2gtasks_board_map_node]')
		await expect(source).toContainText('Draft')
		await expect(source).toHaveAttribute('data-state', 'done')
		await expect(review.locator('[trip2gtasks_board_target]')).toContainText('In progress')
		await expect(review.locator('[trip2gtasks_board_target]')).not.toContainText('Waiting')
		const destination = review.locator('[trip2gtasks_board_destinations]')
		await expect(destination).toContainText('Publish')
		await expect(destination).toContainText('Awaiting approval · Waiting for · Review · Unresolved · missing')
		await expect.poll(() => source.evaluate(el => getComputedStyle(el, '::after').content)).toContain('→')
		await source.click()
		await expect(page).toHaveURL(/view=map&task=Draft.md/)
		await expect(board.getByText('Sample description')).toBeVisible()
		await page.goBack()
		await expect(page).toHaveURL(/view=map$/)
		await page.setViewportSize({ width: 390, height: 800 })
		await expect.poll(() => source.evaluate(el => getComputedStyle(el, '::after').content)).toContain('↓')
		await toggle.click()
		await expect(board.locator('[trip2gtasks_board_column]').first()).toBeVisible()
	})
}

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
		const nodes = board.locator('[trip2gtasks_board_map_node]')
		const edges = board.locator('[trip2gtasks_board_map_edge]')
		await expect(nodes).toHaveCount(4)
		if (legacy) {
			await expect(edges).toHaveCount(0)
			return
		}
		const card = (name: string) => nodes.filter({ has: board.getByText(name, { exact: true }) })
		const draft = card('Draft')
		const review = card('Review')
		const x = (node: typeof nodes) => node.evaluate(el => el.getBoundingClientRect().left)
		const forward = board.locator('[data-from="Draft.md"][data-to="Review.md"]')
		await expect(forward).toHaveAttribute('d', /^M/)
		await expect(edges).toHaveCount(2)
		await expect(draft).toHaveAttribute('data-state', 'done')
		await expect(review).toContainText('In progress')
		await expect(review).not.toContainText('Waiting')
		await expect(card('Publish')).toContainText('Awaiting approval · Waiting for · Review · Unresolved · missing')
		expect(await x(draft)).toBeLessThan(await x(review))
		await draft.click()
		await expect(page).toHaveURL(/view=map&task=Draft.md/)
		await expect(board.getByText('Sample description')).toBeVisible()
		await page.goBack()
		await expect(draft).toBeFocused()
		await page.keyboard.press('Tab')
		await expect(review).toBeFocused()
		for (const key of ['Enter', 'Space']) {
			await page.keyboard.press(key)
			await expect(page).toHaveURL(/task=Review.md/)
			await expect(board.locator('[trip2gtasks_board_task_sheet]')).toBeFocused()
			await page.keyboard.press('Escape')
			await expect(review).toBeFocused()
		}
		await page.setViewportSize({ width: 390, height: 800 })
		await expect.poll(() => x(review)).toBeLessThan(160)
		expect(await x(draft)).toBeLessThan(await x(review))
		expect(await nodes.evaluateAll(els => els.every(el => el.getBoundingClientRect().right <= innerWidth))).toBe(true)

		const [first, second, third, fourth] = result.tasks
		first.status = 'Planned'
		second.status = 'Done'
		const order = () => board.locator('[trip2gtasks_board_node_title]').allTextContents()
		const titles = await order()
		await page.reload()
		await expect(review).toHaveAttribute('data-state', 'done')
		await expect(draft).toHaveAttribute('data-state', 'active')
		await expect(card('Publish')).not.toContainText('Waiting for')
		await expect(forward).toHaveAttribute('d', /^M/)
		expect(await x(draft)).toBeGreaterThan(await x(review))
		expect(await order()).toEqual(titles)

		first.depends_on = ['review']
		third.disposition = 'cancelled'
		fourth.status = 'cancelled'
		await page.reload()
		await expect(nodes).toHaveCount(3)
		await expect(card('Archive')).toContainText('cancelled')
		await expect(card('Publish')).toHaveCount(0)
		await expect(review).toHaveAttribute('data-state', 'done')
		await expect(draft).toContainText('Dependency cycle')
		await expect(forward).toHaveAttribute('d', /^M/)
		await expect(board.locator('[data-from="Review.md"][data-to="Draft.md"]')).toHaveAttribute('d', /^M/)
		expect(await x(draft)).toBeGreaterThan(await x(review))
		await toggle.click()
		await expect(board.locator('[trip2gtasks_board_column]').first()).toBeVisible()
	})
}

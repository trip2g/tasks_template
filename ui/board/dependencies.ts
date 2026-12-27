namespace $ {

	type Task = {
		path: string
		task_id?: string
		depends_on?: string[] | string
		status: string
		disposition: string
	}

	export function $trip2gtasks_board_dependencies(cards: Task[], finished: string[]) {
		const ids = new Map<string, string | null>()
		const nodes = new Map(cards.map(card => [card.path, {
			before: new Set<string>(),
			after: new Set<string>(),
			unknown: new Set<string>(),
			done: finished.includes(card.status) || card.disposition === 'completed',
			cycle: false,
		}]))

		for (const card of cards) {
			const id = String(card.task_id ?? '').trim()
			if (id) ids.set(id, ids.has(id) ? null : card.path)
		}

		for (const card of cards) {
			const node = nodes.get(card.path)!
			const refs = card.depends_on ?? []
			for (const value of Array.isArray(refs) ? refs : [refs]) {
				const id = String(value).trim()
				if (!id) continue
				const path = ids.get(id)
				if (!path) node.unknown.add(id)
				else {
					node.before.add(path)
					nodes.get(path)!.after.add(card.path)
				}
			}
		}

		const visited = new Set<string>()
		const order: string[] = []
		for (const root of nodes.keys()) {
			const stack = [{ path: root, returning: false }]
			while (stack.length) {
				const { path, returning } = stack.pop()!
				if (returning) order.push(path)
				else if (!visited.has(path)) {
					visited.add(path)
					stack.push({ path, returning: true })
					for (const next of nodes.get(path)!.after) stack.push({ path: next, returning: false })
				}
			}
		}

		for (const root of order.reverse()) {
			const component: string[] = []
			const stack = [root]
			while (stack.length) {
				const path = stack.pop()!
				if (!visited.delete(path)) continue
				component.push(path)
				for (const parent of nodes.get(path)!.before) stack.push(parent)
			}
			for (const path of component) {
				const node = nodes.get(path)!
				node.cycle = component.length > 1 || node.before.has(path)
			}
		}
		return nodes
	}

}

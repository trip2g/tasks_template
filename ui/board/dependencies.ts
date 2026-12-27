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
		const links = new $mol_graph<string, true>()
		const nodes = new Map(cards.map(card => [card.path, {
			before: [] as string[],
			after: [] as string[],
			unknown: new Set<string>(),
			done: finished.includes(card.status) || card.disposition === 'completed',
			cycle: false,
			x: 0,
		}]))

		for (const card of cards) {
			links.nodes.add(card.path)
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
				else links.link(path, card.path, true)
			}
		}

		for (const [path, node] of nodes) {
			node.before = [...links.edges_in.get(path)?.keys() ?? []].sort()
			node.after = [...links.edges_out.get(path)?.keys() ?? []].sort()
			node.x = node.done ? 0 : 1
		}

		for (let step = 0; step < 8; step++) {
			const positions = new Map<string, number>()
			for (const [path, node] of nodes) {
				const neighbours = [...node.before, ...node.after]
				if (!neighbours.length) continue
				const center = neighbours.reduce((sum, neighbour) => sum + nodes.get(neighbour)!.x, 0) / neighbours.length
				positions.set(path, (2 * Number(!node.done) + center) / 3)
			}
			for (const [path, x] of positions) nodes.get(path)!.x = x
		}

		const visited = new Set<string>()
		const order: string[] = []
		for (const root of [...links.roots.sort(), ...[...links.nodes].sort()]) {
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
				node.cycle = component.length > 1 || node.before.includes(path)
			}
		}
		return new Map(order.map(path => [path, nodes.get(path)!]))
	}

}

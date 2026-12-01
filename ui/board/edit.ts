namespace $ {

	export type $trip2gtasks_board_facts = {
		title: string
		status: string
		owners: string[]
		due: string
		blocked: string
		priority: string
	}

	export type $trip2gtasks_board_meta_change = {
		set: Record<string, unknown>
		unset: string[]
	}

	export function $trip2gtasks_board_edit_meta(before: $trip2gtasks_board_facts, after: $trip2gtasks_board_facts, done: string, today: string): $trip2gtasks_board_meta_change {
		const set: Record<string, unknown> = {}
		const unset: string[] = []

		const put = (key: string, value: unknown, empty: boolean) => {
			if (empty) unset.push(key)
			else set[key] = value
		}

		const title = after.title.trim()
		if (title && title !== before.title) set.title = title

		if (after.owners.join('\n') !== before.owners.join('\n')) {
			put('owner', after.owners.length === 1 ? after.owners[0] : after.owners, after.owners.length === 0)
		}

		if (after.due.trim() !== before.due) put('due', after.due.trim(), !after.due.trim())
		if (after.blocked.trim() !== before.blocked) put('blocked', after.blocked.trim(), !after.blocked.trim())
		if (after.priority.trim() !== before.priority) put('priority', after.priority.trim(), !after.priority.trim())

		if (after.status !== before.status) {
			const moved = $trip2gtasks_board_status_meta(before.status, after.status, done, today)
			Object.assign(set, moved.set)
			unset.push(...moved.unset)
		}

		return { set, unset }
	}

	export function $trip2gtasks_board_edit_empty(change: $trip2gtasks_board_meta_change) {
		return Object.keys(change.set).length === 0 && change.unset.length === 0
	}

	export function $trip2gtasks_board_done_toggle(status: string, finished: string[], done: string, columns: string[]) {
		if (!finished.includes(status)) return done
		return columns.find(column => !finished.includes(column)) ?? status
	}

	export function $trip2gtasks_board_owner_hue(owner: string, buckets: number) {
		let hash = 0
		for (const char of owner) hash = (hash * 31 + char.codePointAt(0)!) >>> 0
		return hash % buckets
	}

}

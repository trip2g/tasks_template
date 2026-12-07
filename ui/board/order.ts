namespace $ {

	export type $trip2gtasks_board_level = 'high' | 'medium' | 'low'

	export function $trip2gtasks_board_order_key(path: string) {
		return path.replace(/\.md$/, '')
	}

	function number_of(value: unknown) {
		return typeof value === 'number' && Number.isFinite(value) ? value : null
	}

	function is_map(order: unknown): order is Record<string, unknown> {
		return Boolean(order) && typeof order === 'object' && !Array.isArray(order)
	}

	export function $trip2gtasks_board_order_on(order: unknown, board: string) {
		if (is_map(order)) return Object.prototype.hasOwnProperty.call(order, board) ? number_of(order[board]) : null
		return number_of(order)
	}

	export function $trip2gtasks_board_order_with(order: unknown, board: string, place: number, elsewhere: string[] = []): Record<string, unknown> {
		if (is_map(order)) return { ...order, [board]: place }
		const legacy = number_of(order)
		const kept = legacy === null ? [] : elsewhere.map(key => [key, legacy])
		return { ...Object.fromEntries(kept), [board]: place }
	}

	export function $trip2gtasks_board_level_of(place: number, of: number): $trip2gtasks_board_level {
		if (place - 1 < of / 3) return 'high'
		if (place - 1 >= 2 * of / 3) return 'low'
		return 'medium'
	}

}

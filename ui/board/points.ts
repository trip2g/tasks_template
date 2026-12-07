namespace $ {

	export const $trip2gtasks_board_points_default = [0, 1, 2, 3, 5, 8]

	export function $trip2gtasks_board_points_scale(given: unknown): number[] {
		if (!Array.isArray(given) || given.length === 0) return $trip2gtasks_board_points_default
		const valid = given.every((value, index) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && (index === 0 || value > given[index - 1]))
		return valid ? given as number[] : $trip2gtasks_board_points_default
	}

	export function $trip2gtasks_board_points_enabled(meta: Record<string, unknown>) {
		if (!Object.hasOwn(meta, 'points')) return true
		return meta.points !== null && meta.points !== false
	}

	export function $trip2gtasks_board_done_split<Card>(cards: Card[], finished_on: (card: Card) => string, today: string, days: number, limit: number) {
		const dated = (card: Card) => {
			const date = finished_on(card)
			return Boolean(date) && $trip2gtasks_env_days_between(date, today) <= days
		}
		const newest = cards.filter(dated).sort((a, b) => finished_on(b).localeCompare(finished_on(a))).slice(0, limit)
		return { recent: cards.filter(card => newest.includes(card)), older: cards.filter(card => !newest.includes(card)) }
	}

	export function $trip2gtasks_board_points_value(raw: string | undefined): number | null {
		const text = (raw ?? '').trim()
		if (!/^\d+(\.\d+)?$/.test(text)) return null
		return Number(text)
	}

	export function $trip2gtasks_board_points_sum(cards: { points?: string }[]) {
		return cards.reduce((sum, card) => sum + ($trip2gtasks_board_points_value(card.points) ?? 0), 0)
	}

	export type $trip2gtasks_board_iteration = {
		start: string
		points: number
	}

	export type $trip2gtasks_board_velocity_report = {
		velocity: number
		iterations: $trip2gtasks_board_iteration[]
		unestimated: number
	}

	export type $trip2gtasks_board_velocity_input = {
		cards: { status: string, done: string, points?: string }[]
		finished: string[]
		today: string
		days: number
		window: number
		history: number
	}

	const monday = Date.UTC(1970, 0, 5)
	const day_ms = 24 * 60 * 60 * 1000

	function day_number(date: string) {
		return Math.floor((Date.parse(date + 'T00:00:00Z') - monday) / day_ms)
	}

	function date_of(day: number) {
		return new Date(monday + day * day_ms).toISOString().slice(0, 10)
	}

	export function $trip2gtasks_board_velocity(input: $trip2gtasks_board_velocity_input): $trip2gtasks_board_velocity_report {
		const current = Math.floor(day_number(input.today) / input.days)
		const shown = Math.max(input.history, input.window)

		const sums = Array.from({ length: shown }, () => 0)
		const unestimated = Array.from({ length: shown }, () => 0)

		for (const card of input.cards) {
			if (!input.finished.includes(card.status)) continue
			if (!/^\d{4}-\d{2}-\d{2}$/.test(card.done)) continue

			const ago = current - Math.floor(day_number(card.done) / input.days)
			if (ago < 1 || ago > shown) continue

			const points = $trip2gtasks_board_points_value(card.points)
			if (points === null) unestimated[ago - 1] += 1
			else sums[ago - 1] += points
		}

		const recent = sums.slice(0, input.window)
		const velocity = Math.round(recent.reduce((a, b) => a + b, 0) / input.window * 100) / 100

		const iterations = sums.slice(0, input.history).map((points, index) => ({
			start: date_of((current - index - 1) * input.days),
			points,
		})).reverse()

		return {
			velocity,
			iterations,
			unestimated: unestimated.slice(0, input.window).reduce((a, b) => a + b, 0),
		}
	}

}

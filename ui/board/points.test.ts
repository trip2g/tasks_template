namespace $ {

	const done = (date: string, points: string, status = 'Done') => ({ status, done: date, points })
	const report = (cards: { status: string, done: string, points?: string }[], extra: Partial<$trip2gtasks_board_velocity_input> = {}) => $trip2gtasks_board_velocity({
		cards,
		finished: ['Done'],
		today: '2026-12-03',
		days: 7,
		window: 3,
		history: 8,
		...extra,
	})

	$mol_test({
		'done keeps the newest few in view and folds the rest'() {
			const cards = [{ d: '2026-11-20' }, { d: '2026-11-28' }, { d: '' }, { d: '2026-11-25' }, { d: '2026-10-01' }]
			const split = $trip2gtasks_board_done_split(cards, card => card.d, '2026-11-30', 14, 2)
			$mol_assert_equal(split.recent.map(card => card.d), ['2026-11-28', '2026-11-25'])
			$mol_assert_equal(split.older.map(card => card.d), ['2026-11-20', '', '2026-10-01'])
		},

		'points are on unless the board sets them to null or false'() {
			$mol_assert_equal($trip2gtasks_board_points_enabled({}), true)
			$mol_assert_equal($trip2gtasks_board_points_enabled({ points: [1, 2, 4] }), true)
			$mol_assert_equal($trip2gtasks_board_points_enabled({ points: null }), false)
			$mol_assert_equal($trip2gtasks_board_points_enabled({ points: false }), false)
		},


		'a board without points gets 0, 1, 2, 3, 5, 8'() {
			$mol_assert_equal($trip2gtasks_board_points_scale(undefined), [0, 1, 2, 3, 5, 8])
		},

		'a board lists its own points'() {
			$mol_assert_equal($trip2gtasks_board_points_scale([1, 2, 4, 8]), [1, 2, 4, 8])
		},

		'points that are unsorted, repeated, negative or not numbers fall back to the default'() {
			$mol_assert_equal($trip2gtasks_board_points_scale([3, 1]), [0, 1, 2, 3, 5, 8])
			$mol_assert_equal($trip2gtasks_board_points_scale([1, 1, 2]), [0, 1, 2, 3, 5, 8])
			$mol_assert_equal($trip2gtasks_board_points_scale([-1, 2]), [0, 1, 2, 3, 5, 8])
			$mol_assert_equal($trip2gtasks_board_points_scale(['1', '2']), [0, 1, 2, 3, 5, 8])
		},

		'an empty or non-numeric value is no estimate, a number outside the list still counts'() {
			$mol_assert_equal($trip2gtasks_board_points_value(''), null)
			$mol_assert_equal($trip2gtasks_board_points_value('big'), null)
			$mol_assert_equal($trip2gtasks_board_points_value('13'), 13)
			$mol_assert_equal($trip2gtasks_board_points_sum([{ points: '3' }, { points: '' }, { points: '13' }, {}]), 16)
		},

		'iterations start on Monday and the current one does not count'() {
			const result = report([done('2026-11-30', '5'), done('2026-11-29', '3'), done('2026-11-23', '2')])
			$mol_assert_equal(result.iterations.slice(-2), [{ start: '2026-11-16', points: 0 }, { start: '2026-11-23', points: 5 }])
		},

		'velocity is the average over the last complete iterations, to two decimals'() {
			const result = report([done('2026-11-24', '5'), done('2026-11-17', '3'), done('2026-11-10', '1'), done('2026-11-03', '8')])
			$mol_assert_equal(result.velocity, 3)
			$mol_assert_equal(report([done('2026-11-24', '5')]).velocity, 1.67)
			$mol_assert_equal(result.iterations.length, 8)
		},

		'unestimated done tasks are counted apart, open and undated ones not at all'() {
			const result = report([done('2026-11-24', ''), done('2026-11-24', '2'), done('2026-11-24', '8', 'Planned'), done('', '5')])
			$mol_assert_equal(result.unestimated, 1)
			$mol_assert_equal(result.velocity, 0.67)
		},

		'a two-week iteration and a one-iteration window'() {
			const result = report([done('2026-11-20', '8')], { days: 14, window: 1, history: 2 })
			$mol_assert_equal(result, { velocity: 8, iterations: [{ start: '2026-10-26', points: 0 }, { start: '2026-11-09', points: 8 }], unestimated: 0 })
		},

	})

}

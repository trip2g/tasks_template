namespace $ {

	$mol_test({

		'the key of a board is its path without .md'() {
			$mol_assert_equal($trip2gtasks_board_order_key('boards/Website.md'), 'boards/Website')
		},

		'a map gives each board its own place'() {
			const order = { 'boards/Website': 20, 'boards/All tasks': 70 }
			$mol_assert_equal($trip2gtasks_board_order_on(order, 'boards/Website'), 20)
			$mol_assert_equal($trip2gtasks_board_order_on(order, 'boards/All tasks'), 70)
		},

		'a board missing from the map has no place'() {
			$mol_assert_equal($trip2gtasks_board_order_on({ 'boards/Website': 20 }, 'boards/Renamed'), null)
		},

		'a legacy number is the place on every board'() {
			$mol_assert_equal($trip2gtasks_board_order_on(30, 'boards/Website'), 30)
			$mol_assert_equal($trip2gtasks_board_order_on(30, 'boards/Other'), 30)
		},

		'no order, text or a list is no place'() {
			$mol_assert_equal($trip2gtasks_board_order_on(undefined, 'boards/Website'), null)
			$mol_assert_equal($trip2gtasks_board_order_on('20', 'boards/Website'), null)
			$mol_assert_equal($trip2gtasks_board_order_on([20], 'boards/Website'), null)
			$mol_assert_equal($trip2gtasks_board_order_on({ 'boards/Website': 'first' }, 'boards/Website'), null)
		},

		'writing a place keeps the other boards'() {
			const order = { 'boards/Website': 20, 'boards/All tasks': 70 }
			$mol_assert_equal($trip2gtasks_board_order_with(order, 'boards/Website', 10), { 'boards/Website': 10, 'boards/All tasks': 70 })
		},

		'writing a place over a legacy number keeps it on the boards it stands on'() {
			$mol_assert_equal($trip2gtasks_board_order_with(30, 'boards/Website', 10, ['boards/All tasks', 'boards/Website']), { 'boards/All tasks': 30, 'boards/Website': 10 })
		},

		'writing a place over no order starts a map'() {
			$mol_assert_equal($trip2gtasks_board_order_with(undefined, 'boards/Website', 10, ['boards/All tasks']), { 'boards/Website': 10 })
		},

		'one card is high'() {
			$mol_assert_equal($trip2gtasks_board_level_of(1, 1), 'high')
		},

		'two cards are high and medium'() {
			$mol_assert_equal([1, 2].map(place => $trip2gtasks_board_level_of(place, 2)), ['high', 'medium'])
		},

		'three cards are one in each third'() {
			$mol_assert_equal([1, 2, 3].map(place => $trip2gtasks_board_level_of(place, 3)), ['high', 'medium', 'low'])
		},

		'twelve cards split four by four'() {
			const levels = [...Array(12).keys()].map(index => $trip2gtasks_board_level_of(index + 1, 12))
			$mol_assert_equal(levels, [...Array(4).fill('high'), ...Array(4).fill('medium'), ...Array(4).fill('low')])
		},

	})

}

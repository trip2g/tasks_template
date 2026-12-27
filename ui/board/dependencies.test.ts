namespace $ {

	const task = (path: string, depends_on: string[] | string = [], status = 'Open') => ({
		path, task_id: path, depends_on, status, disposition: 'active',
	})

	$mol_test({

		'one edge per prerequisite, even for repeated IDs'() {
			const graph = $trip2gtasks_board_dependencies([task('A', [], 'Sent'), task('B', ['A', 'A']), task('C')], ['Sent'])
			$mol_assert_equal([...graph.get('A')!.after], ['B'])
			$mol_assert_equal([...graph.get('B')!.before], ['A'])
			$mol_assert_equal(graph.get('A')!.done, true)
			$mol_assert_equal(graph.get('C')!.before.length, 0)
		},

		'ambiguous and missing references do not invent edges'() {
			const graph = $trip2gtasks_board_dependencies([task('A'), { ...task('B'), task_id: 'A' }, task('C', ['A', 'X'])], [])
			$mol_assert_equal([...graph.get('C')!.unknown], ['A', 'X'])
			$mol_assert_equal(graph.get('C')!.before.length, 0)
		},

		'status attracts nodes without reversing edges or changing their order'() {
			const cards = [task('A'), task('B', 'A', 'Sent'), task('C', 'B')]
			const initial = $trip2gtasks_board_dependencies(cards, ['Sent'])
			const repeated = $trip2gtasks_board_dependencies([...cards].reverse(), ['Sent'])
			$mol_assert_equal([...initial.keys()], [...repeated.keys()])
			const a = initial.get('A')!.x
			const b = initial.get('B')!.x
			$mol_assert_equal(0 < b && b < .5 && .5 < a && a < 1, true)
			$mol_assert_equal(a, repeated.get('A')!.x)
			cards[0].status = 'Sent'
			const updated = $trip2gtasks_board_dependencies(cards, ['Sent'])
			$mol_assert_equal([...initial.keys()], [...updated.keys()])
			$mol_assert_equal(updated.get('A')!.x < .5, true)
			$mol_assert_equal(updated.get('B')!.before, ['A'])
		},

		'only cycle members are marked, including self references and overlapping cycles'() {
			const cards = [task('A', ['B', 'C']), task('B', 'A'), task('C', 'B'), task('D', 'C'), task('E', 'E')]
			const graph = $trip2gtasks_board_dependencies(cards, [])
			$mol_assert_equal(cards.map(card => graph.get(card.path)!.cycle), [true, true, true, false, true])
		},

	})

}

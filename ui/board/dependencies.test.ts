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
			$mol_assert_equal(graph.get('C')!.before.size, 0)
		},

		'ambiguous and missing references do not invent edges'() {
			const graph = $trip2gtasks_board_dependencies([task('A'), { ...task('B'), task_id: 'A' }, task('C', ['A', 'X'])], [])
			$mol_assert_equal([...graph.get('C')!.unknown], ['A', 'X'])
			$mol_assert_equal(graph.get('C')!.before.size, 0)
		},

		'only cycle members are marked, including self references and overlapping cycles'() {
			const cards = [task('A', ['B', 'C']), task('B', 'A'), task('C', 'B'), task('D', 'C'), task('E', 'E')]
			const graph = $trip2gtasks_board_dependencies(cards, [])
			$mol_assert_equal([...graph.values()].map(node => node.cycle), [true, true, true, false, true])
		},

	})

}

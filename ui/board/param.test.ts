namespace $ {

	$mol_test({
		'a param is read from the search'() {
			$mol_assert_equal($trip2gtasks_board_param_from('?task=tasks%2Fa.md&owner=Leo', 'task'), 'tasks/a.md')
			$mol_assert_equal($trip2gtasks_board_param_from('', 'task'), '')
		},
		'a param is set and removed, others stay'() {
			$mol_assert_equal($trip2gtasks_board_param_search('?owner=Leo', 'task', 'tasks/a b.md'), '?owner=Leo&task=tasks%2Fa%20b.md')
			$mol_assert_equal($trip2gtasks_board_param_search('?owner=Leo&task=x', 'task', ''), '?owner=Leo')
			$mol_assert_equal($trip2gtasks_board_param_search('?task=x', 'task', ''), '')
		},
	})

}

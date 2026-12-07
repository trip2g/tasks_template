namespace $ {

	const before: $trip2gtasks_board_facts = { title: 'Ship it', status: 'Planned', owners: ['Leo'], tags: [], due: '2026-12-01', blocked: '', priority: '' }

	$mol_test({
		'tags are written as links, and an emptied list removes the key'() {
			$mol_assert_equal($trip2gtasks_board_edit_meta(before, { ...before, tags: ['Design', 'Bug'] }, 'Done', 'x').set, { task_tags: ['[[Design]]', '[[Bug]]'] })
			$mol_assert_equal($trip2gtasks_board_edit_meta({ ...before, tags: ['Design'] }, { ...before, tags: [] }, 'Done', 'x').unset, ['task_tags'])
		},
		'names typed into a field are split at commas and join the list once'() {
			$mol_assert_equal($trip2gtasks_board_names_typed(' urgent, client ,,'), ['urgent', 'client'])
			$mol_assert_equal($trip2gtasks_board_names_typed('  '), [])
			$mol_assert_equal($trip2gtasks_board_names_add(['Design'], ['urgent', 'Design', 'urgent']), ['Design', 'urgent'])
		},
		'a tag name is checked, coloured and placed beside the other tags'() {
			$mol_assert_ok($trip2gtasks_board_tag_name_ok('Design'))
			$mol_assert_not($trip2gtasks_board_tag_name_ok('a/b'))
			$mol_assert_not($trip2gtasks_board_tag_name_ok('[[x]]'))
			$mol_assert_not($trip2gtasks_board_tag_name_ok('  '))
			$mol_assert_equal($trip2gtasks_board_tag_hue('Design', 'red', 8), 3)
			$mol_assert_equal($trip2gtasks_board_tag_hue('Design', '', 8), $trip2gtasks_board_owner_hue('Design', 8))
			$mol_assert_equal($trip2gtasks_board_tag_folder(['work/task_tags/Bug.md']), 'work/task_tags')
			$mol_assert_equal($trip2gtasks_board_tag_folder([]), 'task_tags')
			$mol_assert_equal($trip2gtasks_board_tag_note('task_tags', 'Design ').path, 'task_tags/Design.md')
		},


		'an untouched draft changes nothing'() {
			$mol_assert_ok($trip2gtasks_board_edit_empty($trip2gtasks_board_edit_meta(before, { ...before }, 'Done', '2026-11-28')))
		},

		'changed text fields are set, emptied ones are removed'() {
			const change = $trip2gtasks_board_edit_meta(
				{ ...before, blocked: 'waiting', priority: 'low' },
				{ ...before, title: ' Ship it now ', due: '', blocked: 'still waiting', priority: '' },
				'Done',
				'2026-11-28',
			)
			$mol_assert_equal(change, { set: { title: 'Ship it now', blocked: 'still waiting' }, unset: ['due', 'priority'] })
		},

		'one owner is written as a string, several as a list, none removes the key'() {
			$mol_assert_equal($trip2gtasks_board_edit_meta(before, { ...before, owners: ['Maya'] }, 'Done', 'x').set, { owner: 'Maya' })
			$mol_assert_equal($trip2gtasks_board_edit_meta(before, { ...before, owners: ['Leo', 'Maya'] }, 'Done', 'x').set, { owner: ['Leo', 'Maya'] })
			$mol_assert_equal($trip2gtasks_board_edit_meta(before, { ...before, owners: [] }, 'Done', 'x').unset, ['owner'])
		},

		'a status into the done column stamps the date, out of it removes it'() {
			$mol_assert_equal($trip2gtasks_board_edit_meta(before, { ...before, status: 'Done' }, 'Done', '2026-11-28').set, { status: 'Done', done: '2026-11-28' })
			$mol_assert_equal($trip2gtasks_board_edit_meta({ ...before, status: 'Done' }, { ...before, status: 'Planned' }, 'Done', 'x'), { set: { status: 'Planned' }, unset: ['done'] })
		},

		'the done checkbox goes to the done column, and back to the first open one'() {
			const columns = ['Inbox', 'Planned', 'Done']
			$mol_assert_equal($trip2gtasks_board_done_toggle('Planned', ['Done'], 'Done', columns), 'Done')
			$mol_assert_equal($trip2gtasks_board_done_toggle('Done', ['Done'], 'Done', columns), 'Inbox')
		},

		'an owner always gets the same hue bucket'() {
			$mol_assert_equal($trip2gtasks_board_owner_hue('Leo', 8), $trip2gtasks_board_owner_hue('Leo', 8))
			$mol_assert_ok($trip2gtasks_board_owner_hue('Maya', 8) < 8)
		},

	})

}

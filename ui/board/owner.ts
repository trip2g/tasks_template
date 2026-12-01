namespace $ {

	export function $trip2gtasks_board_owner_from(search: string) {
		return $trip2gtasks_board_param_from(search, 'owner')
	}

	export function $trip2gtasks_board_owner_search(search: string, owner: string) {
		return $trip2gtasks_board_param_search(search, 'owner', owner)
	}

	export function $trip2gtasks_board_owner_toggle(current: string, picked: string) {
		return current === picked ? '' : picked
	}

}

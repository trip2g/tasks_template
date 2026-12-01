namespace $ {

	export function $trip2gtasks_board_param_from(search: string, name: string) {
		return new URLSearchParams(search).get(name) ?? ''
	}

	export function $trip2gtasks_board_param_search(search: string, name: string, value: string) {
		const params = new URLSearchParams(search)
		params.delete(name)
		if (value) params.append(name, value)
		const text = params.toString().replace(/\+/g, '%20')
		return text ? `?${text}` : ''
	}

}

namespace $ {

	export type $trip2gtasks_env_config = {
		path: string
		title: string
		editable: boolean
		meta: Record<string, unknown>
	}

	type $trip2gtasks_env_host = {
		__trip2gtasks?: $trip2gtasks_env_config
		__trip2g_settings?: { ui_lang?: string }
		location?: Location
	}

	function host() {
		try {
			return (globalThis.parent ?? globalThis) as unknown as $trip2gtasks_env_host
		} catch {
			return globalThis as unknown as $trip2gtasks_env_host
		}
	}

	export function $trip2gtasks_env_config(): $trip2gtasks_env_config {
		return host().__trip2gtasks ?? { path: '', title: '', editable: false, meta: {} }
	}

	export function $trip2gtasks_env_url(permalink: string) {
		return new URL(permalink, host().location?.href ?? $mol_dom_context.location.href).href
	}

	export function $trip2gtasks_env_search() {
		return host().location?.search ?? ''
	}

	export function $trip2gtasks_env_replace_search(search: string) {
		const target = host() as unknown as { location?: Location, history?: History }
		if (!target.location || !target.history) return
		target.history.replaceState(target.history.state, '', target.location.pathname + search + target.location.hash)
	}

	type $trip2gtasks_env_window = { location?: Location, history?: History, addEventListener?: Window['addEventListener'], removeEventListener?: Window['removeEventListener'] }

	const pushed_key = 'trip2gtasks_modal'

	export function $trip2gtasks_env_push_search(search: string, modal: string) {
		const target = host() as unknown as $trip2gtasks_env_window
		if (!target.location || !target.history) return
		target.history.pushState({ ...target.history.state, [pushed_key]: modal }, '', target.location.pathname + search + target.location.hash)
	}

	export function $trip2gtasks_env_pushed() {
		const target = host() as unknown as $trip2gtasks_env_window
		const state = target.history?.state as Record<string, unknown> | null | undefined
		return typeof state?.[pushed_key] === 'string' ? state[pushed_key] as string : ''
	}

	export function $trip2gtasks_env_back() {
		const target = host() as unknown as $trip2gtasks_env_window
		target.history?.back()
	}

	export function $trip2gtasks_env_on_history(listener: () => void) {
		const target = host() as unknown as $trip2gtasks_env_window
		target.addEventListener?.('popstate', listener)
		return { destructor: () => target.removeEventListener?.('popstate', listener) }
	}

	export function $trip2gtasks_env_lang() {
		return host().__trip2g_settings?.ui_lang || $mol_dom_context.navigator.language.replace(/-.*/, '') || 'en'
	}

	export function $trip2gtasks_env_today() {
		const now = new Date()
		const month = String(now.getMonth() + 1).padStart(2, '0')
		const day = String(now.getDate()).padStart(2, '0')
		return `${now.getFullYear()}-${month}-${day}`
	}

	export function $trip2gtasks_env_days_between(from: string, to: string) {
		return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
	}

	export function $trip2gtasks_env_clock_missing(message: string) {
		return /Undefined external variable: now/.test(message)
	}

	export function $trip2gtasks_env_reload(key: string, carried: unknown) {
		try {
			sessionStorage.setItem(key, JSON.stringify(carried))
		} catch {}
		const target = host().location ?? $mol_dom_context.location
		target.reload()
	}

	export function $trip2gtasks_env_carried<Value>(key: string): Value | null {
		try {
			const text = sessionStorage.getItem(key)
			sessionStorage.removeItem(key)
			return text ? JSON.parse(text) as Value : null
		} catch {
			return null
		}
	}

	$mol_locale.lang = () => $trip2gtasks_env_lang()

	Object.assign($, {
		$mol_lights(this: $, next?: boolean) {
			if (next !== undefined) this.$mol_state_local.value('$mol_lights', next)
			return this.$mol_state_local.value<boolean>('$mol_lights') ?? this.$mol_media.match('(prefers-color-scheme: light)')
		},
	})

}

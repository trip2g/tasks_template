namespace $.$$ {

	export type $trip2gtasks_board_card = {
		path: string
		title: string
		permalink: string
		status: string
		owner: string
		project: string
		due: string
		order?: unknown
		path_id?: number
		points?: string
		due_date: boolean
		overdue: boolean
		blocked: string
		task_id?: string
		depends_on?: string[] | string
		disposition: string
		done: string
		flags?: Record<string, boolean>
		tags?: string[]
	}

	export type $trip2gtasks_board_tag = {
		name: string
		path: string
		permalink: string
		color: string
	}

	export type $trip2gtasks_board_data = {
		today: string
		columns: string[]
		done_column: string
		tasks: $trip2gtasks_board_card[]
		tags: $trip2gtasks_board_tag[]
	}

	type Move = { from: string, to: string }

	type Placed = { from: string, to: unknown }

	export type $trip2gtasks_board_place = {
		board: string
		status: string
		place: number
		of: number
		level: $trip2gtasks_board_level
		unplaced: boolean
	}

	type Estimate = { from: string, to: string }

	type Notice = { title: string, text: string, tone: string }

	type Draft = {
		path: string
		hash: string
		head: string
		original: string
		description: string
		before: $trip2gtasks_board_facts
		after: $trip2gtasks_board_facts
		owner_new: string
		tag_new: string
		busy: boolean
		error: string
	}

	const hue_buckets = 8
	const accent_buckets = 5

	const outside = '\u0000outside'
	const nobody = '\u0000nobody'
	const notice_key = 'trip2gtasks_notice'

	export class $trip2gtasks_board extends $.$trip2gtasks_board {

		config() {
			return $trip2gtasks_env_config()
		}

		meta() {
			return this.config().meta ?? {}
		}

		override editable() {
			return Boolean(this.config().editable)
		}

		override board_title() {
			return this.config().title
		}

		query_name() {
			const query = this.meta().tasks_query
			return typeof query === 'string' && query ? query : '[[tasks_board]]'
		}

		done_days() {
			const days = Number(this.meta().tasks_done_days ?? 14)
			return Number.isFinite(days) && days >= 0 ? days : 14
		}

		done_limit() {
			const limit = Number(this.meta().tasks_done_limit ?? 5)
			return Number.isInteger(limit) && limit >= 0 ? limit : 5
		}

		today() {
			return $trip2gtasks_env_today()
		}

		params() {
			const meta = this.meta()
			const params: Record<string, unknown> = {}

			const filter = meta.tasks_filter
			if (filter && typeof filter === 'object' && !Array.isArray(filter)) params.filter = filter

			const columns = meta.tasks_columns
			if (Array.isArray(columns) && columns.length > 0) params.columns = columns.map(String)

			const done = meta.done
			if (Array.isArray(done) && done.length > 0) params.done = done.map(String)

			return params
		}

		run(params: Record<string, unknown>) {
			const variables = { input: { query: this.query_name(), params } }
			return $trip2gtasks_board_tasks(variables).noteQuery
		}

		@$mol_mem
		board(): $trip2gtasks_board_data {
			let res = this.run(this.params())
			if (res.__typename === 'ErrorPayload' && $trip2gtasks_env_clock_missing(res.message)) {
				res = this.run({ ...this.params(), today: this.today() })
			}
			if (res.__typename === 'ErrorPayload') throw new Error(res.message)

			const data = res.result as Partial<$trip2gtasks_board_data> & { today?: string }
			const columns = Array.isArray(data.columns) ? data.columns : []

			return {
				today: data.today || this.today(),
				columns,
				done_column: data.done_column ?? columns[columns.length - 1] ?? '',
				tasks: Array.isArray(data.tasks) ? data.tasks : [],
				tags: Array.isArray(data.tags) ? data.tags : [],
			}
		}

		@$mol_mem
		board_error() {
			try {
				this.board()
				return ''
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				return (error as Error).message
			}
		}

		@$mol_mem
		notice(next?: Notice | null): Notice | null {
			if (next !== undefined) return next
			return $trip2gtasks_env_carried<Notice>(notice_key)
		}

		override problem_title() {
			return this.board_error() ? this.query_failed_label() : this.notice()?.title ?? ''
		}

		override problem_text() {
			return this.board_error() || this.notice()?.text || ''
		}

		override problem_tone() {
			return this.board_error() ? 'bad' : this.notice()?.tone ?? 'bad'
		}

		map_active() {
			return $trip2gtasks_board_param_from(this.location_search(), 'view') === 'map'
		}

		override map_toggle() {
			this.route('view', this.map_active() ? '' : 'map')
			return null
		}

		override map_caption() {
			return this.map_active() ? this.columns_label() : this.map_label()
		}

		@$mol_mem
		dependencies() {
			return $trip2gtasks_board_dependencies(this.cards().filter(card => card.disposition !== 'cancelled'), this.finished())
		}

		override map_rows() {
			return [this.Map_help(), this.Map_canvas()]
		}

		@$mol_mem
		map_paths() {
			const graph = this.dependencies()
			const included = new Set<string>()
			for (const { path } of this.visible()) {
				const node = graph.get(path)!
				included.add(path)
				for (const neighbour of [...node.before, ...node.after]) included.add(neighbour)
			}
			return [...graph.keys()].filter(path => included.has(path))
		}

		override map_content() {
			return [this.Map_edges(), ...this.map_paths().map(path => this.Map_node(path))]
		}

		@$mol_mem
		connections() {
			const paths = this.map_paths()
			const indices = new Map(paths.map((path, index) => [path, index]))
			const lanes = [new Array<number>(), new Array<number>()]
			return paths.flatMap((from, index) => this.dependencies().get(from)!.after
				.filter(to => indices.has(to))
				.map(to => {
					const target = indices.get(to)!
					const adjacent = target === index + 1
					const side = lanes[Number(index >= target)]
					let lane = 0
					if (!adjacent) {
						while (side[lane] >= Math.min(index, target)) lane++
						side[lane] = Math.max(index, target)
					}
					return { from, to, adjacent, lane }
				}))
		}

		override map_edges() {
			return this.connections().map((_, index) => this.Map_edge(index))
		}

		override edge_from(index: number) {
			return this.connections()[index].from
		}

		override edge_to(index: number) {
			return this.connections()[index].to
		}

		override edge_geometry(index: number) {
			const { from, to, adjacent, lane } = this.connections()[index]
			const canvas = this.Map_canvas().view_rect()
			const source = this.Map_node(from).view_rect()
			const target = this.Map_node(to).view_rect()
			if (!canvas || !source || !target) return ''
			const start = source.top - canvas.top + source.height / 2
			const end = target.top - canvas.top + target.height / 2
			if (adjacent) {
				const x = source.left - canvas.left + source.width / 2
				const y = source.bottom - canvas.top
				const tx = target.left - canvas.left + target.width / 2
				const ty = target.top - canvas.top - 3
				const mid = (y + ty) / 2
				return `M${x} ${y} V${mid - 6} Q${x} ${mid} ${(x + tx) / 2} ${mid} T${tx} ${mid + 6} V${ty} m-5 -6 l5 6 5 -6`
			}
			const right = start >= end
			const sign = right ? 1 : -1
			const x = (right ? source.right : source.left) - canvas.left
			const tx = (right ? target.right : target.left) - canvas.left + sign * 3
			const inset = 4 + 12 / (1 + lane / 2)
			const rail = right ? canvas.width - inset : inset
			const offset = from === to ? 14 : 0
			return `M${x} ${start - offset} H${rail} V${end + offset} H${tx} m${sign * 6} -5 l${-sign * 6} 5 ${sign * 6} 5`
		}

		override node_left(path: string) {
			return this.dependencies().get(path)!.x * 100 + '%'
		}

		override node_shift(path: string) {
			return 'translateX(-' + this.node_left(path) + ')'
		}

		override node_key(path: string, event?: KeyboardEvent) {
			if (event && (event.key === 'Enter' || event.key === ' ')) {
				event.preventDefault()
				if (!event.repeat) this.node_open(path, event)
			}
			return null
		}

		override node_open(path: string, event?: Event) {
			return this.card_open(path, event)
		}

		override node_label(path: string) {
			const node = this.dependencies().get(path)!
			const sources = node.before.map(source => this.node_title(source)).join(', ')
			const targets = node.after.map(target => this.node_title(target)).join(', ')
			return [[sources, this.node_title(path), targets].filter(Boolean).join(' → '), this.node_status(path), this.node_warning(path)].filter(Boolean).join('. ')
		}

		override node_title(path: string) {
			const card = this.card(path)
			return card.title || card.path
		}

		override node_status(path: string) {
			return this.card(path).status || this.no_status_label()
		}

		override node_state(path: string) {
			if (this.dependencies().get(path)!.done) return 'done'
			return this.node_warning(path) ? 'waiting' : 'active'
		}

		override node_warning(path: string) {
			const graph = this.dependencies()
			const node = graph.get(path)!
			const waiting = [...node.before].filter(source => !graph.get(source)!.done)
			return [
				this.card(path).blocked,
				node.cycle && this.cycle_label(),
				!node.done && waiting.length && this.waiting_label() + ' · ' + waiting.map(source => this.card(source).title || source).join(', '),
				node.unknown.size && this.unknown_label() + ' · ' + [...node.unknown].join(', '),
			].filter(Boolean).join(' · ')
		}

		override board_body() {
			if (this.board_error()) return [this.Problem()]

			return [
				this.Metrics(),
				...this.tag_known(this.tag_filter()) ? [this.Tag_about()] : [],
				...this.notice() ? [this.Problem()] : [],
				...this.editable() ? [] : [this.Signin()],
				...this.map_active() ? [this.Map_panel()] : [this.Swipe_hint(), this.Columns()],
				...this.cancelled_count() ? [this.Cancelled()] : [],

			]
		}

		@$mol_mem
		moves(next?: Record<string, Move>) {
			return next ?? {}
		}

		@$mol_mem
		placed(next?: Record<string, Placed>) {
			return next ?? {}
		}

		@$mol_mem
		estimates(next?: Record<string, Estimate>) {
			return next ?? {}
		}

		@$mol_mem
		cards() {
			const moves = this.moves()
			const placed = this.placed()

			const { done_column, today } = this.board()

			return this.board().tasks.map(original => {
				let card = original

				const move = moves[card.path]
				if (move && move.from === card.status) {
					const done = move.to === done_column ? today : move.from === done_column ? '' : card.done
					card = { ...card, status: move.to, done }
				}

				const estimate = this.estimates()[card.path]
				if (estimate && estimate.from === (original.points ?? '')) card = { ...card, points: estimate.to }

				const place = placed[card.path]
				if (place && place.from === JSON.stringify(original.order ?? null)) card = { ...card, order: place.to }

				return card
			})
		}

		@$mol_mem
		card_map() {
			return new Map(this.cards().map(card => [card.path, card]))
		}

		card(path: string) {
			return this.card_map().get(path)!
		}

		@$mol_mem
		owner_value(next?: string) {
			return next ?? $trip2gtasks_board_owner_from($trip2gtasks_env_search())
		}

		override owner_filter(next?: string) {
			if (next === undefined) return this.owner_value()
			$trip2gtasks_env_push_search($trip2gtasks_board_owner_search($trip2gtasks_env_search(), next === nobody ? '' : next), '')
			return this.owner_value(next)
		}

		owners_of(card: $trip2gtasks_board_card) {
			return card.owner ? card.owner.split(', ') : []
		}

		override owner_pick(path: string, event?: Event) {
			event?.stopPropagation()
			const owners = this.owners_of(this.card(path))
			if (owners.length !== 1) return null
			this.owner_filter($trip2gtasks_board_owner_toggle(this.owner_filter(), owners[0]))
			return null
		}

		@$mol_mem
		tag_value(next?: string) {
			return next ?? $trip2gtasks_board_param_from($trip2gtasks_env_search(), 'tag')
		}

		override tag_filter(next?: string) {
			if (next === undefined) return this.tag_value()
			$trip2gtasks_env_push_search($trip2gtasks_board_param_search($trip2gtasks_env_search(), 'tag', next), '')
			return this.tag_value(next)
		}

		tags_of(card: $trip2gtasks_board_card) {
			return card.tags ?? []
		}

		@$mol_mem
		tag_map() {
			return new Map(this.board().tags.map(tag => [tag.name, tag]))
		}

		tag_known(name: string) {
			return Boolean(name) && this.tag_map().has(name)
		}

		@$mol_mem
		tag_names() {
			return [...new Set([...this.board().tags.map(tag => tag.name), ...this.cards().flatMap(card => this.tags_of(card))])].sort()
		}

		override tag_options() {
			return { '': this.all_tags_label(), ...Object.fromEntries(this.tag_names().map(name => [name, name])) }
		}

		override tag_clear() {
			this.tag_draft(null)
			this.tag_filter('')
			return null
		}

		override tag_about_title() {
			return this.tag_about_label().replace('{tag}', this.tag_filter())
		}

		@$mol_mem
		override tag_about_html() {
			const tag = this.tag_map().get(this.tag_filter())
			if (!tag) return ''
			return $trip2gtasks_board_note({ input: { path: tag.permalink, referer: '' } }).note?.html ?? ''
		}

		@$mol_mem
		tag_draft(next?: { path: string, hash: string, head: string, text: string } | null) {
			return next ?? null
		}

		override tag_about_sub() {
			const draft = this.tag_draft()
			if (draft) return [this.Tag_about_head(), this.Tag_about_text(), this.Tag_about_actions()]
			return [this.Tag_about_head(), this.tag_about_html().trim() ? this.Tag_about_note() : this.Tag_about_empty()]
		}

		override tag_edit_start() {
			const tag = this.tag_map().get(this.tag_filter())
			if (!tag) return null
			$mol_wire_async(this).tag_edit_open(tag.path)
			return null
		}

		tag_edit_open(path: string) {
			const note = $trip2gtasks_board_read({ paths: [path] }, { revalidate: false }).notePaths[0]
			if (!note) return
			const { head, body } = $trip2gtasks_frontmatter_split(note.content)
			this.tag_draft({ path, hash: note.latestContentHash, head, text: body.replace(/^\r?\n+/, '') })
			this.Tag_about_text().focused(true)
		}

		override tag_draft_text(next?: string) {
			const draft = this.tag_draft()
			if (next !== undefined && draft) this.tag_draft({ ...draft, text: next })
			return this.tag_draft()?.text ?? ''
		}

		override tag_edit_cancel() {
			this.tag_draft(null)
			return null
		}

		override tag_edit_save() {
			$mol_wire_async(this).tag_edit_commit()
			return null
		}

		tag_edit_commit() {
			const draft = this.tag_draft()
			if (!draft) return
			const text = draft.text.endsWith('\n') || !draft.text ? draft.text : draft.text + '\n'
			try {
				const upsert = { path: draft.path, content: draft.head + text, expectedHash: draft.hash }
				this.apply(draft.path, { upsert })
				this.tag_draft(null)
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.notice({ title: this.refused_label(), text: (error as Error).message, tone: 'bad' })
			}
		}

		tag_key_of(key: string) {
			const [path, name] = key.split('\n')
			return { path, name }
		}

		override tag_mark_title(key: string) {
			return this.tag_key_of(key).name
		}

		override tag_mark_hue(key: string) {
			const { name } = this.tag_key_of(key)
			return String($trip2gtasks_board_tag_hue(name, this.tag_map().get(name)?.color ?? '', hue_buckets))
		}

		override tag_pick(key: string, event?: Event) {
			event?.stopPropagation()
			const { name } = this.tag_key_of(key)
			this.tag_filter(this.tag_filter() === name ? '' : name)
			return null
		}

		@$mol_mem
		visible() {
			const query = this.search().trim().toLowerCase()
			const owner = this.owner_filter()
			const tag = this.tag_filter()

			return this.cards().filter(card => {
				if (card.disposition === 'cancelled') return false
				if (owner === nobody && card.owner) return false
				if (owner && owner !== nobody && !this.owners_of(card).includes(owner)) return false
				if (tag && !this.tags_of(card).includes(tag)) return false
				if (!query) return true
				const haystack = [card.title, card.owner, card.project, card.blocked, card.status, ...this.tags_of(card)].join('\n').toLowerCase()
				return haystack.includes(query)
			})
		}

		@$mol_mem
		metrics() {
			return $trip2gtasks_board_metrics(this.meta().metrics, this.visible())
		}

		override metric_views() {
			return [this.Map_toggle(), ...this.metrics().map((_, index) => this.Metric(index))]
		}

		metric_label(flag: string) {
			if (flag === 'active') return this.active_label()
			if (flag === 'overdue') return this.overdue_metric_label()
			if (flag === 'blocked') return this.blocked_metric_label()
			return flag
		}

		override metric_title(index: number) {
			const metric = this.metrics()[index]
			return `${metric.label || this.metric_label(metric.flag)}: ${metric.count}`
		}

		override metric_tone(index: number) {
			const metric = this.metrics()[index]
			if (!metric.risk || metric.count <= 0) return 'neutral'
			return metric.flag === 'blocked' ? 'warn' : 'bad'
		}

		@$mol_mem
		owner_options() {
			const owners = [...new Set(this.cards().flatMap(card => this.owners_of(card)))].sort()
			return {
				'': this.everyone_label(),
				[nobody]: this.no_owner_label(),
				...Object.fromEntries(owners.map(owner => [owner, owner])),
			}
		}

		columns() {
			return this.board().columns
		}

		@$mol_mem
		column_keys() {
			const columns = this.columns()
			const stray = this.visible().some(card => !columns.includes(card.status))
			return stray ? [...columns, outside] : columns
		}

		@$mol_mem
		cancelled_count() {
			return this.cards().filter(card => card.disposition === 'cancelled').length
		}

		override cancelled_text() {
			return this.cancelled_label().replace('{count}', String(this.cancelled_count()))
		}

		override swipe_hint() {
			return this.swipe_label().replace('{count}', String(this.column_keys().length))
		}

		override column_views() {
			return this.column_keys().map(key => this.Column(key))
		}

		override column_droppable(key: string) {
			return this.editable() && key !== outside
		}

		override column_title(key: string) {
			return key === outside ? this.outside_label() : key
		}

		board_key() {
			return $trip2gtasks_board_order_key(this.config().path)
		}

		place_of(card: $trip2gtasks_board_card) {
			return $trip2gtasks_board_order_on(card.order, this.board_key())
		}

		ranked(key: string) {
			return key !== outside && !this.finished().includes(key)
		}

		sorted(cards: $trip2gtasks_board_card[], lift = true) {
			const unplaced = lift ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY
			return [...cards].sort((a, b) => {
				const order = this.place_of(a) ?? unplaced
				const other = this.place_of(b) ?? unplaced
				if (order !== other) return order < other ? -1 : 1
				if (lift && order === unplaced && a.path_id !== b.path_id) return (b.path_id ?? 0) - (a.path_id ?? 0)
				if (a.overdue !== b.overdue) return a.overdue ? -1 : 1
				const due = (a.due_date ? a.due : '9999') .localeCompare(b.due_date ? b.due : '9999')
				return due || a.title.localeCompare(b.title)
			})
		}

		@$mol_mem_key
		column_cards(key: string) {
			const columns = this.columns()
			return this.sorted(this.visible().filter(card => key === outside ? !columns.includes(card.status) : card.status === key), this.ranked(key))
		}

		finished_on(card: $trip2gtasks_board_card) {
			const date = /^\d{4}-\d{2}-\d{2}$/
			if (date.test(card.done)) return card.done
			if (card.due_date) return card.due
			return ''
		}

		@$mol_mem_key
		column_split(key: string) {
			const cards = this.column_cards(key)
			if (key !== this.board().done_column) return { recent: cards, older: [] as typeof cards }

			return $trip2gtasks_board_done_split(cards, card => this.finished_on(card), this.board().today, this.done_days(), this.done_limit())
		}

		override column_points(key: string) {
			return this.points_unit_label().replace('{points}', String($trip2gtasks_board_points_sum(this.column_cards(key))))
		}

		override column_count(key: string) {
			return String(this.column_cards(key).length)
		}

		override older_title(key: string) {
			return this.older_label().replace('{count}', String(this.column_split(key).older.length))
		}

		override column_rows(key: string) {
			const { recent, older } = this.column_split(key)
			const rows: $mol_view[] = [this.Column_head(key)]

			if (!recent.length && !older.length) rows.push(this.Column_empty(key))
			rows.push(...recent.map(card => this.Card_slot(card.path)))

			if (older.length) {
				rows.push(this.Older(key))
				if (this.older_shown(key)) rows.push(...older.map(card => this.Card_slot(card.path)))
			}

			if (this.editable() && key !== outside) rows.push(this.Add(key))

			return rows
		}

		override card_path(path: string) {
			return path
		}

		column_of(card: $trip2gtasks_board_card) {
			return this.columns().includes(card.status) ? card.status : outside
		}

		override card_side(path: string) {
			const card = this.card(path)
			if (!this.ranked(this.column_of(card))) return [this.Card_check(path)]
			return [
				this.Card_check(path),
				this.Card_place(path),
				...this.place_of(card) === null ? [this.Card_unplaced(path)] : [],
			]
		}

		override card_place(path: string) {
			const cards = this.column_cards(this.column_of(this.card(path)))
			return String(cards.findIndex(card => card.path === path) + 1)
		}

		override card_title(path: string) {
			return this.card(path).title
		}

		override card_marks(path: string) {
			const card = this.card(path)
			return [
				this.Owner_mark(path),
				...this.tags_of(card).map(name => this.Tag_mark(`${path}\n${name}`)),
				...card.due ? [this.Due_mark(path)] : [],
				...card.blocked ? [this.Blocked_mark(path)] : [],
				...card.disposition === 'paused' ? [this.Paused_mark(path)] : [],
			]
		}

		@$mol_mem
		points_scale() {
			return $trip2gtasks_board_points_scale(this.meta().points)
		}

		override points_total() {
			return this.points_scale().filter(value => value > 0).length
		}

		points_filled_of(value: number) {
			return this.points_scale().filter(step => step > 0 && step <= value).length
		}

		card_points_raw(path: string) {
			return (this.card(path).points ?? '').trim()
		}

		override card_points_kind(path: string) {
			const raw = this.card_points_raw(path)
			if (!raw) return 'none'
			const value = $trip2gtasks_board_points_value(raw)
			return value !== null && this.points_scale().includes(value) ? 'scale' : 'outside'
		}

		override card_points_sub(path: string) {
			return this.card_points_kind(path) === 'scale' ? [this.Points_bars(path)] : [this.Points_text(path)]
		}

		override card_points_text(path: string) {
			return this.card_points_raw(path) || '?'
		}

		override card_points_filled(path: string) {
			return this.points_filled_of($trip2gtasks_board_points_value(this.card_points_raw(path)) ?? 0)
		}

		override card_points_hint(path: string) {
			const raw = this.card_points_raw(path)
			return raw ? this.points_hint_label().replace('{points}', raw) : this.points_none_hint()
		}

		@$mol_mem
		points_picking(next?: string) {
			return next ?? ''
		}

		override points_toggle(path: string) {
			this.points_picking(this.points_picking() === path ? '' : path)
			return null
		}

		points_enabled() {
			return $trip2gtasks_board_points_enabled(this.meta())
		}

		override board_tools() {
			return [
				...this.points_enabled() ? [this.Velocity()] : [],
				...this.tag_names().length ? [this.Tag()] : [],
				this.Owner(),
				this.Search(),
			]
		}

		override column_head_sub(key: string) {
			return [this.Column_title(key), ...this.points_enabled() ? [this.Column_points(key)] : [], this.Column_count(key)]
		}

		override card_head_sub(path: string) {
			return [this.Card_title(path), ...this.points_enabled() ? [this.Points_mark(path)] : []]
		}

		override card_main_sub(path: string) {
			return [
				this.Card_head(path),
				this.Card_marks(path),
				...this.points_enabled() && this.points_picking() === path ? [this.Points_picker(path)] : [],
			]
		}

		override points_options(path: string) {
			return ['', ...this.points_scale().map(String)].map(value => this.Points_option(`${path}\n${value}`))
		}

		option_of(key: string) {
			const split = key.lastIndexOf('\n')
			return { path: key.slice(0, split), value: key.slice(split + 1) }
		}

		override points_option_sub(key: string) {
			return this.option_of(key).value ? [this.Points_option_bars(key), this.Points_option_title(key)] : [this.Points_option_title(key)]
		}

		override points_option_title(key: string) {
			return this.option_of(key).value || '?'
		}

		override points_option_hint(key: string) {
			const { value } = this.option_of(key)
			return value ? this.points_hint_label().replace('{points}', value) : this.points_none_hint()
		}

		override points_option_filled(key: string) {
			return this.points_filled_of(Number(this.option_of(key).value || 0))
		}

		override points_option_current(key: string) {
			const { path, value } = this.option_of(key)
			const raw = this.card_points_raw(path)
			return raw === value || (value !== '' && $trip2gtasks_board_points_value(raw) === Number(value))
		}

		override points_pick(key: string) {
			const { path, value } = this.option_of(key)
			this.points_picking('')
			$mol_wire_async(this).estimate(path, value)
			return null
		}

		estimate(path: string, value: string) {
			const card = this.board().tasks.find(task => task.path === path)
			const from = (card?.points ?? '').trim()
			if (!card || from === value) return

			this.notice(null)
			this.estimates({ ...this.estimates(), [path]: { from: card.points ?? '', to: value } })

			try {
				const note = $trip2gtasks_board_read({ paths: [path] }, { revalidate: false }).notePaths[0]
				if (!note) throw new Error(path)

				const meta = value
					? { path, set: { points: Number(value) }, unset: [], expectedHash: note.latestContentHash }
					: { path, set: {}, unset: ['points'], expectedHash: note.latestContentHash }

				this.apply(path, { meta })
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				this.forget(path)
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.notice({ title: this.refused_label(), text: (error as Error).message, tone: 'bad' })
			}
		}

		iteration_days() {
			const days = Number(this.meta().iteration_days ?? 7)
			return Number.isInteger(days) && days > 0 ? days : 7
		}

		velocity_window() {
			const count = Number(this.meta().velocity_iterations ?? 3)
			return Number.isInteger(count) && count > 0 ? count : 3
		}

		@$mol_mem
		velocity() {
			return $trip2gtasks_board_velocity({
				cards: this.visible(),
				finished: this.finished(),
				today: this.board().today,
				days: this.iteration_days(),
				window: this.velocity_window(),
				history: 8,
			})
		}

		override velocity_title() {
			return this.velocity_title_label().replace('{points}', String(this.velocity().velocity))
		}

		override velocity_heading() {
			const days = this.iteration_days()
			return days === 7 ? this.velocity_week_label() : this.velocity_days_label().replace('{days}', String(days))
		}

		velocity_top() {
			return Math.max(1, ...this.velocity().iterations.map(iteration => iteration.points))
		}

		override velocity_plot() {
			return [...this.velocity().iterations.map((_, index) => this.Velocity_bar(index)), this.Velocity_average()]
		}

		override velocity_labels() {
			return this.velocity().iterations.map((_, index) => this.Velocity_label(index))
		}

		override velocity_bar_height(index: number) {
			return `${this.velocity().iterations[index].points / this.velocity_top() * 100}%`
		}

		override velocity_bar_hint(index: number) {
			const iteration = this.velocity().iterations[index]
			return this.velocity_bar_label().replace('{start}', iteration.start).replace('{points}', String(iteration.points))
		}

		override velocity_points(index: number) {
			return String(this.velocity().iterations[index].points)
		}

		override velocity_date(index: number) {
			const [, month, day] = this.velocity().iterations[index].start.split('-')
			return `${day}.${month}`
		}

		override velocity_average_bottom() {
			return `${this.velocity().velocity / this.velocity_top() * 100}%`
		}

		override velocity_summary() {
			return this.velocity_summary_label()
				.replace('{points}', String(this.velocity().velocity))
				.replace('{count}', String(this.velocity_window()))
		}

		override velocity_unestimated() {
			return this.velocity_unestimated_label().replace('{count}', String(this.velocity().unestimated))
		}

		override card_owner(path: string) {
			return this.card(path).owner || this.no_owner_label()
		}

		override card_owner_tone(path: string) {
			return this.card(path).owner ? 'neutral' : 'warn'
		}

		override card_due(path: string) {
			const card = this.card(path)
			return card.overdue ? this.overdue_label().replace('{due}', card.due) : card.due
		}

		override card_due_tone(path: string) {
			return this.card(path).overdue ? 'bad' : 'neutral'
		}

		override card_blocked(path: string) {
			return this.card(path).blocked
		}

		override card_open(path: string, event?: Event) {
			const inner = (event?.target as Element | null)?.closest('[trip2gtasks_board_card_check],[trip2gtasks_board_card_edit],[trip2gtasks_board_points_mark],[trip2gtasks_board_points_picker]')
			if (inner) return null
			this.task_opened(path)
			new this.$.$mol_after_frame(() => (this.Task_sheet().dom_node() as HTMLElement).focus())
			return null
		}

		@$mol_mem
		finished() {
			const { done_column } = this.board()
			const given = this.meta().done
			return Array.isArray(given) && given.length > 0 ? given.map(String) : [done_column]
		}

		override card_done(path: string, next?: boolean) {
			const card = this.card(path)
			const finished = this.finished().includes(card.status)
			if (next === undefined || next === finished) return finished

			const target = $trip2gtasks_board_done_toggle(card.status, this.finished(), this.board().done_column, this.columns())
			$mol_wire_async(this).move(path, target)
			return next
		}

		override card_owner_hue(path: string) {
			const card = this.card(path)
			return card.owner ? String($trip2gtasks_board_owner_hue(card.owner, hue_buckets)) : 'none'
		}

		override column_accent(key: string) {
			if (key === outside) return 'none'
			if (key === this.board().done_column) return 'done'
			const index = this.columns().indexOf(key)
			return String(index % accent_buckets)
		}

		task_opened(next?: string) {
			if (next !== undefined) this.route('task', next)
			return $trip2gtasks_board_param_from(this.location_search(), 'task')
		}

		override task_close() {
			this.task_opened('')
			return null
		}

		task_showing() {
			const path = this.task_opened()
			return Boolean(path) && this.card_map().has(path)
		}

		override task_key(event?: KeyboardEvent) {
			if (event?.key === 'Escape' && !this.editor_draft()) this.task_close()
			return null
		}

		override board_pages() {
			return [
				this.Board_page(),
				...this.task_showing() && !this.editor_draft() ? [this.Task()] : [],
				...this.editor_draft() ? [this.Editor()] : [],
			]
		}

		override auto() {
			this.history_watch()
			return super.auto()
		}

		@$mol_mem
		location_search(next?: string) {
			return next ?? $trip2gtasks_env_search()
		}

		@$mol_mem
		history_watch() {
			new this.$.$mol_after_tick(() => this.editor_follow())
			return $trip2gtasks_env_on_history(() => {
				const previous = this.task_opened()
				const search = $trip2gtasks_env_search()
				this.location_search(search)
				if (previous && !this.task_opened() && this.map_active() && this.map_paths().includes(previous)) {
					new this.$.$mol_after_frame(() => (this.Map_node(previous).dom_node() as HTMLElement).focus())
				}
				this.owner_value($trip2gtasks_board_owner_from(search))
				this.tag_value($trip2gtasks_board_param_from(search, 'tag'))
				this.editor_follow()
			})
		}

		route(name: string, value: string) {
			const search = $trip2gtasks_env_search()
			if ($trip2gtasks_board_param_from(search, name) === value) return
			if (value) $trip2gtasks_env_push_search($trip2gtasks_board_param_search(search, name, value), name)
			else if ($trip2gtasks_env_pushed() === name) $trip2gtasks_env_back()
			else $trip2gtasks_env_replace_search($trip2gtasks_board_param_search(search, name, ''))
			this.location_search($trip2gtasks_env_search())
		}

		editor_follow() {
			if (!this.editable()) return
			const wanted = $trip2gtasks_board_param_from(this.location_search(), 'edit')
			const draft = this.editor_draft()
			if (!wanted && draft) this.editor_draft(null)
			if (wanted && draft?.path !== wanted) $mol_wire_async(this).editor_open(wanted)
		}

		@$mol_mem
		task_html() {
			const path = this.task_opened()
			if (!path) return ''
			const note = $trip2gtasks_board_note({ input: { path: this.card(path).permalink, referer: '' } }, { revalidate: false }).note
			return note?.html ?? ''
		}

		@$mol_mem
		board_places(): Record<string, $trip2gtasks_board_place>[] {
			try {
				let res = this.run_index({})
				if (res.__typename === 'ErrorPayload' && $trip2gtasks_env_clock_missing(res.message)) res = this.run_index({ today: this.today() })
				if (res.__typename === 'ErrorPayload' || !Array.isArray(res.result)) return []
				return (res.result as { places?: Record<string, $trip2gtasks_board_place> }[]).map(row => row.places ?? {})
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				return []
			}
		}

		placed_elsewhere(path: string) {
			return this.board_places().map(row => row[path]).filter(place => place && !place.unplaced).map(place => place.board)
		}

		run_index(params: Record<string, unknown>) {
			return $trip2gtasks_board_tasks({ input: { query: '[[boards_index]]', params } }).noteQuery
		}

		@$mol_mem
		task_places() {
			const path = this.task_opened()
			const places = new Map<string, $trip2gtasks_board_place>()
			for (const row of this.board_places()) {
				const place = row[path]
				if (place) places.set(place.board, place)
			}
			return places
		}

		override task_levels_sub() {
			return this.task_places().size ? [this.Task_levels_field()] : []
		}

		override task_levels() {
			return [...this.task_places().keys()].map(board => this.Task_level(board))
		}

		override task_level(board: string) {
			const place = this.task_places().get(board)!
			const name = board.slice(board.lastIndexOf('/') + 1)
			const level = { high: this.level_high_label(), medium: this.level_medium_label(), low: this.level_low_label() }[place.level]
			const line = place.unplaced ? this.unplaced_line_label() : this.level_line_label()
			return line.replace('{board}', name).replace('{level}', level).replace('{place}', String(place.place)).replace('{of}', String(place.of))
		}

		override task_title() {
			return this.card(this.task_opened()).title
		}

		override task_uri() {
			return $trip2gtasks_env_url(this.card(this.task_opened()).permalink)
		}

		override status_options() {
			return Object.fromEntries(this.columns().map(column => [column, column]))
		}

		override task_status(next?: string) {
			const path = this.task_opened()
			if (next !== undefined) $mol_wire_async(this).move(path, next)
			return this.card(path).status
		}

		override card_adopt(transfer: DataTransfer) {
			const path = transfer.getData('text/plain')
			return this.card_map().has(path) ? path : null
		}

		override column_receive(key: string, path: string) {
			$mol_wire_async(this).move(path, key)
		}

		move(path: string, status: string) {
			const card = this.board().tasks.find(task => task.path === path)
			if (!card || card.status === status) return

			this.notice(null)
			this.moves({ ...this.moves(), [path]: { from: card.status, to: status } })

			try {
				this.save(card, status)
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				this.forget(path)
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.notice({ title: this.refused_label(), text: (error as Error).message, tone: 'bad' })
			}
		}

		override card_receive(target: string, dragged?: string) {
			if (dragged) $mol_wire_async(this).place(dragged, target)
			return null
		}

		place(path: string, before: string) {
			const dragged = this.board().tasks.find(task => task.path === path)
			const target = this.card_map().get(before)
			if (!dragged || !target || path === before) return

			const board = this.board_key()
			const status = target.status
			const siblings = this.sorted(this.cards().filter(card => card.status === status && card.disposition !== 'cancelled' && card.path !== path && this.place_of(card) !== null))
			const index = Math.max(siblings.findIndex(card => card.path === before), 0)
			const line = [...siblings.slice(0, index), this.card(path), ...siblings.slice(index)]

			const orders = line.map((card, position) => ({ card, order: (position + 1) * 10 }))
			const changed = orders
				.filter(({ card, order }) => card.path === path || order !== this.place_of(card))
				.map(({ card, order }) => ({ card, order: $trip2gtasks_board_order_with(card.order, board, order, this.placed_elsewhere(card.path)) }))

			this.notice(null)

			const originals = new Map(this.board().tasks.map(task => [task.path, task]))
			const placed = { ...this.placed() }
			for (const { card, order } of changed) placed[card.path] = { from: JSON.stringify(originals.get(card.path)?.order ?? null), to: order }
			this.placed(placed)
			if (dragged.status !== status) this.moves({ ...this.moves(), [path]: { from: dragged.status, to: status } })

			try {
				const note = $trip2gtasks_board_read({ paths: [path] }, { revalidate: false }).notePaths[0]
				if (!note) throw new Error(path)

				if (($trip2gtasks_frontmatter_value(note.content, 'status') ?? '') !== dragged.status) return this.conflict(path)

				const { done_column, today } = this.board()
				const moved = dragged.status === status ? { set: {}, unset: [] } : $trip2gtasks_board_status_meta(dragged.status, status, done_column, today)

				const changes = changed.map(({ card, order }) => {
					if (card.path !== path) return { meta: { path: card.path, set: { order } } }
					return { meta: { path, set: { ...moved.set, order }, unset: moved.unset, expectedHash: note.latestContentHash } }
				})

				this.apply(path, ...changes)
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				for (const { card } of changed) this.forget(card.path)
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.notice({ title: this.refused_label(), text: (error as Error).message, tone: 'bad' })
			}
		}

		@$mol_mem
		adding(next?: string | null) {
			return next ?? null
		}

		@$mol_mem
		add_title(next?: string) {
			return next ?? ''
		}

		override add_sub(key: string) {
			return this.adding() === key ? [this.Add_form(key)] : [this.Add_open(key)]
		}

		override add_open(key: string) {
			this.add_title('')
			this.adding(key)
			this.Add_title(key).focused(true)
			return null
		}

		override add_key(key: string, event?: KeyboardEvent) {
			if (event?.key === 'Escape') this.adding(null)
			return null
		}

		override add_submit(key: string) {
			if (this.add_title().trim()) $mol_wire_async(this).create(key)
			return null
		}

		folder() {
			const counts = new Map<string, number>()
			for (const card of this.board().tasks) {
				const folder = card.path.slice(0, Math.max(card.path.lastIndexOf('/'), 0))
				counts.set(folder, (counts.get(folder) ?? 0) + 1)
			}
			const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['tasks']
			return best || 'tasks'
		}

		create_content(title: string, status: string) {
			const { done_column, today } = this.board()
			const filter = this.params().filter as Record<string, unknown> | undefined

			const lines = ['---', `title: ${JSON.stringify(title)}`, 'type: task']

			for (const [key, value] of Object.entries(filter ?? {})) {
				if (['title', 'type', 'status', 'done'].includes(key)) continue
				const single = Array.isArray(value) ? value[0] : value
				if (single === null || typeof single === 'object' || single === undefined) continue
				lines.push(`${key}: ${JSON.stringify(String(single))}`)
			}

			lines.push(`status: ${JSON.stringify(status)}`)
			if (status === done_column) lines.push(`done: ${today}`)
			lines.push('---', `# ${title}`, '')

			return lines.join('\n')
		}

		create(status: string) {
			const title = this.add_title().trim()
			if (!title) return

			const name = title.replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Task'
			const content = this.create_content(title, status)

			try {
				for (let attempt = 1; attempt <= 50; attempt++) {
					const path = `${this.folder()}/${attempt > 1 ? `${name} ${attempt}` : name}.md`
					const upsert = { path, content, expectedHash: '' }
					const res = $trip2gtasks_board_save({ input: { changes: [{ upsert }] } }).updateNotes

					if (res.__typename === 'ErrorPayload') throw new Error(res.message)
					if (res.__typename === 'UpdateNotesSuccessPayload') break
					if (attempt === 50) throw new Error(path)
				}

				this.adding(null)
				this.add_title('')
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.notice({ title: this.refused_label(), text: (error as Error).message, tone: 'bad' })
			}
		}

		override card_edit(path: string) {
			$mol_wire_async(this).editor_open(path)
			return null
		}

		override task_edit() {
			$mol_wire_async(this).editor_open(this.task_opened())
			return null
		}

		@$mol_mem
		editor_draft(next?: Draft | null): Draft | null {
			return next === undefined ? null : next
		}

		editor_patch(patch: Partial<Draft>) {
			const draft = this.editor_draft()
			if (draft) this.editor_draft({ ...draft, ...patch })
		}

		editor_after(patch: Partial<$trip2gtasks_board_facts>) {
			const draft = this.editor_draft()
			if (draft) this.editor_patch({ after: { ...draft.after, ...patch }, error: '' })
		}

		editor_open(path: string) {
			const card = this.card_map().get(path)
			if (!card) return

			const note = $trip2gtasks_board_read({ paths: [path] }, { revalidate: false }).notePaths[0]
			if (!note) return

			const { head, body } = $trip2gtasks_frontmatter_split(note.content)
			const description = body.replace(/^\r?\n+/, '')

			const facts: $trip2gtasks_board_facts = {
				title: card.title,
				status: card.status,
				owners: this.owners_of(card),
				tags: this.tags_of(card),
				due: card.due,
				blocked: card.blocked,
			}

			this.editor_draft({
				path,
				hash: note.latestContentHash,
				head,
				original: description,
				description,
				before: facts,
				after: { ...facts },
				owner_new: '',
				tag_new: '',
				busy: false,
				error: '',
			})

			this.route('edit', path)
			this.Editor_title().focused(true)
		}

		override editor_heading() {
			const draft = this.editor_draft()
			return draft?.after.title.trim() || draft?.before.title || ''
		}

		override field_select(event?: FocusEvent) {
			const input = event?.target as HTMLInputElement | null
			input?.select?.()
			return null
		}

		override editor_uri() {
			const path = this.editor_draft()?.path
			return path ? $trip2gtasks_env_url(this.card(path).permalink) : ''
		}

		override editor_title(next?: string) {
			if (next !== undefined) this.editor_after({ title: next })
			return this.editor_draft()?.after.title ?? ''
		}

		override editor_status(next?: string) {
			if (next !== undefined) this.editor_after({ status: next })
			return this.editor_draft()?.after.status ?? ''
		}

		override editor_due(next?: string) {
			if (next !== undefined) this.editor_after({ due: next })
			return this.editor_draft()?.after.due ?? ''
		}

		override editor_blocked(next?: string) {
			if (next !== undefined) this.editor_after({ blocked: next })
			return this.editor_draft()?.after.blocked ?? ''
		}

		override editor_description(next?: string) {
			if (next !== undefined) this.editor_patch({ description: next, error: '' })
			return this.editor_draft()?.description ?? ''
		}

		override editor_owner_new(next?: string) {
			if (next !== undefined) this.editor_patch({ owner_new: next })
			return this.editor_draft()?.owner_new ?? ''
		}

		override editor_owner_add() {
			const draft = this.editor_draft()
			if (!draft) return null

			const owners = $trip2gtasks_board_names_add(draft.after.owners, $trip2gtasks_board_names_typed(draft.owner_new))
			this.editor_patch({ after: { ...draft.after, owners }, owner_new: '', error: '' })
			return null
		}

		@$mol_mem
		editor_owner_names() {
			const draft = this.editor_draft()
			if (!draft) return []
			const known = this.cards().flatMap(card => this.owners_of(card))
			return [...new Set([...known, ...draft.before.owners, ...draft.after.owners])].sort()
		}

		override editor_owner_views() {
			return this.editor_owner_names().map(name => this.Editor_owner_check(name))
		}

		override editor_owner_name(name: string) {
			return name
		}

		override editor_owner_on(name: string, next?: boolean) {
			const draft = this.editor_draft()
			if (!draft) return false

			const on = draft.after.owners.includes(name)
			if (next === undefined || next === on) return on

			const owners = next ? [...draft.after.owners, name] : draft.after.owners.filter(owner => owner !== name)
			this.editor_after({ owners })
			return next
		}

		override editor_tag_new(next?: string) {
			if (next !== undefined) this.editor_patch({ tag_new: next })
			return this.editor_draft()?.tag_new ?? ''
		}

		override editor_tag_add() {
			this.editor_tag_take()
			return null
		}

		editor_tag_take() {
			const draft = this.editor_draft()
			if (!draft) return false

			const names = $trip2gtasks_board_names_typed(draft.tag_new)
			if (!names.every($trip2gtasks_board_tag_name_ok)) {
				this.editor_patch({ error: this.tag_name_bad_label() })
				return false
			}

			const tags = $trip2gtasks_board_names_add(draft.after.tags, names)
			this.editor_patch({ after: { ...draft.after, tags }, tag_new: '', error: '' })
			return true
		}

		@$mol_mem
		editor_tag_names() {
			const draft = this.editor_draft()
			if (!draft) return []
			return [...new Set([...this.tag_names(), ...draft.before.tags, ...draft.after.tags])].sort()
		}

		override editor_tag_views() {
			return this.editor_tag_names().map(name => this.Editor_tag_check(name))
		}

		override editor_tag_name(name: string) {
			return name
		}

		override editor_tag_on(name: string, next?: boolean) {
			const draft = this.editor_draft()
			if (!draft) return false

			const on = draft.after.tags.includes(name)
			if (next === undefined || next === on) return on

			const tags = next ? [...draft.after.tags, name] : draft.after.tags.filter(tag => tag !== name)
			this.editor_after({ tags })
			return next
		}

		new_tag_notes(tags: string[]) {
			const known = this.tag_map()
			const folder = $trip2gtasks_board_tag_folder(this.board().tags.map(tag => tag.path))
			return tags.filter(name => !known.has(name)).map(name => $trip2gtasks_board_tag_note(folder, name))
		}

		override editor_can_save() {
			const draft = this.editor_draft()
			return Boolean(draft && !draft.busy && draft.after.title.trim())
		}

		override editor_error() {
			const draft = this.editor_draft()
			if (!draft) return ''
			return draft.error || (draft.after.title.trim() ? '' : this.editor_empty_title_label())
		}

		override editor_key(event?: KeyboardEvent) {
			if (event?.key === 'Escape') this.editor_close()
			return null
		}

		override editor_close() {
			this.editor_draft(null)
			this.route('edit', '')
			return null
		}

		override editor_save() {
			if (!this.editor_can_save()) return null
			this.editor_owner_add()
			if (this.editor_tag_take()) $mol_wire_async(this).editor_commit()
			return null
		}

		editor_commit() {
			const draft = this.editor_draft()
			if (!draft) return

			const { done_column, today } = this.board()
			const change = $trip2gtasks_board_edit_meta(draft.before, draft.after, done_column, today)
			const body = draft.description !== draft.original
			if ($trip2gtasks_board_edit_empty(change) && !body) return this.editor_close()

			this.editor_patch({ busy: true, error: '' })

			try {
				let hash: string | undefined = draft.hash

				if (body) {
					const text = draft.description.endsWith('\n') ? draft.description : draft.description + '\n'
					const upsert = { path: draft.path, content: draft.head + text, expectedHash: hash }
					if (!this.apply(draft.path, { upsert })) return this.editor_close()
					hash = undefined
				}

				for (const upsert of this.new_tag_notes(draft.after.tags)) {
					if (!this.apply(upsert.path, { upsert })) return this.editor_close()
				}

				if (!$trip2gtasks_board_edit_empty(change)) {
					const meta = { path: draft.path, set: change.set, unset: change.unset, expectedHash: hash }
					if (!this.apply(draft.path, { meta })) return this.editor_close()
				}

				this.editor_close()
			} catch (error) {
				if ($mol_promise_like(error)) $mol_fail_hidden(error)
				this.editor_close()
				if (error instanceof $trip2gtasks_gql_error) return this.signed_out()
				this.editor_draft(draft)
				this.editor_patch({ busy: false, error: (error as Error).message })
			}
		}

		signed_out() {
			$trip2gtasks_env_reload(notice_key, { title: this.refused_label(), text: this.signed_out_label(), tone: 'bad' })
		}

		forget(path: string) {
			const { [path]: _, ...rest } = this.moves()
			this.moves(rest)
			const { [path]: __, ...kept } = this.placed()
			this.placed(kept)
			const { [path]: ___, ...estimated } = this.estimates()
			this.estimates(estimated)
		}

		conflict(path: string) {
			this.forget(path)
			this.notice({ title: this.conflict_label(), text: path, tone: 'warn' })
			$trip2gtasks_gql_marker_bump()
		}

		save(card: $trip2gtasks_board_card, status: string) {
			const note = $trip2gtasks_board_read({ paths: [card.path] }, { revalidate: false }).notePaths[0]
			if (!note) throw new Error(card.path)

			if (($trip2gtasks_frontmatter_value(note.content, 'status') ?? '') !== card.status) return this.conflict(card.path)

			const { done_column, today } = this.board()
			const { set, unset } = $trip2gtasks_board_status_meta(card.status, status, done_column, today)
			const meta = { path: card.path, set, unset, expectedHash: note.latestContentHash }

			this.apply(card.path, { meta })
		}

		apply(path: string, ...changes: NoteChangeInput[]) {
			const res = $trip2gtasks_board_save({ input: { changes } }).updateNotes

			switch (res.__typename) {
				case 'UpdateNotesSuccessPayload': {
					const warnings = res.updated.flatMap(note => note.warnings.filter(warning => warning.level !== 'INFO').map(warning => `${warning.level}: ${warning.message}`))
					if (warnings.length) this.notice({ title: this.saved_warning_label(), text: warnings.join('\n'), tone: 'warn' })
					return true
				}
				case 'UpdateNotesHashMismatchPayload':
					this.conflict(path)
					return false
				case 'UpdateNotesPatchNotFoundPayload':
					throw new Error(path)
				case 'ErrorPayload':
					throw new Error(res.message)
			}
		}

	}

}

namespace $.$$ {

	export class $trip2gtasks_bars extends $.$trip2gtasks_bars {

		override bars() {
			return Array.from({ length: this.total() }, (_, index) => this.Bar(index))
		}

		override bar_filled(index: number) {
			return index < this.filled()
		}

		override bar_height(index: number) {
			return `${Math.round((index + 1) / this.total() * 100)}%`
		}

	}

}

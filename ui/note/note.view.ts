namespace $.$$ {

	export class $trip2gtasks_note extends $.$trip2gtasks_note {

		@$mol_mem
		override sub() {
			const body = this.$.$mol_dom_parse(this.html(), 'text/html').body
			for (const link of body.querySelectorAll('a[href]')) {
				link.setAttribute('href', $trip2gtasks_env_url(link.getAttribute('href')!))
				link.setAttribute('target', '_top')
			}
			for (const image of body.querySelectorAll('img[src]')) {
				image.setAttribute('src', $trip2gtasks_env_url(image.getAttribute('src')!))
			}
			return [...body.childNodes]
		}

	}

}

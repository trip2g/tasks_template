#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
state=${DEMO_STATE:-"$here/.state"}
name=${DEMO_CONTAINER:-tasks-demo}
image=${TRIP2G_IMAGE:-ghcr.io/trip2g/trip2g:latest}
app_port=${DEMO_APP_PORT:-18086}
front_port=${DEMO_PORT:-18087}
user=${DEMO_USER:-demo}
password_file=${DEMO_PASSWORD_FILE:-"$state/password"}

hex() {
	od -A n -t x1 -N "$1" /dev/urandom | tr -d ' \n'
}

down() {
	docker rm -f "$name" > /dev/null 2>&1 || true
	if [ -f "$state/caddy.pid" ]; then
		kill "$(cat "$state/caddy.pid")" > /dev/null 2>&1 || true
		rm -f "$state/caddy.pid"
	fi
}

up() {
	down
	mkdir -p "$state"
	chmod 700 "$state"

	if [ ! -s "$password_file" ]; then
		umask 077
		hex 12 > "$password_file"
	fi
	token="t2g_$(hex 32)"

	if [ ! -f "$repo/dist/tasks.js" ] || [ -n "${DEMO_REBUILD:-}" ]; then
		(cd "$repo" && npm run --silent build > /dev/null)
	fi

	rm -rf "$state/build"
	mkdir -p "$state/build/stack"
	"$repo/scripts/demo_vault.sh" "$state/build/stack/vault" "/_demo/tasks.js"
	cp -R "$here/demo/." "$state/build/stack/vault/"
	cp "$here/stack/Dockerfile" "$here/stack/entrypoint.sh" "$state/build/stack/"
	docker build -q --build-arg "TRIP2G_IMAGE=$image" -t "$name:local" "$state/build/stack" > /dev/null

	rm -rf "$state/static"
	mkdir -p "$state/static"
	cp "$repo/dist/tasks.js" "$state/static/tasks.js"

	docker run -d --name "$name" -p "127.0.0.1:$app_port:8080" \
		-e "JWT_SECRET=$(hex 32)" -e "DATA_ENCRYPTION_KEY=$(hex 16)" \
		-e "OWNER_PERSONAL_TOKEN_VALUE=$token" -e "PUBLIC_URL=${DEMO_PUBLIC_URL:-http://127.0.0.1:$front_port}" \
		-e 'FEATURES={}' "$name:local" > /dev/null

	hash=$(caddy hash-password --plaintext "$(cat "$password_file")")
	umask 077
	cat > "$state/Caddyfile" <<CADDY
{
	admin off
	auto_https off
}
http://:$front_port {
	bind 127.0.0.1
	basic_auth {
		$user $hash
	}
	handle /_demo/* {
		uri strip_prefix /_demo
		root * $state/static
		file_server
	}
	reverse_proxy 127.0.0.1:$app_port {
		header_up Authorization "Bearer $token"
	}
}
CADDY
	caddy start --config "$state/Caddyfile" --adapter caddyfile --pidfile "$state/caddy.pid" > "$state/caddy.log" 2>&1

	i=0
	until docker logs "$name" 2>&1 | grep -q 'demo: the vault is loaded'; do
		i=$((i + 1))
		if [ "$i" -gt 120 ]; then
			docker logs "$name" >&2
			echo "demo: the vault did not load" >&2
			exit 1
		fi
		sleep 2
	done
	echo "demo: http://127.0.0.1:$front_port  user $user  password in $password_file"
}

case ${1:-up} in
	up) up ;;
	down) down ;;
	*) echo "usage: stack.sh [up|down]" >&2; exit 2 ;;
esac

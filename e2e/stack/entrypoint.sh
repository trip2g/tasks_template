#!/bin/sh
set -eu

mkdir -p "$(dirname "$DB_FILE")" "$STORAGE_LOCAL_DIR"

/trip2g &
server=$!

i=0
until wget -q -O /dev/null "http://${INTERNAL_LISTEN_ADDR}/readyz"; do
    i=$((i + 1))
    if [ "$i" -gt 150 ]; then
        echo "demo: trip2g did not come up" >&2
        exit 1
    fi
    sleep 2
done

tmp=/tmp/onboarding
rm -rf "$tmp"
mkdir -p "$tmp/base"
wget -q -O "$tmp/vault.zip" --header "Authorization: Bearer $OWNER_PERSONAL_TOKEN_VALUE" \
    "http://127.0.0.1:8080/_system/onboarding-vault?name=demo"
unzip -q "$tmp/vault.zip" -d "$tmp"
mv "$tmp/demo/.obsidian" "$tmp/base/.obsidian"
cp -R /vault/. "$tmp/base/"
cd "$tmp/base"

node -e '
  const fs = require("fs");
  const p = ".obsidian/plugins/trip2g/data.json";
  const d = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const dir of d.syncDirs || []) {
    dir.apiUrl = "http://127.0.0.1:8080";
  }
  fs.writeFileSync(p, JSON.stringify(d, null, 2) + "\n");
'

node .obsidian/plugins/trip2g/trip2g-sync.mjs .
cd /
rm -rf "$tmp"
echo "demo: the vault is loaded"

wait "$server"

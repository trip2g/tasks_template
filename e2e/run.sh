#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)

"$here/stack.sh" up
status=0
(cd "$repo" && npx playwright test -c e2e/playwright.config.ts "$@") || status=$?
"$here/stack.sh" down
exit $status

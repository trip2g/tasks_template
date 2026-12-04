#!/bin/sh
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$repo/dist"
cp "$repo/_layouts/helpers.html" "$repo/queries/helper_tasks.md" "$repo/dist/"

#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")"
test -f public/assets/scene.json
"${TSC:-../gallery/node_modules/.bin/tsc}" -p web
cp web/index.html web/favicon.svg web/*.wgsl web/style.css LICENSE SOURCE_NOTICE.md dist/
mkdir -p dist/assets
cp public/assets/* dist/assets/

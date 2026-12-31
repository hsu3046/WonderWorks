#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Local Noto CJK Korean subsets. Rerun after editing Korean text.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/fonts
text=$(mktemp)
trap 'rm -f "$text"' EXIT
cat index.html src/*.ts src/*.css tools/listen.html tools/sounds.py > "$text"
for entry in SansCJK-Regular SerifCJK-Bold; do
  pyftsubset "/usr/share/fonts/opentype/noto/Noto$entry.ttc" --font-number=1 \
    --text-file="$text" --unicodes='U+0020-007E,U+00B7,U+00D7,U+2190,U+2192' \
    --flavor=woff2 --output-file="public/fonts/$entry.woff2" --name-IDs='0,1,2,4,6,13,14'
done

#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Keep the text subset and its OFL notice together.
set -eu
in=../../projects/chromatography/public/fonts
out=public/karst
python3 -m fontTools.subset "$in/GowunBatang-Regular.ttf" --text-file=src/language.ts --unicodes='U+0020-007F' \
  --flavor=woff2 --layout-features='*' --output-file="$out/gowun.woff2"
cp "$in/OFL-GowunBatang.txt" "$out"

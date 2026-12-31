#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# The uncut CC0 originals stay outside the work. See SOURCE_NOTICE.md.
set -euo pipefail
cd "$(dirname "$0")/.."
cache="${1:-../../local-assets/labyrinth}"
scripts="${2:-${WONDER_MUSIC_SFX_SCRIPTS:-}}"
if [[ ! -f "$scripts/cut_audio.mjs" || ! -f "$scripts/measure_audio.mjs" ]]; then
  echo 'Set WONDER_MUSIC_SFX_SCRIPTS to the wonder-music-sfx scripts directory.' >&2
  exit 1
fi
mkdir -p "$cache" public/sound
for id in 0514 0541 1318 1387 2856; do
  if [[ ! -s "$cache/$id.wav" ]]; then
    curl -fsSL "https://bigsoundbank.com/UPLOAD/bwf-en/$id.wav" -o "$cache/$id.wav"
  fi
done
# Filter distant rumble out of the two pairs of heel and toe contacts.
for id in 0514 1318 0541; do
  hz=70
  if [[ "$id" = 0541 ]]; then hz=385; fi
  ffmpeg -nostdin -v error -y -i "$cache/$id.wav" -af "highpass=f=$hz" "$cache/$id-dry.wav"
done
function cut_take {
  node "$scripts/cut_audio.mjs" once "$cache/$1.wav" "public/sound/$2.wav" \
    --from "$3" --length "$4" --loud "$5" --fade .051
}
cut_take 1318-dry heel1 14.49 .231 -28
cut_take 1318-dry heel2 29.115 .237 -28
cut_take 1318-dry heel3 40.571 .246 -28
cut_take 0514-dry step1 .354 .295 -32.5
cut_take 0514-dry step2 1.07 .294 -32.5
cut_take 0514-dry step3 7.49 .31 -32.5
cut_take 0541-dry chalk1 16.965 .36 -26
cut_take 0541-dry chalk2 20.058 .38 -26
cut_take 0541-dry chalk3 15.826 .409 -26
cut_take 1387 drop1 6.21 .368 -26
cut_take 1387 drop2 10.313 .341 -26
cut_take 1387 drop3 14.455 .332 -26
node "$scripts/cut_audio.mjs" bed "$cache/2856.wav" public/sound/torch.m4a --from 5 --length 12 --overlap 2 --rms -23
node "$scripts/measure_audio.mjs" public/sound/*.wav
node "$scripts/measure_audio.mjs" public/sound/torch.m4a --loop --loop-length 10

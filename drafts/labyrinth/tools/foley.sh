#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# The "takes" directory contains the original Sound WAVs, never published.
set -euo pipefail
cd "$(dirname "$0")/.."
takes=${1:?Supply the private WAV folder}
scripts="${2:-${WONDER_MUSIC_SFX_SCRIPTS:-}}"
if [[ ! -f "$scripts/cut_audio.mjs" || ! -f "$scripts/measure_audio.mjs" ]]; then
  echo 'Set WONDER_MUSIC_SFX_SCRIPTS to the wonder-music-sfx scripts directory.' >&2
  exit 1
fi
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p public/sound
for name in gull hands steps crumbs spool ruin coast resonate stone; do
  case "$name" in
    gull) filter='highpass=f=405,lowpass=f=7700';;
    steps) filter='highpass=f=69';;
    ruin) filter='highpass=f=103,lowpass=f=11800';;
    coast) filter='highpass=f=186,highshelf=g=5:f=2700,lowpass=f=9500';;
    stone) filter='highpass=f=62,highshelf=f=219:g=12';;
    *) filter='highpass=f=250,lowpass=f=14900';;
  esac
  ffmpeg -v error -nostdin -i "$takes/$name.wav" -af "$filter" -c:a pcm_f32le "$stage/$name.wav"
done
cut_take() {
  node "$scripts/cut_audio.mjs" once "$stage/$1.wav" "public/sound/$2.wav" \
    --from "$3" --length "$4" --loud "$5" --fade "${6:-.037}"
}
cut_take gull call 4.81 1.488 -28 .197
cut_take hands snip1 .113 .28 -27
cut_take hands snip2 .75 .43 -27
cut_take hands erase 11.53 .82 -27
cut_take hands paper1 13.02 .66 -31 .143
cut_take hands paper2 13.62 .59 -31
cut_take hands paper3 14.242 .784 -31
cut_take hands line1 8.87 .377 -28 .132
cut_take hands line2 9.22 .51 -28
cut_take hands line3 9.865 .465 -28
cut_take steps wet1 .305 .509 -30
cut_take steps wet2 2.232 .463 -30
cut_take steps wet3 4.08 .462 -30
cut_take steps wet4 6.828 .48 -30
cut_take steps wet5 9.68 .559 -30
cut_take spool pull1 .277 .672 -27
cut_take spool pull2 2.736 .852 -27
cut_take spool pull3 4.621 .474 -27
cut_take crumbs crust1 .958 .238 -31 .143
cut_take crumbs crust2 1.259 .286 -31
cut_take crumbs crust3 1.714 .36 -31
cut_take crumbs scatter1 2.9 .571 -31
cut_take crumbs scatter2 3.631 .536 -31 .143
cut_take crumbs scatter3 4.563 .628 -31 .143
cut_take ruin chip1 .2 1.02 -27
cut_take ruin chip2 4.23 1.09 -27
cut_take ruin grit 6.09 1.36 -29
cut_take resonate ping1 .468 1.475 -31 .16
cut_take resonate ping2 3.14 1.376 -31 .16
cut_take resonate ping3 6.37 1.541 -31 .16
node "$scripts/cut_audio.mjs" bed "$stage/stone.wav" public/sound/stone.m4a --from 1.23 --length 12 --overlap 2 --rms -24
node "$scripts/cut_audio.mjs" bed "$stage/coast.wav" public/sound/coast.m4a --from .32 --length 17 --overlap 3 --rms -24
node "$scripts/measure_audio.mjs" public/sound/*.wav
for name in stone coast; do
  duration=10; if [[ "$name" == coast ]]; then duration=14; fi
  node "$scripts/measure_audio.mjs" "public/sound/$name.m4a" --loop --loop-length "$duration"
done

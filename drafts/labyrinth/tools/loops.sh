#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Optional PCM copies of the three beds for the downloadable foley kit.
# These cuts match the in-game AACs and come directly from the source WAVs.
set -euo pipefail
takes=${1:?Sound WAV folder}
cc0=${2:?BigSoundBank WAV folder}
destination=${3:?Output WAV folder}
scripts="${4:-${WONDER_MUSIC_SFX_SCRIPTS:-}}"
if [[ ! -f "$scripts/cut_audio.mjs" || ! -f "$scripts/measure_audio.mjs" ]]; then
  echo 'Set WONDER_MUSIC_SFX_SCRIPTS to the wonder-music-sfx scripts directory.' >&2
  exit 1
fi
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$destination"
ffmpeg -v error -nostdin -i "$takes/stone.wav" -af 'highpass=f=62,highshelf=f=219:g=12' -c:a pcm_f32le "$stage/stone.wav"
ffmpeg -v error -nostdin -i "$takes/coast.wav" -af 'highpass=f=186,highshelf=g=5:f=2700,lowpass=f=9500' -c:a pcm_f32le "$stage/coast.wav"
node "$scripts/cut_audio.mjs" bed "$stage/stone.wav" "$destination/stone.wav" --from 1.23 --length 12 --overlap 2 --rms -24
node "$scripts/cut_audio.mjs" bed "$stage/coast.wav" "$destination/coast.wav" --from .32 --length 17 --overlap 3 --rms -24
node "$scripts/cut_audio.mjs" bed "$cc0/2856.wav" "$destination/torch.wav" --from 5 --length 12 --overlap 2 --rms -23
for name in stone coast torch; do
  node "$scripts/measure_audio.mjs" "$destination/$name.wav" --loop
done

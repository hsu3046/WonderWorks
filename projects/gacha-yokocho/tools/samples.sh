#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Local CC0 originals. Run this from the work directory after obtaining the sources in SOURCE_NOTICE.md.
set -eu
dir="${1:-../../docs/validation/gacha-yokocho/research}"
slice_effect() {
 ffmpeg -loglevel error -y -ss "$2" -i "$dir/$1.mp3" -t "$3" -af "highpass=f=80,volume=$4dB,afade=t=in:d=0.001,afade=t=out:st=$5:d=0.035" -ar 44100 -ac 1 -c:a aac -b:a 128k -movflags +faststart "public/sounds/$6.m4a"
}
slice_effect 0341 0.09 0.74 2 0.7 coin
slice_effect 0193 0.147 0.82 -2 0.78 change
slice_effect 2899 0.211 0.54 -2 0.5 lid
slice_effect 2667 0.409 0.295 -1 0.256 gear

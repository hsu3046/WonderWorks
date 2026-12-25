#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Make the files this page plays from the finished films in motion-samples/out.
#   NN.mp4       the whole film with sound, for the screen
#   NN-loop.mp4  the whole film, small and silent, for the wall
#   NN.jpg       one frame of it, shown until the loop starts
# Pass two-digit numbers to encode only those films.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
films="$here/../../motion-samples/out"
out="$here/src/films"
# The second each poster is taken from: the frame that says most about the film.
posters=(10.5 9.5 5.5 9.0 11.9 9.0 11.0 7.5 11.0 2.4 5.0 6.4 3.5 5.4 12.5 12.5 9.5 7.5 11.7 2.5)

encode() {
  local n=$1 at=$2 source peak=10
  [[ $n == 05 ]] && peak=16  # its halftone dots turn to mud below this
  source=$(ls "$films/$n-"*.mp4)
  ffmpeg -v error -y -i "$source" -map 0:v -map 0:a -c:v libx264 -preset slow -crf 23 -maxrate ${peak}M -bufsize $((peak * 2))M \
    -g 120 -pix_fmt yuv420p -c:a copy -movflags +faststart "$out/$n.mp4"
  # Even sides, about 300,000 pixels whatever the shape, at 30 frames or the film's own 24.
  ffmpeg -v error -y -i "$source" -an -vf "scale=w='2*round(sqrt(300000*iw/ih)/2)':h='2*round(sqrt(300000*ih/iw)/2)':flags=lanczos,fps='min(source_fps,30)'" \
    -c:v libx264 -preset slow -crf 27 -maxrate 1400k -bufsize 2800k -pix_fmt yuv420p -movflags +faststart "$out/$n-loop.mp4"
  ffmpeg -v error -y -ss "$at" -i "$source" -frames:v 1 \
    -vf "scale=w='2*round(sqrt(300000*iw/ih)/2)':h='2*round(sqrt(300000*ih/iw)/2)':flags=lanczos" -q:v 4 "$out/$n.jpg"
  echo "$n done"
}
export -f encode; export films out

mkdir -p "$out"
for i in $(seq 1 20); do
  n=$(printf %02d "$i")
  [[ $# -eq 0 || " $* " == *" $n "* ]] && echo "$n ${posters[$((i - 1))]}"
done | nice -n 15 xargs -P 2 -L 1 bash -c 'set -euo pipefail; encode "$0" "$1"'

#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Cut the gallery preview from the finished films: three seconds of all twenty side by side,
# then 1.35 seconds of each. 1200 × 800, 30 frames a second, silent.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
films="$here/../../motion-samples/out"
out="$here/../gallery/public/media/previews/motion-reel"
starts=(6.6 8.3 5.0 2.0 11.0 1.8 4.9 5.2 10.4 1.4 8.2 4.0 2.6 3.5 11.5 10.0 7.2 6.8 10.9 2.2)

inputs=() graph= wall= spots= reel=
for i in $(seq 0 19); do
  source=$(ls "$films/$(printf %02d $((i + 1)))-"*.mp4)
  at=${starts[$i]}
  # A cut falls every 40.5 frames, so clips last 40 and 41 frames in turn.
  inputs+=(-ss "$(printf %.1f "$(bc <<< "$at - 0.8")")" -t 3.2 -i "$source" -ss "$at" -t 1.5 -i "$source")
  graph+="[$((2 * i)):v]fps=30,scale=238:198:force_original_aspect_ratio=increase:flags=lanczos,crop=238:198,pad=240:200:1:1:0x0f0e0d,setsar=1,trim=end_frame=90[w$i];"
  graph+="[$((2 * i + 1)):v]fps=30,scale=1200:800:force_original_aspect_ratio=decrease:flags=lanczos,pad=1200:800:-1:-1:0x0f0e0d,setsar=1,trim=end_frame=$((40 + i % 2)),setpts=N/30/TB[c$i];"
  wall+="[w$i]" spots+="${spots:+|}$((i % 5 * 240))_$((i / 5 * 200))" reel+="[c$i]"
done
graph+="${wall}xstack=inputs=20:layout=$spots,setpts=N/30/TB[wall];[wall]${reel}concat=n=21,format=yuv420p[v]"

nice -n 15 ffmpeg -v error -y "${inputs[@]}" -filter_complex "$graph" -map '[v]' -r 30 -c:v libx264 -preset slow -crf 22 -maxrate 4500k -bufsize 9000k \
  -movflags +faststart "$out.mp4"
ffmpeg -v error -y -ss 1.5 -i "$out.mp4" -frames:v 1 -q:v 3 "$out.jpg"

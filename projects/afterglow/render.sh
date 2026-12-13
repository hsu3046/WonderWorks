#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-only
# © 2026 AIB Inc. https://www.aib.vote
set -euo pipefail
cd "$(dirname "$0")"
make out/render
mkdir -p out
master=out/Afterglow-4K.mp4
encode=(-c:v libx264 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an)
check_movie() {
    local frames
    frames=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$1")
    [[ "$frames" = 960 ]] || { echo "Expected 960 frames, received $frames" >&2; exit 1; }
}
# Install each file only after its encoder finishes successfully.
if [[ "${1:-}" != --encode-only ]]; then
    out/render 3840 1608 32 0 960 1 | ffmpeg -v error -y -f rawvideo -pixel_format rgba \
        -video_size 3840x1608 -framerate 24 -i - -vf scale=out_color_matrix=bt709 \
        "${encode[@]}" -preset fast -crf 14 out/master.tmp.mp4
    check_movie out/master.tmp.mp4
    mv out/master.tmp.mp4 "$master"
fi
check_movie "$master"
ffmpeg -v error -y -i "$master" -vf scale=1920:804:flags=lanczos "${encode[@]}" \
    -g 24 -preset slow -crf 17 -maxrate 12M -bufsize 18M out/web.tmp.mp4
check_movie out/web.tmp.mp4
mv out/web.tmp.mp4 out/afterglow.mp4
ffmpeg -v error -y -ss 14 -i "$master" -frames:v 1 -vf scale=1920:804:flags=lanczos -q:v 2 out/poster.jpg
ffmpeg -v error -y -ss 10 -t 6 -i "$master" -vf scale=960:402:flags=lanczos "${encode[@]}" \
    -preset slow -crf 20 out/preview.mp4

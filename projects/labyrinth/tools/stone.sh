#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Convert Poly Haven's CC0 maps for the renderer. Heavy sources stay out of the app.
set -euo pipefail
cd "$(dirname "$0")/.."
cache="${1:-../../local-assets/labyrinth}"
mkdir -p "$cache" public/stone
pack() {
  local id=$1 name=$2 size=$3 channel res
  for channel in diff nor_gl arm disp; do
    res=$size
    if [[ "$channel" = arm || "$channel" = disp ]]; then res=1k; fi
    if [[ ! -s "$cache/${id}_${channel}.jpg" ]]; then
      curl -fLsS "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/$res/$id/${id}_${channel}_${res}.jpg" -o "$cache/${id}_${channel}.jpg"
    fi
  done
  convert "$cache/${id}_diff.jpg" -strip -quality 86 "public/stone/$name.webp"
  convert "$cache/${id}_nor_gl.jpg" -strip -sampling-factor 4:4:4 -quality 87 "public/stone/$name-normal.jpg"
  # The R and G channels of ARM are occlusion and roughness. Use the third for elevation.
  convert "$cache/${id}_arm.jpg" -channel RG -separate +channel \
    \( "$cache/${id}_disp.jpg" -channel R -separate +channel \) -combine \
    -strip -sampling-factor 4:4:4 -quality 90 "public/stone/$name-surface.jpg"
}
pack sandstone_blocks_05 wall 2k
pack cobblestone_floor_03 floor 2k
pack rock_boulder_dry rock 1k
if [[ -s ../../projects/fog-mountain/public/assets/crust-colour.webp ]]; then
  cp ../../projects/fog-mountain/public/assets/crust-colour.webp public/stone/lichen.webp
elif [[ ! -s public/stone/lichen.webp ]]; then
  echo 'Include the supplied Mossy Rock colour map (public/stone/lichen.webp).' >&2
  exit 1
fi
hdr="$cache/cape_hill_4k.hdr"
if [[ ! -s "$hdr" ]]; then
  curl -fLsS 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/cape_hill_4k.hdr' -o "$hdr"
fi
node tools/horizon.mjs "$hdr"

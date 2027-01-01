#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Run from the work directory. Store unmodified originals OUTSIDE the project.
set -eu
cache=${1:?Give a scratch directory}
out=public/karst
mkdir -p "$cache" "$out" public/sounds
fetch() {
  if [ ! -s "$cache/$1" ]; then
    curl --fail --location --silent --show-error "$2" -o "$cache/$1.part"
    mv "$cache/$1.part" "$cache/$1"
  fi
  expected=$(awk -v name="$1" '$2 == name { print $1 }' scripts/originals.sha256)
  if [ -z "$expected" ] || [ "$expected" != "$(sha256sum "$cache/$1" | cut -d ' ' -f 1)" ]; then
    echo "Unexpected source file: $1. Check its origin and license." >&2
    exit 1
  fi
}
for name in stalagmite stalactite; do
  fetch "$name.glb" "https://grab3d.com/dl/$name/$name.glb"
done
fetch salt.glb "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-033/997b65c1df8d4fc68ddc2cfc50252745.glb"
bat=https://raw.githubusercontent.com/marginsystems/the-lost-storm/main/public/models
fetch bat "$bat/creatures/bat.glb"
fetch wing "$bat/animations/bat/Bat_Flying.glb"
cp "$cache/bat" "$out/bat.glb"
cp "$cache/wing" "$out/flight.glb"
cp ../../projects/aquarium/public/fish/kawamutsu_lo.glb "$out/chub.glb"
cp ../../projects/aquarium/public/fish/dojou_lo.glb "$out/loach.glb"
cp ../../projects/aquarium/public/objects/vallis.glb "$out/vallis.glb"
cp ../../projects/moonlit-river/public/assets/leaves.webp "$out/leaves.webp"
for rock in marble_cliff_06 rock_face_03 rock_08; do
  url="https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/$rock/$rock"
  fetch "$rock.jpg" "${url}_diff_1k.jpg"
  fetch "${rock}_nor_gl.jpg" "${url}_nor_gl_1k.jpg"
  fetch "${rock}_arm.jpg" "${url}_arm_1k.jpg"
  # Pack roughness in the blue channel of each tangent-space normal map.
  convert "$cache/$rock.jpg" -strip -quality 82 "$out/$rock.webp"
  convert \( "$cache/${rock}_nor_gl.jpg" -channel RG -separate +channel \) \
    \( "$cache/${rock}_arm.jpg" -channel G -separate +channel \) -combine -strip -quality 90 "$out/$rock-n.webp"
done
for kind in colour normal; do
  convert "../../projects/moonlit-river/public/assets/river_small_rocks-$kind.webp" -resize 768x768 -quality 82 "$out/bed-$kind.webp"
done
fetch cave.mp3 "https://cdn.freesound.org/previews/609/609161_938246-hq.mp3"
fetch waterfall.mp3 "https://cdn.freesound.org/previews/442/442479_5902878-hq.mp3"
# The transition over the loop seam is a two-second constant-power crossfade.
cut_bed() {
  ffmpeg -abort_on empty_output -v error -y -ss 5 -t "$2" -i "$cache/$1.mp3" -ss 3 -t 2 -i "$cache/$1.mp3" \
    -filter_complex "[0:a][1:a]acrossfade=d=2:c1=qsin:c2=qsin,volume=$3dB" \
    -ar 48000 -c:a aac -b:a 128k "public/sounds/$1.m4a"
}
cut_bed cave 33 8
cut_bed waterfall 16 12

for id in 0510 0514 0690 1529 1530 1532 2891; do
  fetch "$id.mp3" "https://bigsoundbank.com/UPLOAD/mp3/$id.mp3"
done
python3 scripts/foley.py "$cache"

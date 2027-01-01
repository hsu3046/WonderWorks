#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Raw generated bodies -> public/walker.glb and public/dress.glb. Needs Blender 5.2, cwebp and the scripts of the wonder-blender-models skill.
#   tools/build.sh raw.glb work-folder skill-scripts-folder
# TOP=raw-top.glb before the command makes the second body as well, the one in a plain top. Its neck is fitted to the first.
# Her hands come from another file: SAMPLE=human_base_meshes_bundle.blend before the command makes public/hand.glb as well.
set -e
here=$(cd "$(dirname "$0")" && pwd); raw=$1; work=$2; skill=$3; blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender} --background --python"
$blender "$here/prepare.py" -- "$raw" "$work/prepared.glb"
[ -n "$KEEP_BAKE" ] || $blender "$skill/reduce_and_bake.py" -- "$work/prepared.glb" --out "$work/full" --front=-y --near 30000 --texture 2048 --shade 16 \
  --region head sphere:0,0,1.49,.17 1.9 2 --region hands mirror-sphere:.585,-.01,.91,.11 1.7 1.5 --one-chart head
$blender "$here/paint.py" -- "$work/full/near.glb" "$work/full/painted.glb" "$work/full/parts.png"
$blender "$skill/rig_humanoid.py" -- "$work/full/painted.glb" --joints "$here/joints.json" --out "$work/full/rigged.glb" \
  --rigid head=box:-.13,-.16,1.385,.13,.16,1.65 --half elbow,knee --smooth 10
$blender "$here/pins.py" -- "$work/full/rigged.glb" "$here/joints.json" "$here/../src/body.json"
mkdir -p "$here/../public"; cd "$here/.."
node tools/cut.mjs "$work/full/rigged.glb" "$work/full/cut.glb" src/body.json "$work/full/parts.png"
node tools/hair.mjs "$work/full/cut.glb" "$work/full/combed.glb" src/scalp.json
cwebp -quiet -lossless -z 9 "$work/full/parts.png" -o public/parts.webp
node "$skill/pack_glb.mjs" "$work/full/combed.glb" public/walker.glb --texture 2048 --data-texture 1024
if [ -n "$TOP" ]; then
  mkdir -p "$work/top"
  $blender "$here/prepare.py" -- "$TOP" "$work/top/prepared.glb" "$work/top/place.json"
  [ -n "$KEEP_BAKE" ] || $blender "$skill/reduce_and_bake.py" -- "$work/top/prepared.glb" --out "$work/top/bake" --front=-y --near 18000 --texture 2048 --shade 16 --region neck sphere:0,0,1.33,.1 1.7 1.6
  $blender "$here/plain.py" -- "$work/top/bake/near.glb" "$work/top/place.json" "$work/full/painted.glb" "$work/top/painted.glb" "$work/top/parts.png"
  $blender "$skill/rig_humanoid.py" -- "$work/top/painted.glb" --joints "$here/joints.json" --out "$work/top/rigged.glb" --half elbow,knee --smooth 6
  $blender "$here/pins.py" -- "$work/top/rigged.glb" "$here/joints.json" "$here/../src/body.json" waist
  node tools/cut.mjs "$work/top/rigged.glb" "$work/top/cut.glb" src/body.json "$work/top/parts.png" plain
  node tools/join.mjs "$work/full/cut.glb" "$work/top/cut.glb" "$work/top/joined.glb"
  cwebp -quiet -lossless -z 9 "$work/top/parts.png" -o public/dress-parts.webp
  node "$skill/pack_glb.mjs" "$work/top/joined.glb" public/dress.glb --texture 1024 --data-texture 1024
fi
if [ -n "$SAMPLE" ]; then
  "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup "$SAMPLE" --python tools/hand.py -- src/hand.json "$work/hand.glb"
  node "$skill/pack_glb.mjs" "$work/hand.glb" public/hand.glb
fi
# The room behind the gate comes out of numbers alone. Its light takes about a minute.
for script in backstage surfaces; do "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python "tools/$script.py" -- "$work/$([ $script = surfaces ] && echo surfaces.pgm || echo room)" $([ $script = backstage ] && echo 256); done
node "$skill/pack_glb.mjs" "$work/room/room.glb" public/backstage.glb
cwebp -quiet -q 45 -m 6 "$work/surfaces.pgm" -o public/surfaces.webp

#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
set -eu
cd "$(dirname "$0")"/..
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
D="${MODEL_OUT:-model-out}"
mkdir -p "$D" public
"$B" --background --factory-startup -t 3 --python-exit-code 1 --python models/sew.py -- "$D"
node tools/pack_glb.mjs "$D/friends.glb" public/friends.glb --keep-pictures --normal-bits 16

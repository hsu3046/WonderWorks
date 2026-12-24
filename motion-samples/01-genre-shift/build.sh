#!/bin/zsh
# Rebuild the film from nothing: outlines, 3D frames, finishing, sound, encode.
set -eu
here=${0:A:h}
cache=${MOTION_CACHE:-$HOME/.cache/motion-samples}
python=$cache/venv/bin/python
$python $here/glyphs.py
$here/render3d.sh
$python $here/comp.py
$python $here/sound.py
$python $here/../common/deliver.py $cache/work/01/picture $cache/work/01/sound.wav $here/../out/01-genre-shift.mp4 --frames 972

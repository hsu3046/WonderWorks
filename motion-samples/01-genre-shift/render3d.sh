#!/bin/zsh
# Full-resolution frames for every 3D shot. Finished frames are skipped, so this can resume.
set -u
here=${0:A:h}
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
shot() {
  local began=$SECONDS
  $here/../common/turn.sh $blender -b --factory-startup --python $here/$1.py -- --name $2 --start 0 --stop $3 --samples $4 ${@:5} \
    | grep -iE "error|traceback" 
  echo "$2 $((SECONDS - began))s"
}
shot toy toy 162 16
shot ocean ocean 162 28
shot arena arena 162 20
shot thriller thriller 162 28
shot thriller q-thriller 162 28 --mode question --border 0,0,1920,212
shot toy q-toy 162 16 --mode question --border 0,208,1920,392
shot arena q-arena 162 20 --mode question --border 0,733,1920,1080

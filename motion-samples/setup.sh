#!/bin/zsh
# Fetch the skill, the Python packages and the fonts into the cache. Safe to run again.
set -eu
cache=${MOTION_CACHE:-$HOME/.cache/motion-samples}
commit=3f7836b6b7b49f09c4b9768d8930b1ca8004164b
mkdir -p $cache/fonts
if [[ ! -d $cache/cinetic-studio ]]; then
  temp=$(mktemp -d)
  git clone --quiet https://github.com/Leonxlnx/cinetic.git $temp/cinetic
  git -C $temp/cinetic checkout --quiet $commit
  studio=$(dirname $(find $temp/cinetic -path '*scripts/lettering.py' | head -1))/..
  cp -R $studio $cache/cinetic-studio
  cp $temp/cinetic/LICENSE $cache/cinetic-studio/LICENSE
  print $commit > $cache/cinetic-studio.sha
fi
[[ -x $cache/venv/bin/python ]] || python3.14 -m venv $cache/venv
$cache/venv/bin/python -c 'import cv2, numpy, scipy, skia, uharfbuzz' 2>/dev/null ||
  $cache/venv/bin/python -m pip install --quiet numpy==2.5.5 scipy==1.18.1 skia-python==144.1 uharfbuzz==0.57.0 opencv-python-headless==5.1.0.95
base=https://raw.githubusercontent.com/google/fonts/main/ofl
font() { [[ -s $cache/fonts/$2 ]] || curl -fsSL -o $cache/fonts/$2 $base/$1; }
for w in Regular Medium SemiBold Bold Black; do font barlow/Barlow-$w.ttf Barlow-$w.ttf; done
for w in Bold Black; do font barlowcondensed/BarlowCondensed-$w.ttf BarlowCondensed-$w.ttf; done
font 'bricolagegrotesque/BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf' BricolageGrotesque.ttf
font 'geistmono/GeistMono%5Bwght%5D.ttf' GeistMono.ttf
for w in Regular Italic; do font instrumentserif/InstrumentSerif-$w.ttf InstrumentSerif-$w.ttf; done
for w in Regular Bold; do font silkscreen/Silkscreen-$w.ttf Silkscreen-$w.ttf; done
for f in barlow barlowcondensed bricolagegrotesque geistmono instrumentserif silkscreen; do font $f/OFL.txt OFL-$f.txt; done

"""Compress the drawn textures for the page.

python3 model/encode.py <folder of drawn textures> <src/assets> [layer…]     needs Pillow with AVIF

Relief keeps full colour resolution, because its channels hold a direction and a height and not a colour.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import shutil
import sys
from pathlib import Path

from PIL import Image

# Layers without fine structure can take more compression.
SOFT = {'plain', 'zinc', 'soil'}


def main(source, out, *layers):
    source, out = Path(source), Path(out)
    total = 0
    for path in sorted(source.glob('*-[an].png')):
        name, kind = path.stem.rsplit('-', 1)
        if layers and name not in layers:
            continue
        im = Image.open(path).convert('RGB')
        if name == 'ground':
            to = out/f'ground-{kind}.webp'
            im.save(to, 'webp', lossless=True, method=6)
        else:
            to = out/f'{name}-{kind}.avif'
            quality = (48 if name in SOFT else 66) if kind == 'n' else (52 if name in SOFT else 64)
            im.save(to, 'avif', quality=quality, subsampling='4:4:4', speed=3)
        total += to.stat().st_size
    if layers and 'maps' not in layers:
        return
    Image.open(source/'ground-b.png').convert('RGB').save(out/'ground-b.avif', 'avif', quality=50, subsampling='4:4:4', speed=3)
    Image.open(source/'weather.png').convert('RGB').save(out/'weather.avif', 'avif', quality=55, subsampling='4:4:4', speed=3)
    Image.open(source/'signs.png').save(out/'signs.webp', 'webp', quality=88, method=6, exact=True)
    Image.open(source/'leaves.png').convert('RGB').save(out/'leaves.avif', 'avif', quality=74, subsampling='4:4:4', speed=3)
    shutil.copy(source/'signs.json', out/'signs.json')
    total += sum((out/n).stat().st_size for n in ('ground-b.avif', 'weather.avif', 'signs.webp', 'leaves.avif'))
    print(f'{total/1e6:.2f} MB of textures')


if __name__ == '__main__':
    main(*sys.argv[1:])

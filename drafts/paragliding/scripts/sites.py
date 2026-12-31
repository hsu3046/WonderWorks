"""Four two-kilometre squares around the take-off and landing areas."""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
from concurrent.futures import ThreadPoolExecutor
import subprocess
import zlib

from osgeo import gdal
import numpy as np
from PIL import Image
from survey import CACHE, OUT, SERVER, cover, light, materials, pack

# Centres in local kilometres, in the order used by relief.ts.
LOCATIONS = [(-3,-7), (6,-13), (7,2), (-6,-2)]


def metre(tile):
    x,y = tile
    name = f'swissalti3d_2025_{x}-{y}'
    path = CACHE / f'{name}.tif'
    if not path.exists():
        url = f'{SERVER}swissalti3d/{name}/{name}_2_2056_5728.tif'
        subprocess.run(['curl','-fsSL','--retry','2',url,'-o',str(path)],check=True)
    return gdal.Open(str(path)).ReadAsArray()


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    gdal.UseExceptions()
    grids=[]
    masks=[]
    px=2048
    atlas = Image.new('RGB', (px*2, px*2))
    for i, (x,z) in enumerate(LOCATIONS):
        ids = [(2640+x+a,1169-z+b) for b in (0,-1) for a in (-1,0)]
        with ThreadPoolExecutor(3) as pool:
            tiles = np.array(list(pool.map(metre,ids)))
        h = tiles.reshape(2,2,500,500).transpose(0,2,1,3).reshape(1000,1000)
        assert h.min()>450 and h.max()<3500
        grids.append(pack(h))
        rgb = cover(17,-1000*z,2000,px,east=1000*x)
        albedo,trees = materials(rgb,(h,*light(h,2)),2000/px)
        masks.append(trees.reshape(256,2,256,2).mean((1,3)).round().astype('u1').tobytes())
        atlas.paste(Image.fromarray(albedo),((i%2)*px,(i//2)*px))
    atlas.save(OUT/'sites.webp', quality=87,method=5)
    (OUT/'sites.bin').write_bytes(zlib.compress(b''.join(grids+masks), 6))


if __name__ == '__main__':
    main()

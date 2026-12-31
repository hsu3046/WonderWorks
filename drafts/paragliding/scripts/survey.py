"""Prepare the flight terrain. Reads only the Bernese Oberland from swisstopo.
Run from a cache OUTSIDE the repository. The browser never needs this script
or a connection to the data service. See SOURCE_NOTICE.md for data rights.
"""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from zipfile import ZipFile
import io
import subprocess
import zlib

import numpy as np
from PIL import Image
from pmtiles.tile import deserialize_header, deserialize_directory, find_tile, zxy_to_tileid
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, map_coordinates, uniform_filter

OUT = Path(__file__).resolve().parents[1] / 'assets'
CACHE = Path('cache')
ORIGIN = (2640000, 1169000)  # LV95, +x east, +z south
SERVER = 'https://data.geo.admin.ch/ch.swisstopo.'
ARCHIVE = SERVER + 'swissimage/swissimage/ch.swisstopo.swissimage_3857_0.5.pmtiles'


def heights(tile):
    x, y = tile
    name = f'swissaltiregio_{x}-{y}'
    path = CACHE / f'{x}-{y}.zip'
    if not path.exists():
        url = f'{SERVER}swissaltiregio/{name}/{name}_2056_5728.xyz.zip'
        subprocess.run(['curl', '-fsSL', '--retry', '2', url, '-o', str(path)], check=True)
    with ZipFile(path) as f, f.open(f.namelist()[0]) as points:
        return np.loadtxt(points, skiprows=1, usecols=2, dtype='f4').reshape(1000, 1000)


def relief():
    stored = CACHE / 'regional.npy'
    if stored.exists():
        return np.load(stored)
    cells = [(x, y) for y in range(1184, 1143, -10) for x in range(2615, 2665, 10)]
    with ThreadPoolExecutor(3) as pool:
        tiles = np.array(list(pool.map(heights, cells)))
    model = tiles.reshape(5, 5, 1000, 1000).transpose(0, 2, 1, 3).reshape(5000, 5000)
    np.save(stored,model)
    return model


def part(start, length):
    name = CACHE / f'{start}-{length}.bin'
    if not name.exists():
        data = subprocess.check_output([
            'curl', '-fsSL', '--max-filesize', str(length), '--max-time', '60', '--retry', '2',
            '-r', f'{start}-{start+length-1}', ARCHIVE])
        if len(data) != length:
            raise IOError('Incomplete range from SWISSIMAGE')
        name.write_bytes(data)
    return name.read_bytes()


@lru_cache(None)
def directory(offset, length):
    return deserialize_directory(part(offset, length))


def address(key):
    header = deserialize_header(part(0, 16384)[:127])
    item = find_tile(directory(header['root_offset'], header['root_length']), key)
    while not item.run_length:
        item = find_tile(directory(header['leaf_directory_offset'] + item.offset, item.length), key)
    return header['tile_data_offset'] + item.offset, item.length


def cover(level, north, span, n, east=0):
    project = Transformer.from_crs(2056, 3857, always_xy=True)
    cx, cy = ORIGIN[0] + east, ORIGIN[1] + north

    def xy(x, y):
        east, up = project.transform(x, y)
        return ((east / 40075016.68557849 + .5) * (1 << level),
                (.5 - up / 40075016.68557849) * (1 << level))

    corners = np.array([[cx + i * span/2, cy + j * span/2] for i in (-1, 1) for j in (-1, 1)])
    bounds = np.array(xy(*corners.T))
    x0, y0 = np.floor(bounds.min(axis=1)).astype(int)
    x1, y1 = np.ceil(bounds.max(axis=1)).astype(int)
    tiles = sorted([(*address(zxy_to_tileid(level, x, y)), x - x0, y - y0)
                    for x in range(x0, x1) for y in range(y0, y1)])
    # The JPEGs are adjacent on the Hilbert curve. Read runs to minimise requests.
    groups = []
    for tile in tiles:
        at, size, _, _ = tile
        if not groups or at - groups[-1][1] > 50000 or at + size - groups[-1][0] > 4000000:
            groups.append([at, at, []])
        group = groups[-1]
        group[1] = max(at + size, group[1])
        group[2].append(tile)
    data = np.empty(((y1 - y0)*256, (x1 - x0)*256, 3), np.uint8)
    for begin, end, items in groups:
        raw = part(begin, end - begin)
        for at, size, i, j in items:
            rgb = np.asarray(Image.open(io.BytesIO(raw[at-begin:at-begin+size])))
            data[j*256:j*256+256, i*256:i*256+256] = rgb
    field = np.empty((n, n, 3), np.uint8)
    step = (np.arange(n, dtype=float) + .5 - n*.5) * span/n
    for k in range(0, n, 128):
        x, y = xy(*np.meshgrid(cx + step, cy - step[k:k+128]))
        u, v = (x - x0)*256 - .5, (y - y0)*256 - .5
        for c in range(3):
            field[k:k+128, :, c] = map_coordinates(data[:, :, c], [v, u], order=1, mode='nearest')
    return field


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t*t*(3 - 2*t)


def light(dtm, metres=10):
    # Ambient occlusion over the length scales of the survey. Directional
    # light is added at run time from the three independent skyline sweeps.
    ao = np.ones_like(dtm)
    for width in [7, 37, 153]:
        rise = (uniform_filter(dtm, width) - dtm) / (width*metres)
        ao *= np.clip(1 - 2.2*rise, .59, 1.12)
    dz, dx = np.gradient(dtm, metres)
    up = 1 / np.sqrt(1 + dx*dx + dz*dz)
    return ao, up


def materials(field, terrain, cell):
    # Texture coordinates in the same projected grid as the elevation mesh.
    n = field.shape[0]
    axis = (np.arange(n, dtype='f4') + .5) * len(terrain[0])/n - .5
    output = np.empty_like(field)
    forest = np.empty((n, n), np.uint8)
    r, g, b = np.moveaxis(field.astype('f4'), 2, 0)
    # Separate patches of forest from shadow, pasture and built-up land.
    green = g - .55*r - .45*b
    tree = smooth(1, 11, green) * smooth(124, 60, g)
    if cell<1:
        # A dark but evenly mown pasture is not a forest. At the sites
        # themselves the photo resolves how much light varies among crowns.
        avg=uniform_filter(g,17)
        dev=np.sqrt(np.maximum(0,uniform_filter(g*g,17)-avg*avg))
        tree=smooth(2,13,green)*smooth(120,62,avg)*smooth(8,21,dev)
    grove = uniform_filter(tree, max(3, round((21 if cell<1 else 38)/cell)))
    # Detach local texture from the light in the survey, so a new sun
    # can model the folds of the rock even in shadow.
    luma = .25*r + .58*g + .17*b
    mean = uniform_filter(luma, 9)
    grain = np.clip((luma + 18) / (mean + 18), .38, 1.68)
    for k in range(0, n, 256):
        rows = slice(k, k + 256)
        q = np.meshgrid(axis[rows], axis, indexing='ij')
        h, ao, up = [map_coordinates(a, q, order=1, mode='nearest') for a in terrain]
        rgb = field[rows].astype('f4')
        patch, fine = mean[rows], grain[rows]
        herbs = smooth(4, 22, green[rows]) * smooth(2350, 2010, h)
        rock = smooth(.87, .6, up) * smooth(800, 2000, h)
        trees = smooth(.16, .60, grove[rows]) * smooth(2060, 1680, h) * smooth(.50, .73, up)
        forest[rows] = (255*trees).astype(np.uint8)
        # Late spring. Snow hangs on the glaciated slopes and in high bowls.
        edge = h + (up - .84)*1270 + (patch - 120)*1.72 + (fine - 1)*440
        snow = smooth(2110, 2480, edge) * smooth(.32, .70, up)
        snow = np.maximum(snow, smooth(173, 212, luma[rows])*smooth(1360, 2240, h))
        albedo = (rgb + 5) / (luma[rows, :, None] + 5)
        albedo *= (45 + patch*.58 + 14*herbs - 14*trees)[:, :, None]
        albedo *= (1 + (fine - 1)*.97)[:, :, None]
        bright = np.sqrt(ao)
        for i, tint in enumerate((1.02, 1.08, .88)):
            ch = albedo[:, :, i]
            ch *= 1 + herbs*(tint - 1)
            ch = ch*(1 - rock*.62) + (130 + .28*(patch - 100))*fine*rock*.62
            ch = ch*(1 - snow) + (222 + (fine-1)*57)*snow
            output[rows, :, i] = np.clip(ch * bright, 0, 255).astype('u1')
    return output, forest.reshape(n//4, 4, n//4, 4).mean((1, 3)).round().astype('u1')


def pack(h):
    # Quarter-metre precision. Predict from west, north and northwest.
    d = np.rint(h*4).astype('<i2')
    d[:, 1:] -= d[:, :-1]
    d[1:] -= d[:-1]
    return d.tobytes()


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    dtm = relief()
    surfaces = (dtm, *light(dtm))
    far = dtm.reshape(1250, 4, 1250, 4).mean((1, 3))
    near = tuple(a[1000:3000, 1500:3500] for a in surfaces)
    forest = []
    for label, level, north, span, area in [
            ('bern', 13, 0, 50000, surfaces), ('lake', 15, 5000, 20000, near)]:
        field = cover(level, north, span, 4096)
        diffuse, trees = materials(field, area, span/4096)
        Image.fromarray(diffuse).save(OUT / (label + '.webp'), quality=89, method=5)
        forest.append(trees)
    data = pack(far) + pack(near[0]) + b''.join(a.tobytes() for a in forest)
    (OUT / 'terrain.bin').write_bytes(zlib.compress(data, 6))


if __name__ == '__main__':
    main()

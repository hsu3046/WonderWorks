# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Reduce the numeric elevation grids listed in SOURCE_NOTICE.md.
Usage: python3 scripts/terrain.py <raw-directory> [earth moon mars mercury venus]
Pillow with JPEG 2000 support is needed only for repacking the original DEMs.
"""
from array import array
import gzip
import json
import math
from pathlib import Path
import struct
import sys
import zlib
from PIL import Image, ImageChops

Image.MAX_IMAGE_PIXELS = None  # Known large PDS/NOAA products, checked by dimensions.
raw = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'public'
cache = raw / 'grids'
cache.mkdir(exist_ok=True)
planets = ('earth', 'moon', 'mars', 'mercury', 'venus')
pack = []


def tile(name, im, step, bounds=(-180, 90, 360, 180)):
    """Grid is north first, sampled at pixel centres. Channels store zigzag residuals."""
    w, h = im.size
    assert w <= 4096 and h <= 4096
    minimum, maximum = im.getextrema()
    assert -16000 < minimum and maximum < 29000, (name, minimum, maximum)
    pixels = array('i', im.convert('I').tobytes())
    # Collapse longitude at the poles, so interpolating across the meridian is stable.
    if bounds[2] == 360:
        for i in (0, w*(h-1)):
            pixels[i:i+w] = array('i', [round(sum(pixels[i:i+w])/w)]) * w
    n = w*h
    data = bytearray(n*2)
    prev = [0] * w
    for y in range(h):
        left = 0
        for x in range(w):
            i = y*w+x
            value = (pixels[i]+step//2)//step
            vertical = value-prev[x]
            diff = vertical-left
            prev[x] = value
            left = vertical
            zig = ((diff << 1) ^ (diff >> 31)) & 65535
            data[i], data[n+i] = zig & 255, zig >> 8
    payload = zlib.compress(data, 9)
    meta = dict(key=name, width=w, height=h, step=step, bounds=bounds, bytes=len(payload))
    print(name, im.size, minimum, maximum, len(payload), flush=True)
    pack.append((meta, payload))


def global_grid(name, im, width, step=4):
    # Average while still in signed space. Clamp the ocean only after resampling.
    small = im.resize((width, width//2), Image.Resampling.BILINEAR)
    tile(name, small, step)


def hgt(lat, lon):
    path = raw / f"N{lat:02d}{'E' if lon >= 0 else 'W'}{abs(lon):03d}.hgt.gz"
    with gzip.open(path) as stream:
        data = stream.read()
    assert len(data) == 2*3601**2
    return Image.frombytes('I', (3601, 3601), data, 'raw', 'I;16BS')


def earth_patch(key, lat, lon, x, y, side, mosaic=False):
    # HGT includes the border posts shared by adjacent 1° tiles.
    if mosaic:
        im = Image.new('I', (7201, 7201))
        for j in range(2):
            for i in range(2):
                im.paste(hgt(lat-j, lon+i), (i*3600, j*3600))
    else:
        im = hgt(lat, lon)
    assert x+side <= im.width and y+side <= im.height
    tile(key, im.crop((x,y,x+side,y+side)), 1,
         (lon+(x-.5)/3600, lat+1-(y-.5)/3600, side/3600, side/3600))


def earth():
    im = Image.open(raw/'earth.tif')
    assert im.size == (21600, 10800) and im.mode == 'F'
    global_grid('earth', im, 4096)
    im.close()
    earth_patch('everest', 28, 86, 2290, 2870, 1920, True)
    earth_patch('canyon', 36, -113, 2140, 2410, 1120)
    earth_patch('seorak', 38, 128, 1160, 2620, 970)
    earth_patch('jeju', 33, 126, 1210, 1700, 1350)


def moon():
    im = Image.open(raw/'ldem_16_uint.tif')
    assert im.size == (5760,2880)
    global_grid('moon', im.convert('I').point(lambda v: v*.5-10000), 2880)
    jp = Image.open(raw/'moon.jp2')
    assert jp.size == (23040,15360) and jp.mode == 'I;16'
    x, y, size = 11648, 9472, 2048
    area = jp.crop((x, y, x+size, y+size))
    # OpenJPEG expands the signed channel into an unsigned 16-bit buffer.
    heights = area.convert('I').point(lambda v: v*.5-16384)
    tile('copernicus', heights, 1, (-45+x/512, 30-y/512, size/512, size/512))


def mola(name, w, h):
    binary = (raw/name).read_bytes()
    assert len(binary) == w*h*2
    return Image.frombytes('I', (w,h), binary, 'raw', 'I;16BS')


def mars():
    grid = mola('mars16.img', 5760, 2880)
    global_grid('mars', ImageChops.offset(grid, 2880, 0), 3456)
    for key, filename, west, north, x, y, w, h in [
        ('coprates', 'megt00n270hb.img', -90, 0, 1728, 1280, 1920, 1024),
        ('olympus', 'megt44n180hb.img', -180, 44, 4832, 2432, 1664, 1664),
    ]:
        region = mola(filename, 11520, 5632).crop((x,y,x+w,y+h))
        tile(key, region, 2, (west+x/128, north-y/128, w/128, h/128))


    # Jezero's CTX elevation mosaic and the co-registered greyscale ortho
    # have slightly different pixel sizes and origins. Use each GeoTIFF tie point.
    relief = Image.open(raw/'jezero.tif')
    ortho = Image.open(raw/'jezero-ortho.tif')
    assert relief.size == (4456,5067) and ortho.size == (17766,20234)
    rx, ry = relief.tag_v2[33922][3:5]
    mx, my = ortho.tag_v2[33922][3:5]
    sx, sy = ortho.tag_v2[33550][:2]
    dx = math.pi/180*3396190*math.cos(math.radians(18.4663))
    dy = math.pi/180*3396190
    left, top, size = 256, 1580, 1600
    x, y, wide = rx+20*left, ry-20*top, 20*size
    box = (x/dx, y/dy, wide/dx, wide/dy)
    tile('jezero', relief.crop((left, top, left+size, top+size)), 1, box)
    region = ((x-mx)/sx, (my-y)/sy, (x-mx+wide)/sx, (my-y+wide)/sy)
    tile('jezero-light', ortho.resize((2304,2304), Image.Resampling.BILINEAR, box=region), 1, box)


def usgs(name, dims):
    # Both maps are uncompressed little-endian signed strips. Pillow's TIFF
    # decoder may treat each signed 16-bit sample as a 32-bit integer.
    file = raw / name
    im = Image.open(file)
    assert im.size == dims and im.tag_v2[259] == 1
    offsets = im.tag_v2[273]
    assert offsets[-1]+dims[0]*2 == file.stat().st_size
    with file.open('rb') as data:
        data.seek(offsets[0])
        return Image.frombytes('I', im.size, data.read(), 'raw', 'I;16S')


def mercury():
    im = usgs('mercury.tif', (23040,11520))
    small = im.resize((2880,1440), Image.Resampling.BILINEAR)
    tile('mercury', small.point(lambda v: v*.5), 4)


def venus():
    im = usgs('venus.tif', (8192,4096))
    # Magellan has unmapped swaths. Interpolate only missing cells from successively
    # coarser valid neighbours, never treating the -32768 marker as topography.
    def fill(layer):
        if layer.width == 1:
            # A decimated top-level sample may itself be missing.
            return Image.new("I", (1,1), max(0, layer.getpixel((0,0))))
        missing = layer.point(lambda v: -v-31000).convert('L')
        if not missing.getbbox():
            return layer
        tiny = layer.resize((layer.width//2, max(1,layer.height//2)), Image.Resampling.NEAREST)
        coarse = fill(tiny).resize(layer.size, Image.Resampling.BILINEAR)
        layer.paste(coarse, mask=missing)
        return layer
    global_grid('venus', fill(im), 2880)


for key in sys.argv[2:] or planets:
    assert key in planets
    pack.clear()
    globals()[key]()
    (cache/(key+'.json')).write_text(json.dumps([m for m,_ in pack]))
    (cache/(key+'.dat')).write_bytes(b''.join(p for _,p in pack))
if all((cache/(key+'.dat')).exists() for key in planets):
    catalog = [row for key in planets for row in json.loads((cache/(key+'.json')).read_text())]
    header = json.dumps(catalog, separators=(',',':')).encode()
    payload = b''.join((cache/(key+'.dat')).read_bytes() for key in planets)
    assert len(payload) == sum(m['bytes'] for m in catalog)
    (out/'terrain.bin').write_bytes(b'PXH1'+struct.pack('<I',len(header))+header+payload)

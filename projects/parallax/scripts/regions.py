# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Pack the intermediate-altitude NASA GIBS colour plates for Earth entries."""
import json
from pathlib import Path
import struct
import sys
from urllib.request import urlopen

base = ('https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/'
        'BlueMarble_ShadedRelief/default/500m/7/')
# Western column, northern row, width and height in 2.25° geographic tiles.
plates = {'korea': (134, 21, 6, 6), 'himalaya': (115, 25, 6, 5),
          'colorado': (28, 21, 5, 6)}
cache = Path(sys.argv[1]) / 'regional'
cache.mkdir(parents=True, exist_ok=True)
payload = bytearray()
directory = {}
for name, (left, top, w, h) in plates.items():
    sizes = []
    directory[name] = dict(cols=w, rows=h, x=left*2.25-180, y=90-top*2.25,
                           lengths=sizes, start=len(payload))
    for row in range(top, top+h):
        for col in range(left, left+w):
            path = cache / f'ShadedRelief-{row}-{col}.jpg'
            if path.is_file():
                tile = path.read_bytes()
            else:
                with urlopen(f'{base}{row}/{col}.jpeg', timeout=45) as response:
                    tile = response.read()
                if not tile.startswith(b'\xff\xd8') or not tile.endswith(b'\xff\xd9'):
                    raise ValueError('Invalid GIBS tile at ' + str(path))
                path.write_bytes(tile)
            if not tile.startswith(b'\xff\xd8') or not tile.endswith(b'\xff\xd9'):
                raise ValueError('Invalid cached JPEG at ' + str(path))
            payload.extend(tile)
            sizes.append(len(tile))
    print(name, len(sizes), 'tiles', sum(sizes), 'bytes', flush=True)
header = json.dumps(directory, separators=(',', ':')).encode()
out = Path(__file__).resolve().parents[1] / 'public' / 'regions.bin'
out.write_bytes(struct.pack('<I', len(header)) + header + payload)

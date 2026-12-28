# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Package the original GIBS WELD tiles covering the four local elevation grids.
Run after terrain.py, with the same raw directory. Tiles are preserved verbatim.
"""
import json
import math
from pathlib import Path
import struct
import sys
from urllib.request import urlopen

raw = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1]/'public'
url = ('https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/'
       'Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/31.25m/11/')
degrees = 360/2560
catalog = {}
data = bytearray()
(raw/'landsat').mkdir(exist_ok=True)
for grid in json.loads((raw/'grids'/'earth.json').read_text())[1:]:
    x, y, w, h = grid['bounds']
    rows = range(math.floor((90-y)/degrees), math.ceil((90-y+h)/degrees))
    cols = range(math.floor((x+180)/degrees), math.ceil((x+180+w)/degrees))
    lengths = []
    catalog[grid['key']] = dict(cols=len(cols), rows=len(rows),
        x=cols.start*degrees-180, y=90-rows.start*degrees, lengths=lengths, start=len(data))
    for j in rows:
        for i in cols:
            path = raw/'landsat'/f'{j}-{i}.jpg'
            if not path.exists():
                with urlopen(f'{url}{j}/{i}.jpeg', timeout=60) as response:
                    path.write_bytes(response.read())
            tile = path.read_bytes()
            assert tile.startswith(b'\xff\xd8') and tile.endswith(b'\xff\xd9')
            lengths.append(len(tile))
            data.extend(tile)
header = json.dumps(catalog, separators=(',',':')).encode()
(out/'landsat.bin').write_bytes(struct.pack('<I',len(header))+header+data)

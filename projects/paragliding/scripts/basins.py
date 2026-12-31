"""Project the Brienz and Thun lakebed surveys onto one 10 m chart.

See SOURCE_NOTICE.md. Call from a scratch directory shared with survey.py.
"""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
import subprocess
import zlib

from osgeo import gdal
import numpy as np
from scipy.ndimage import distance_transform_edt, binary_propagation, binary_fill_holes
from survey import CACHE, OUT, SERVER

WEST, NORTH, WIDE, HIGH = 2614000, 1179000, 3400, 1200


def measurements(source):
    label, surface = source
    path = CACHE / (label + '.zip')
    if not path.exists():
        stem = f'swissbathy3d_{label}'
        url = f'{SERVER}swissbathy3d/{stem}/{stem}_2056_5728.esriasciigrid.zip'
        subprocess.run(['curl','-fsSL','--retry','2',url,'-o',str(path)], check=True)
    out = np.zeros((HIGH, WIDE), 'f4')
    with ZipFile(path) as archive:
        for f in archive.namelist():
            if not f.endswith('.asc'):
                continue
            data = gdal.Open(f'/vsizip/{path.absolute()}/{f}')
            tx, step, _, ty, _, _ = data.GetGeoTransform()
            assert step == 1
            bottom = data.ReadAsArray()
            # The last tile on a sheet can be partly empty. Sample on the
            # same projected cell centres as the regional elevation data.
            start = int(tx-WEST)
            row = int(NORTH-ty)
            cut = bottom[(5-row)%10::10,(5-start)%10::10]
            x, y = (start+4)//10, (row+4)//10
            out[y:y+len(cut),x:x+cut.shape[1]] = np.where(bottom_valid(cut), surface-cut, 0)
    return out


def bottom_valid(h):
    return (h > 290) & (h < 565)


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True,exist_ok=True)
    gdal.UseExceptions()
    with ThreadPoolExecutor(2) as pool:
        brienz, thun = pool.map(measurements, [('brienzersee',563.75),('thunersee',557.75)])
    depth = np.maximum(brienz, thun)
    # Survey launches cannot reach the very last metres of the littoral
    # shelf. Extend the measurements up to the DTM's shoreline there.
    from survey import relief
    dtm = relief()[1500:2700, :3300]
    coast = np.zeros_like(depth, bool)
    coast[:,100:] = (np.abs(dtm-563.75) < .2) | (np.abs(dtm-557.75) < .31)
    inside = binary_fill_holes(binary_propagation(depth > 0, mask=coast | (depth > 0)))
    distance = distance_transform_edt(inside).astype('f4') * 10
    depth = np.where(depth > 0, depth, np.minimum(.12*distance, 5))
    # Higher precision at low water. Both quantities are interpolated
    # before squaring. Differences compress better than raw samples.
    raw = np.dstack([np.rint(np.sqrt(depth)*15),np.rint(np.sqrt(distance)*5)]).clip(0,255).astype('u1')
    raw[:,1:] -= raw[:,:-1]
    (OUT / 'basins.bin').write_bytes(zlib.compress(raw.tobytes(),9))


if __name__ == '__main__':
    main()

"""Simplify public Swiss building footprints into oriented boxes for the
settlements around Brienz, Interlaken and the Grindelwald valley."""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
from concurrent.futures import ThreadPoolExecutor
from zipfile import ZipFile
import struct
import subprocess
import zlib

from osgeo import ogr
import numpy as np
from survey import CACHE, OUT, SERVER, ORIGIN

SHEETS = ['1208-41','1208-42','1208-43','1208-44','1209-13','1209-14','1209-21',
          '1209-23','1209-31','1209-32','1209-33','1209-34','1209-41','1209-43',
          '1229-11','1229-12','1229-13','1229-14','1229-21','1229-23']


def survey(sheet):
    path = CACHE / f'estate-{sheet}.zip'
    if not path.exists():
        key = f'swissbuildings3d_3_0_2021_{sheet}'
        url = f'{SERVER}swissbuildings3d_3_0/{key}/{key}_2056_5728.gdb.zip'
        subprocess.run(['curl','-fsSL','--retry','2',url,'-o',str(path)],check=True)
    with ZipFile(path) as z:
        db = next(k.split('/')[0] for k in z.namelist() if '.gdb/' in k)
    reader = ogr.Open(f'/vsizip/{path.absolute()}/{db}')
    rows = []
    for item in reader.GetLayer('Floor'):
        shape = item.GetGeometryRef()
        h = item['GESAMTHOEHE']
        if not h or not 2.55<h<70 or shape is None:
            continue
        shape = ogr.ForceToMultiPolygon(shape.Clone())
        shape.FlattenTo2D()
        if shape.GetArea()<21:
            continue
        hull = shape.ConvexHull()
        if hull.GetGeometryCount() == 0:
            continue
        coords = np.array(hull.GetGeometryRef(0).GetPoints())[:,:2] - np.array(ORIGIN)
        coords[:,1]*=-1
        side=np.diff(coords,axis=0)
        side/=np.maximum(1e-6,np.linalg.norm(side,axis=1)[:,None])
        # The smallest enclosing rectangle has a side flush with a hull edge.
        axes=np.stack([side,np.column_stack((-side[:,1],side[:,0]))],axis=1)
        corners=axes@coords.T
        lo,hi=corners.min(2),corners.max(2)
        sizes=hi-lo
        best=sizes.prod(1).argmin()
        x,z=(lo[best]+hi[best])*.5@axes[best]
        if abs(x)>13900 or abs(z)>12900:
            continue
        w,d=sizes[best]
        angle=np.arctan2(*side[best][::-1])
        if w<d:
            w,d=d,w
            angle+=np.pi/2
        # Step back from the box on irregular buildings and long terraces.
        inset=np.clip(np.sqrt(shape.GetArea()/max(1,w*d)),.68,1.)
        if not 3.5<d<105 or w>220:
            continue
        rows.append(struct.pack('<hhhhhh',round(x*2),round(z*2),round(w*inset*10),round(d*inset*10),
                                round(h*10),round((angle%np.pi)*1000)))
    return b''.join(sorted(rows))


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True,exist_ok=True)
    ogr.UseExceptions()
    with ThreadPoolExecutor(2) as pool:
        pieces = list(pool.map(survey,SHEETS))
    raw=b''.join(pieces)
    print('Simplified buildings',len(raw)//12)
    (OUT/'towns.bin').write_bytes(zlib.compress(raw,9))


if __name__ == '__main__':
    main()

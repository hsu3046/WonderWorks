"""Directional sunlight masks for the three times of day.
Defines the directions used by air.ts. Run from the same cache as survey.py.
"""
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from survey import CACHE, OUT, relief, smooth


def horizon(dtm, east, up, south):
    """Return the ground hidden under the skyline looking up the beam,
    and with it the depth in metres below that skyline. Integer directions
    keep elongated shadows free of numerical diffusion."""
    block = dtm.copy()
    if east > 0:
        block = block[:, ::-1]
    if abs(east) > south:
        for i in range(abs(east), block.shape[1]):
            block[:-south, i] = np.maximum(block[:-south, i], block[south:, i-abs(east)]-up*10)
    else:
        for j in range(len(block)-1-south,-1,-1):
            block[j,abs(east):] = np.maximum(block[j,abs(east):], block[j+south,:-abs(east)]-up*10)
    if east > 0:
        block = block[:, ::-1]
    return np.maximum(0,block-dtm)


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True,exist_ok=True)
    dtm = relief()
    dz, dx = np.gradient(dtm,10)
    up = 1 / np.sqrt(1+dx*dx+dz*dz)
    direct, ceiling = [], []
    for x,y,z in [(-1,2.24,3), (2,.83,1), (-2,.5,1)]:
        masked = horizon(dtm,x,y,z)
        visible = gaussian_filter(smooth(5,0,masked),.66)
        slope = (y - dx*x - dz*z)*up/np.hypot(np.hypot(x,y),z)
        lit = np.clip(slope,0,1)*visible
        direct.append((lit.reshape(2500,2,2500,2).mean((1,3))*255).astype('u1'))
        # Heights here are above sea level. An aircraft or a cloud may
        # emerge from a shadow before the ground that lies beneath it.
        limit = (masked+dtm).reshape(1250,4,1250,4).mean((1,3))
        ceiling.append(np.clip((limit-490)/16,0,255).astype('u1'))
    Image.fromarray(np.dstack(direct)).save(OUT / 'sunlight.webp',quality=96,method=5)
    Image.fromarray(np.dstack(ceiling)).save(OUT / 'ceiling.webp',lossless=True,method=4)


if __name__ == '__main__':
    main()

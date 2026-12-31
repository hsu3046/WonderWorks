# SPDX-License-Identifier: GPL-3.0-only
"""Generate a repeating scalar irradiance field from a gently rippled water table."""
import subprocess

import numpy as np
from scipy.ndimage import gaussian_filter

from geology import OUT


def focus(seed, pixels=512):
    # Trace a regular lattice through the surface. The slope field is periodic.
    # The deflection at this incidence is approximately (1 - n_air / n_water)
    # times the local slope, for a water depth of 1.8 m.
    rng = np.random.default_rng(seed)
    n = pixels * 4
    noise = rng.normal(size=(n,n)).astype('f')
    shift = np.zeros((2,n,n),dtype='f')
    for octave, smooth in enumerate((34.,16.,7.,4.)):
        h = gaussian_filter(noise, smooth, mode='wrap')
        for axis in (0,1):
            g = (np.roll(h,-1,axis)-np.roll(h,1,axis))
            shift[axis] += g / g.std() * (.12*(.39**octave))
    y,x = np.indices((n,n),dtype='f')
    y = (y + shift[0]*.25*1.8*n/6.) * (pixels/n)
    x = (x + shift[1]*.25*1.8*n/6.) * (pixels/n)
    i, j = np.floor(y).astype('i'),np.floor(x).astype('i')
    v,u = y-i,x-j
    flux = np.zeros(pixels**2)
    for a,b,w in ((0,0,(1.-v)*(1.-u)), (0,1,(1.-v)*u), (1,0,v*(1.-u)), (1,1,v*u)):
        index = (i+a)%pixels*pixels + (j+b)%pixels
        flux += np.bincount(index.ravel(), w.ravel(), minlength=pixels**2)
    flux = gaussian_filter(flux.reshape(pixels,pixels),.57,mode='wrap')
    return np.clip((flux/flux.mean()-.45)*64.,0,255).astype('B')


if __name__ == '__main__':
    data = focus(699)
    subprocess.run(['convert','-size','512x512','-depth','8','gray:-','-quality','92',OUT/'caustic.webp'],
                   input=data.tobytes(),check=True)

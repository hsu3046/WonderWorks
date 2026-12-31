# SPDX-License-Identifier: GPL-3.0-only
"""Conservative surface bounds for the camera, including narrow and tilted triangles."""
from ctypes import CDLL, c_float, c_int, c_size_t, c_void_p
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import numpy as np


def bounds(vertices, faces, datum, limits, grid):
    w, h, x0, s0, step = grid
    points = np.ascontiguousarray(vertices, dtype=np.float32)
    triangles = np.ascontiguousarray(faces, dtype=np.int32)
    ref = np.ascontiguousarray(datum, dtype=np.float32)
    data = np.array(limits, dtype=np.float32, order='C', copy=True)
    if (points.ndim != 2 or points.shape[1] != 3 or triangles.ndim != 2 or triangles.shape[1] != 3
            or triangles.min() < 0 or triangles.max() >= len(points)
            or ref.shape != (h,w) or data.shape != (h,w,2)):
        raise ValueError('Invalid surface or grid')
    with TemporaryDirectory() as temporary:
        library = Path(temporary)/'corridor.so'
        run(['cc','-std=c11','-O3','-shared','-fPIC',Path(__file__).with_suffix('.c'),
             '-o',library,'-lm'],check=True)
        bake = CDLL(str(library)).corridor
        bake.argtypes = [c_void_p,c_void_p,c_size_t,c_void_p,c_void_p,c_int,c_int,
                         c_float,c_float,c_float,c_float]
        bake.restype = None
        # Cover the entire bilinear cell and allow 20 cm for the head.
        bake(points.ctypes.data,triangles.ctypes.data,len(triangles),ref.ctypes.data,
             data.ctypes.data,w,h,x0,s0,step,step+.20)
    return data

# SPDX-License-Identifier: GPL-3.0-only
"""Check real surfaces, independently of the two runtime height maps."""
import argparse
from pathlib import Path
from subprocess import check_output

import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from bake import cast
from geology import Cave


def measure(scene, samples, count=86):
    closest = np.full(len(samples), np.inf)
    for j in range(count):
        z = (j+.5)/count*2-1
        a = j*2.3999632297
        r = np.sqrt(1.-z*z)
        dist = cast(scene, samples[:,:3], [r*np.sin(a), r*np.cos(a), z])
        np.minimum(closest, dist, out=closest)
    issues = []
    for k, name in enumerate(['guide','notes','bats','fish','free','bank','flyby'],1):
        selected = samples[:,3] == k
        d = closest[selected]
        pos = samples[selected][d.argmin(),:3]
        print(f'{name:>5} · {len(d):6,d} samples · closest {d.min():.3f} m near {pos}')
        if d.min()<.18:
            issues.append(name)
    if issues:
        raise RuntimeError('Inspect surface clearance for '+', '.join(issues))


if __name__=='__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('cache', type=Path)
    args = ap.parse_args()
    points = check_output(['node',Path(__file__).with_name('probes.mjs')])
    probes = np.frombuffer(points, dtype='f').reshape(-1,4)
    p,f,_ = Cave(args.cache).assemble()
    scene = EmbreeScene()
    mesh = TriangleMesh(scene,p,f)
    measure(scene, probes)

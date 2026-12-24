"""Four juniper sprays for the leaf cards: shade, tip and coverage in three channels.

python3 model/foliage.py <out dir>       writes leaves.png (2×2 cells; every spray grows up from the foot of its cell)
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from textures import png

S, K = 512, 2       # cell size and supersampling
GROW = 1.12         # fills the cell


def cell(seed):
    """A tuft seen from the side: some forty thin plumes fanning out in depth, dark at the heart and light at the tips."""
    r = np.random.default_rng(seed)
    n = S*K
    shade, tip, cover, top = (np.full((n, n), -v) for v in (0., 0., 0., 9.))
    segs = []
    # A few hidden stems carry the plumes, so their feet are scattered through the heart of the tuft.
    stems = []
    for k in range(5):
        h, z = (k-2)*.33+r.normal(0, .10), r.normal(0, .5)
        a = np.array([.5, .0, 0.])
        for i in range(7):
            b = a+np.array([np.sin(h)*np.cos(z), np.cos(h)*np.cos(z), np.sin(z)])*r.uniform(.048, .068)
            segs.append((*a[:2], *b[:2], .0042-.0004*i, 0., a[2]-.3, .16))
            stems.append((b, h, i))
            a, h = b, h+r.normal(0, .13)-h*.05
    for k in range(58):
        a, h, i = stems[r.integers(len(stems))] if k > 14 else stems[(k % 5)*7+4+k//5]
        a = a.copy()
        lean = h*1.15+r.normal(0, .50)
        z = r.normal(0, .62)
        length = r.uniform(.17, .36)*(.80+.05*i)
        curl = -lean*r.uniform(.1, .5)+r.normal(0, .25)
        wide = r.uniform(.012, .019)
        m = max(12, int(length/.0075))
        tone = r.uniform(.72, 1.1)
        for q in range(m):
            u = (q+1)/m
            e = lean+curl*u*u
            step = np.array([np.sin(e)*np.cos(z), np.cos(e)*np.cos(z), np.sin(z)])*length/m
            b = a+step
            # Slim at the foot, fullest past the middle, drawn out to a point.
            w = wide*(.35+.65*np.sin(np.pi*min(1, u**.8*.92+.04)))*(1-.55*u**3)
            for x in (-1, 1, r.uniform(-.5, .5)):
                f = e+x*r.uniform(.30, .75)
                size = w*r.uniform(.8, 1.5)
                g = b[:2]+np.array([np.sin(f), np.cos(f)])*size
                # Shoots on the upper side catch the sky, the others sit in their shade.
                up = np.clip(.5+.5*(np.cos(f)*.5-x*np.sin(e)*.7)+r.normal(0, .14), 0, 1)
                lit = tone*(.16+.84*u**.7)*(.42+.58*up)*(.72+.28*np.clip(b[2]*4+.5, 0, 1))
                lift = b[2]+(.012 if abs(x) < 1 else 0)+r.uniform(0, .004)
                segs.append((*b[:2], *g, .0027, .15+.75*u, lift, lit))
                c = f+(1 if r.uniform() < .5 else -1)*r.uniform(.4, .8)
                segs.append((*g, *(g+np.array([np.sin(c), np.cos(c)])*size*.45), .0020, .25+.75*u, lift+.001, lit*1.12))
            a = b
    for x0, y0, x1, y1, w, t, lift, bright in segs:
        a, b = (np.array([.5+(x-.5)*GROW, y*GROW])*n for x, y in ((x0, y0), (x1, y1)))
        R = w*GROW*n
        i0, j0 = np.floor(np.minimum(a, b)-R-2).astype(int)
        i1, j1 = np.ceil(np.maximum(a, b)+R+2).astype(int)
        i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, n), min(j1, n)
        if i1 <= i0 or j1 <= j0:
            continue
        X, Y = np.meshgrid(np.arange(i0, i1)+.5, np.arange(j0, j1)+.5)
        e = b-a
        u = ((X-a[0])*e[0]+(Y-a[1])*e[1])/(e@e)
        d = np.hypot(X-a[0]-np.clip(u, 0, 1)*e[0], Y-a[1]-np.clip(u, 0, 1)*e[1])/R
        box = np.s_[j0:j1, i0:i1]
        hit = (d < 1) & (lift > top[box])
        s = (.45+.55*np.sqrt(np.clip(1-d*d, 0, 1)))*bright
        shade[box] = np.where(hit, s, shade[box])
        tip[box] = np.where(hit, np.clip(t, 0, 1), tip[box])
        top[box] = np.where(hit, lift, top[box])
        cover[box] = np.maximum(cover[box], hit)
    return [v.reshape(S, K, S, K).mean((1, 3)) for v in (shade, tip, cover)]


def main(out):
    grid = np.zeros((2*S, 2*S, 3))
    for k in range(4):
        shade, tip, cover = cell(300+k)
        full = np.maximum(cover, 1e-3)
        # Colour under the clear part continues the leaf so mip levels do not darken.
        a = np.where(cover > .02, shade/full, .62)
        b = np.where(cover > .02, tip/full, .5)
        y, x = (k//2)*S, (k % 2)*S
        grid[y:y+S, x:x+S] = np.stack([a, b, cover], -1)
        print('cover', cover.mean().round(3))
    png(Path(out)/'leaves.png', grid*255)


if __name__ == '__main__':
    main(sys.argv[1])

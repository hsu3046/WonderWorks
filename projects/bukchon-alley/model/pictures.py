"""Turn generated pictures into textures for the page: house fronts, worn surfaces and the city around the lane.

python3 model/pictures.py <folder of pictures> <src/assets> [fronts | surfaces | far]     needs numpy and Pillow with AVIF

The prompts are in model/prompts.json. Each front and each strip of city comes as a pair, by day and by night;
what is brighter at night is a lit window, and that is kept as a map of its own so that the page can switch it on.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from openings import CUT, OPENINGS, UNIT

# Picture, how much of its colour stays, and how much of its contrast.
SURFACES = dict(asphalt=('mat-asphalt', .55, 1.15), plaster=('mat-plaster', .8, 1.5), concrete=('mat-concrete', .5, 1.15), stone=('mat-stone', .4, .62),
                roof=('mat-roof', .75, 1.1), timber=('mat-timber', .6, .8), brick=('mat-render', .3, 1.))
LEVEL = .30       # mean of every surface; src/surface.ts divides by it
STRIPS = ('north', 'east', 'south', 'west')
SPREAD, OVERLAP = 100., 10.        # degrees that one strip covers, and shares with the next


def linear(v):
    return np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)


def display(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= .0031308, v*12.92, 1.055*v**(1/2.4)-.055)


def load(path, size=None):
    im = Image.open(path)
    if size:
        im = im.resize(size, Image.LANCZOS)
    v = np.asarray(im.convert('RGBA'), 'f4')/255
    return linear(v[..., :3]), v[..., 3]


def save(path, colour, alpha=None, quality=62, mode='avif'):
    v = np.round(display(colour)*255).astype('u1')
    if alpha is not None:
        v = np.dstack([v, np.round(np.clip(alpha, 0, 1)*255).astype('u1')])
    more = dict(subsampling='4:4:4', speed=3) if mode == 'avif' else dict(method=6, exact=True)
    Image.fromarray(v).save(path, mode, quality=quality, **more)
    return path.stat().st_size


def grey(c):
    return c@np.array([.2126, .7152, .0722])


def soft(v, px):
    """A plain box blur, twice."""
    for axis in (0, 1, 0, 1):
        pad = [(0, 0)]*v.ndim
        pad[axis] = (px+1, px)
        s = np.cumsum(np.pad(v, pad, mode='edge'), axis)
        n = v.shape[axis]
        v = (np.take(s, np.arange(n)+2*px+1, axis)-np.take(s, np.arange(n), axis))/(2*px+1)
    return v


def lit(day, night):
    """What a night picture adds to a sixth of the daylight one."""
    return np.maximum(night-day*.16-.012, 0)


def fronts(source, out):
    total = 0
    for name, holes in OPENINGS.items():
        cut = 1. if name.startswith('walls') else CUT
        pair = []
        for file in (name, 'night-'+name):
            im = Image.open(source/f'{file}.png').convert('RGB')
            pair.append(load_image(im.crop((0, 0, im.width, round(im.height*cut)))))
        day, night = pair
        # Lamp light belongs behind the windows; what differs elsewhere is only grain.
        frame = np.zeros((1024, 1024))
        for x0, y0, x1, y1, _ in holes:
            i0, i1 = (round(v/UNIT*1024) for v in (x0, x1))
            j0, j1 = (round(v/UNIT/cut*1024) for v in (y0, y1))
            frame[j0+2:j1-2, i0+2:i1-2] = 1
        glow = np.sqrt(np.clip(grey(lit(day, night))*3.2, 0, 1))*frame
        # Texture rows count up from the foot of the wall.
        total += save(out/f'{name}-a.avif', day[::-1], 1-.96*glow[::-1], 60)
        print(f"    '{name}': ({', '.join(f'{v:.3f}' for v in day.mean((0, 1)))}),   # lit {np.mean(glow > .2):.3f}")
    return total


def load_image(im, size=1024):
    return linear(np.asarray(im.resize((size, size), Image.LANCZOS), 'f4')/255)


def surfaces(source, out):
    total = 0
    for name, (file, colour, contrast) in SURFACES.items():
        c = load_image(Image.open(source/f'{file}.png').convert('RGB'))
        # Broad light and dark would show where the picture repeats.
        wide = np.fft.irfft2(np.fft.rfft2(grey(c))*np.exp(-(np.hypot(*np.meshgrid(np.fft.fftfreq(1024)*1024, np.fft.rfftfreq(1024)*1024, indexing='ij'))/1.6)**2), s=(1024, 1024))
        c = c/(wide/wide.mean())[..., None]
        c = c/c.mean((0, 1))
        g = grey(c)[..., None]
        c = np.maximum(g+(c-g)*colour, .02)**contrast
        for _ in range(4):
            c = np.clip(c*LEVEL/c.mean((0, 1)), 0, 1)
        seam = np.abs(c[:, 0]-c[:, -1]).mean()/np.abs(np.diff(c, axis=1)).mean(), np.abs(c[0]-c[-1]).mean()/np.abs(np.diff(c, axis=0)).mean()
        size = save(out/f'{name}-p.avif', c, quality=56)
        total += size
        print(f'{name:9s} contrast {grey(c).std()/LEVEL:.2f} seam {seam[0]:.1f} {seam[1]:.1f} {size//1000} KB')
    return total


def join(a, b, cost):
    """The path from top to bottom that crosses the overlap where it is least noticed."""
    h, w = cost.shape
    best = cost.copy()
    for j in range(1, h):
        up = np.pad(best[j-1], 1, constant_values=np.inf)
        best[j] += np.minimum(np.minimum(up[:-2], up[1:-1]), up[2:])
    x = int(best[-1].argmin())
    side = np.empty((h, w), 'f4')
    for j in range(h-1, -1, -1):
        side[j] = np.clip((np.arange(w)-x)/3+.5, 0, 1)
        if j:
            lo = max(x-1, 0)
            x = lo+int(best[j-1, lo:x+2].argmin())
    return a*(1-side[..., None])+b*side[..., None]


def far(source, out):
    """Four strips become one ring, which is then folded into four rows of a square."""
    H, ROW, INNER, WIDE = 724, 512, 500, 2048
    strips = []
    for name in STRIPS:
        day, alpha = load(source/f'far-{name}.png')
        night, _ = load(source/f'night-far-{name}.png', (day.shape[1], day.shape[0]))
        alpha = np.clip((alpha-.10)/.80, 0, 1)
        glow = lit(day, night)*(alpha > .5)[..., None]
        glow = np.where(grey(glow)[..., None] > .035, glow, 0)
        strips.append(np.dstack([day*alpha[..., None], alpha, glow]).astype('f4'))
    w = strips[0].shape[1]
    lap = round(w*OVERLAP/SPREAD)
    ring = []
    for k in range(4):
        a, b = strips[k-1][:, -lap:], strips[k][:, :lap]
        d = np.abs(a[..., :4]-b[..., :4]).sum(-1)
        ring += [join(a, b, soft(d, 2)+.02), strips[k][:, lap:-lap]]
    ring = np.concatenate(ring, 1)
    # The first joint lies half an overlap before the middle of the way from west to north.
    ring = np.roll(ring, -lap//2, 1)
    n = ring.shape[1]
    rows = []
    for k in range(4):
        # One degree more on both sides, so that neighbours in the picture are neighbours in the ring.
        x = (np.arange(WIDE)+.5)/WIDE*92-1+k*90
        i = x/360*n-.5
        i0, f = np.floor(i).astype(int), (i % 1)[None, :, None]
        row = ring[:, i0 % n]*(1-f)+ring[:, (i0+1) % n]*f
        y = np.linspace(-6/INNER, 1+6/INNER, ROW)*H-.5
        y = np.clip(y, 0, H-1.001)
        j, g = np.floor(y).astype(int), (y % 1)[:, None, None]
        s = soft(row, 1)*.35+row*.65
        rows.append(s[j]*(1-g)+s[j+1]*g)
    sheet = np.concatenate(rows)
    alpha = sheet[..., 3]
    colour = sheet[..., :3]/np.maximum(alpha, .02)[..., None]
    # Beyond the edge of a roof the colour goes on, so that smaller copies keep a clean outline.
    weight = alpha
    for px in (2, 6, 18):
        a, b = soft(sheet[..., :3], px), soft(alpha, px)
        need = (alpha < .5)[..., None]
        colour = np.where(need & (b[..., None] > .02) & (weight[..., None] < .5), a/np.maximum(b, .02)[..., None], colour)
        weight = np.where(b > .02, 1, weight)
    colour = np.where(weight[..., None] < .5, colour[alpha > .9].mean(0), colour)
    total = save(out/'far.webp', colour, alpha, 82, 'webp')
    glow = np.maximum(sheet[..., 4:], 0)
    glow = glow.reshape(1024, 2, 1024, 2, 3).max((1, 3))*.6+glow.reshape(1024, 2, 1024, 2, 3).mean((1, 3))*.4
    total += save(out/'far-glow.webp', glow, None, 76, 'webp')
    print('far', colour[alpha > .9].mean(0).round(3), f'{total//1000} KB')
    return total


def main(source, out, *names):
    source, out = Path(source), Path(out)
    total = sum(dict(fronts=fronts, surfaces=surfaces, far=far)[n](source, out) for n in names or ('fronts', 'surfaces', 'far'))
    print(f'{total/1e6:.2f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:])

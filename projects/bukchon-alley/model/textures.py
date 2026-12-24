"""Surface textures, computed from noise: albedo and normal+roughness for every layer in kit.LAYERS.

python3 model/textures.py <out dir> [layer…]        writes <layer>-a.png (sRGB) and <layer>-n.png (normal xy, roughness)
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import struct
import sys
import types
import zlib
from pathlib import Path

import numpy as np

try:
    import mathutils  # noqa: F401
except ImportError:
    # kit.py only needs Blender's triangulator for geometry; the layer table works without it.
    fake, geo = types.ModuleType('mathutils'), types.ModuleType('mathutils.geometry')
    fake.Vector = tuple
    geo.delaunay_2d_cdt = None
    sys.modules.update({'mathutils': fake, 'mathutils.geometry': geo})
sys.path.insert(0, str(Path(__file__).parent))
from kit import LAYERS

N = 1024
# Metres covered by one repeat; src/surface.ts uses the same numbers.
SIZE = dict(plain=1., granite=1.2, wood=1.2, clay=.8, plaster=1.6, asphalt=2., brick=1.2, paver=1.2,
            slate=1.5, concrete=2., bark=.8, soil=.8, rubble=1., paint=1., zinc=1.5, plank=1.2)

fy, fx = np.meshgrid(np.fft.fftfreq(N)*N, np.fft.rfftfreq(N)*N, indexing='ij')
Y, X = np.meshgrid((np.arange(N)+.5)/N, (np.arange(N)+.5)/N, indexing='ij')


def cloud(seed, beta=1.6, lo=1, hi=400, sx=1., sy=1.):
    """Seamless noise with a power-law spectrum between two spatial frequencies; sx, sy stretch it."""
    r = np.random.default_rng(seed)
    f = np.hypot(fx*sx, fy*sy)
    a = np.where(f > 0, np.maximum(f, 1e-3)**-beta, 0)*(1/(1+(lo/np.maximum(f, 1e-3))**6))*np.exp(-(f/hi)**2)
    v = np.fft.irfft2(a*(r.normal(size=f.shape)+1j*r.normal(size=f.shape)), s=(N, N))
    return (v-v.mean())/v.std()


def blur(v, px):
    return np.fft.irfft2(np.fft.rfft2(v)*np.exp(-2*(np.pi*px/N)**2*(fx**2+fy**2)), s=(N, N))


def cells(nx, ny, seed, jitter=.9, warp=None):
    """Worley cells on a wrapped grid: distance to the nearest and second point, and the cell's id."""
    r = np.random.default_rng(seed)
    ox, oy = r.uniform(.5-jitter/2, .5+jitter/2, (2, ny, nx))
    u, v = X*nx, Y*ny
    if warp is not None:
        u, v = u+warp[0], v+warp[1]
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    d1, d2, idx = np.full((N, N), 9.), np.full((N, N), 9.), np.zeros((N, N), int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            gx, gy = iu+dx, iv+dy
            a, b = gx % nx, gy % ny
            d = np.hypot(gx+ox[b, a]-u, gy+oy[b, a]-v)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            idx = np.where(near, b*nx+a, idx)
            d1 = np.where(near, d, d1)
    return d1, d2, idx


def step(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def take(idx, seed, scale=1.):
    return np.random.default_rng(seed).normal(0, scale, idx.max()+1)[idx]


def sample(img, x, y):
    """Bilinear lookup with wrap-around."""
    x, y = x*N-.5, y*N-.5
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x-i, y-j
    g = lambda q, p: img[q % N, p % N]
    return (g(j, i)*(1-a)+g(j, i+1)*a)*(1-b)+(g(j+1, i)*(1-a)+g(j+1, i+1)*a)*b


def rgb(v, warm=0.):
    """Grey value to colour, leaning warm (+) or cool (−)."""
    v = np.asarray(v, float)
    return np.stack([v*(1+warm), v, v*(1-warm)], -1)


# Every maker returns albedo (any scale; the mean is fixed later), height in metres and roughness.

def plain():
    v = 1+.035*cloud(1, 1.4, 2, 120)+.018*cloud(2, .4, 60, 500)
    return rgb(v), .00012*cloud(3, .8, 20, 400), .50+.05*cloud(4, 1.4, 2, 90)


def granite():
    w = (cloud(10, .8, 40, 300)*.16, cloud(11, .8, 40, 300)*.16)
    d1, d2, i = cells(400, 400, 12, warp=w)
    pick = np.random.default_rng(13).uniform(size=i.max()+1)[i]
    tone = np.where(pick < .40, .54+.03*take(i, 14), np.where(pick < .74, .49+.03*take(i, 15), np.where(pick < .92, .43+.03*take(i, 16), .27)))
    warm = np.where(pick < .40, .055, .012)
    v = blur(tone, .6)*(1+.07*cloud(17, 1.7, 1, 30)+.04*cloud(18, .5, 80, 480))
    stain = step(.6, 2.4, cloud(19, 1.8, 1, 24))*.16
    pits = step(1.0, 2.6, cloud(20, .5, 40, 300))
    h = .00030*cloud(21, .7, 12, 260)-.0007*pits
    return np.stack([v*(1+warm), v*(1+warm*.25), v*(1-warm)], -1)*(1-stain-.12*pits)[..., None], h, .78+.05*cloud(22, 1, 8, 200)


def grain(seed, rings, wander, sharp=.72):
    """Flat-sawn figure: growth rings cut lengthwise, so u runs along the board."""
    bend = wander*cloud(seed, 2.2, 1, 9, 1., .30)+wander*.12*cloud(seed+1, 1.5, 3, 60, 1, .2)
    t = (Y+bend)*rings
    f = t-np.floor(t)
    late = np.where(f < sharp, (f/sharp)**2.2, 1-step(sharp, 1, f))
    ring = np.random.default_rng(seed+2).uniform(.45, 1, rings+1)[np.floor(t).astype(int) % rings]
    pores = cloud(seed+3, .35, 30, 500, 1., .045)
    fibre = cloud(seed+4, .7, 6, 400, 1., .05)
    return late*ring, pores, fibre


def checks(seed, count, length, depth=1.):
    """Drying cracks: thin, wavy, tapering, along u."""
    r = np.random.default_rng(seed)
    out = np.zeros((N, N))
    bend = cloud(seed+1, 2., 1, 20, 1, .4)*.0035
    for _ in range(count):
        x0, y0, L, w = r.uniform(), r.uniform(), length*r.uniform(.35, 1), r.uniform(.0006, .0019)*depth
        dx = (X-x0+.5) % 1-.5
        dy = (Y+bend-y0+.0016*np.sin(dx*r.uniform(18, 40)+r.uniform(0, 6))+.5) % 1-.5
        taper = np.clip(1-(np.abs(dx)/(L/2))**2.4, 0, 1)
        out = np.maximum(out, np.clip(1.25-np.abs(dy)/(w*np.sqrt(taper)+1e-6), 0, 1)*(taper > 0))
    return out


def wood():
    """Old structural timber: weathered, checked, stained."""
    late, pores, fibre = grain(30, 44, .016)
    crack = np.maximum(checks(36, 22, .62), .6*checks(37, 90, .22, .55))
    base = np.array([1.16, 1., .84])
    worn = step(-.8, 1.6, cloud(38, 1.8, 1, 26, 1, .5))
    v = (1.12-.34*late)*(1+.13*fibre+.07*pores)*(.74+.40*worn)*(1+.06*cloud(39, 1.6, 1, 14))
    grey = step(.9, 2.2, cloud(40, 1.6, 2, 40, 1, .35))*.35
    c = rgb(v)*base
    c = c*(1-grey[..., None])+rgb(v*1.18)*grey[..., None]
    c *= (1-.80*crack)[..., None]
    return c, .00045*fibre+.00050*(1-late)-.0028*blur(crack, .8), .70+.06*fibre-.10*worn+.15*crack


def plank():
    """Sawn boards: cleaner, with visible figure and a few knots."""
    r = np.random.default_rng(50)
    late, pores, fibre = grain(51, 38, .017, .78)
    knot = np.zeros((N, N))
    v = (1.10-.36*late)*(1+.09*fibre+.05*pores)
    for _ in range(4):
        x0, y0, s = r.uniform(), r.uniform(), r.uniform(.006, .011)
        dx, dy = (X-x0+.5) % 1-.5, (Y-y0+.5) % 1-.5
        q = np.hypot(dx*.55, dy)/s+.12*cloud(60, 1, 8, 90)
        ring = .5+.5*np.cos(q*7)
        halo = np.exp(-(q/2.6)**2)
        v = v*(1-halo*.30)+halo*.10*ring
        knot = np.maximum(knot, 1-step(.75, 1.05, q))
    v *= 1-.62*knot
    crack = checks(62, 7, .35, .7)
    c = rgb(v*(1+.06*cloud(63, 1.6, 1, 16)))*np.array([1.14, 1., .85])*(1-.75*crack)[..., None]
    return c, .00022*fibre+.00022*(1-late)-.0016*blur(crack, .7), .55+.05*fibre+.05*late+.2*crack


def clay():
    """Fired grey tile: silvery bloom over a dark, slightly porous skin."""
    bloom = step(-1.2, 1.8, cloud(70, 1.7, 2, 36))
    pit = step(1.9, 2.9, cloud(71, .5, 60, 420))
    brush = cloud(72, .8, 10, 300, 1., .10)
    v = (.91+.17*bloom)*(1+.05*brush+.05*cloud(73, .3, 90, 500))*(1-.45*pit)
    lichen = step(2.1, 3.0, cloud(74, 1.2, 8, 90))*.5
    c = rgb(v, -.015)*(1-lichen[..., None])+rgb(1.75*np.ones((N, N)), .03)*lichen[..., None]
    return c, .00020*brush-.0007*pit+.0004*lichen, .60-.10*bloom+.03*cloud(75, .8, 20, 300)+.15*lichen


def plaster():
    trowel = np.abs(cloud(80, 1.5, 3, 60, 1., .55))
    crack = np.clip(1-np.abs(cloud(81, 1.9, 2, 70))/.018, 0, 1)*step(.7, 1.6, cloud(82, 1.6, 1, 8))
    stain = step(.7, 2.4, cloud(83, 1.7, 1, 26, 1., .5))
    v = 1+.022*cloud(84, 1.3, 2, 60)-.030*trowel+.02*cloud(85, .3, 90, 500)
    c = rgb(v)*(1-stain[..., None]*np.array([.07, .10, .16]))*(1-.30*crack)[..., None]
    return c, .00045*cloud(86, 1.2, 5, 140)+.00012*cloud(87, .3, 120, 500)-.0008*crack, .86+.03*cloud(88, 1, 10, 200)


def asphalt():
    """Worn lane: rounded stones standing out of darker binder."""
    w = (cloud(90, .9, 16, 160)*.30, cloud(91, .9, 16, 160)*.30)
    d1, d2, i = cells(190, 190, 92, warp=w)
    e1, e2, j = cells(330, 330, 93)
    big = step(.04, .30, d2-d1)*(np.random.default_rng(94).uniform(size=i.max()+1)[i] < .62)
    small = step(.05, .34, e2-e1)
    pick = np.random.default_rng(95).uniform(size=i.max()+1)[i]
    stone = np.where(pick < .13, .37, np.where(pick < .60, .275, .215))*(1+.13*take(i, 96))
    fine = .165+.080*small*(1+.45*take(j, 97))
    wear = .62+.38*step(-1.4, 1.4, cloud(98, 1.4, 7, 60))
    v = fine*(1-big*wear)+stone*big*wear
    # Broad stains would show as a pattern where the tile repeats; the page adds those itself.
    v /= blur(v, 60)/v.mean()
    h = .0012*big*wear+.0006*small+.0003*cloud(100, .6, 40, 400)
    warm = np.where(pick < .2, .03, 0)*big
    return rgb(v, warm), blur(h, .6), .90-.16*big*wear


def courses(cols, rows, joint, seed, chips, drift=.004):
    """Running bond. Returns brick mask, brick id and the distance to the nearest joint in metres (1.2 m tile)."""
    r = np.random.default_rng(seed)
    wob = (cloud(seed+1, 1.2, 4, 80)*.0006*chips, cloud(seed+2, 1.2, 4, 80)*.0006*chips)
    y = (Y+wob[1])*rows
    row = np.floor(y).astype(int)
    slip = r.normal(0, drift, rows)[row % rows]
    x = (X+wob[0]+slip)*cols+.5*(row % 2)
    col = np.floor(x).astype(int)
    idx = (row % rows)*cols+col % cols
    fx_, fy_ = x-col, y-row
    d = np.minimum(np.minimum(fx_, 1-fx_)*1.2/cols, np.minimum(fy_, 1-fy_)*1.2/rows)
    corner = np.hypot(np.minimum(fx_, 1-fx_)*1.2/cols, np.minimum(fy_, 1-fy_)*1.2/rows)
    d = d+chips*cloud(seed+3, .9, 14, 220)*.0012-np.clip(.012-corner, 0, 1)*.25
    return step(joint*.42, joint*.72, d), idx, d


def brick():
    face, i, d = courses(6, 18, .010, 110, .30, .0025)
    v = (1+.10*take(i, 111))*(1+.05*cloud(112, 1.1, 8, 200)+.03*cloud(113, .3, 100, 500))
    warm = .016*take(i, 114)+.02
    pit = step(2., 3., cloud(115, .6, 40, 300))
    drag = cloud(116, .6, 30, 400, .12, 1.)
    mortar = .80*(1+.06*cloud(117, .8, 20, 400))
    streak = 1-.10*step(.4, 2.2, cloud(118, 1.6, 2, 40, 1., .12).T)
    c = rgb(v*(1-.35*pit), warm)*face[..., None]+rgb(mortar, .015)*(1-face)[..., None]
    return c*streak[..., None], .0042*face+.00022*drag*face-.0010*pit*face+.0004*cloud(119, .8, 30, 400)*(1-face), .84+.05*(1-face)


def paver():
    face, i, d = courses(6, 14, .0105, 130, .9, .014)
    dome = 1-np.exp(-np.maximum(d, 0)/.006)
    v = (1+.21*take(i, 131))*(1+.08*cloud(132, 1.2, 4, 160)+.04*cloud(133, .3, 100, 500))
    dust = step(.3, 2., cloud(134, 1.5, 3, 80))*.22
    grit = .19*(1+.25*cloud(135, .5, 60, 420))
    c = rgb(v, .014*take(i, 136))*(1-dust[..., None])+rgb(1.45*np.ones((N, N)), .01)*dust[..., None]
    c = c*face[..., None]+rgb(grit, .05)*(1-face)[..., None]
    tilt = (X*6 % 1-.5)*take(i, 137, .0010)+(Y*14 % 1-.5)*take(i, 138, .0010)
    return c, (.0050*dome+tilt+take(i, 139, .0004))*face+.0004*cloud(140, .7, 20, 300), .80+.08*(1-face)-.05*dust


def slate():
    """Honed dark stone cladding with faint cleft and rain marks."""
    vein = np.exp(-(cloud(150, 1.8, 2, 40, 1., .6)/.05)**2)*step(.2, 1.4, cloud(151, 1.6, 1, 10))
    speck = cloud(152, .2, 120, 500)
    run = step(.3, 2.2, cloud(153, 1.5, 3, 70, .10, 1.))
    v = 1+.10*cloud(154, 1.7, 1, 40)+.045*speck+.03*cloud(155, .8, 20, 200)
    v = v*(1+.05*vein)*(1-.12*run)
    cleft = cloud(156, 1.5, 3, 120)
    return rgb(v, -.012+.012*cloud(157, 1.6, 1, 12)), .00045*cleft+.00010*speck, .66+.06*cloud(158, 1.4, 2, 60)+.06*run


def concrete():
    pore = step(2.25, 2.9, cloud(170, .7, 30, 260))
    run = step(.2, 2.2, cloud(171, 1.5, 3, 60, .10, 1.))
    crack = np.clip(1-np.abs(cloud(172, 1.9, 1, 60))/.012, 0, 1)*step(.9, 1.8, cloud(173, 1.6, 1, 7))
    v = (1+.085*cloud(174, 1.7, 1, 30)+.035*cloud(175, .3, 90, 500))*(1-.45*pore)*(1-.14*run)*(1-.5*crack)
    return rgb(v, .008), .00035*cloud(176, 1., 10, 300)-.0016*pore-.001*crack, .85+.04*cloud(177, 1, 6, 100)


def bark():
    """Juniper: long shredding ribbons that split and overlap along the limb."""
    bend = cloud(190, 2., 1, 12, 1., .4)*.010
    r1 = cloud(191, .9, 7, 110, 1., .055)
    ribbon = np.abs(sample(r1, X, Y+bend))
    ridge = np.clip(1-ribbon*1.35, 0, 1)
    split = step(.2, 1.4, cloud(192, .8, 20, 260, 1., .035))
    gap = step(.55, .95, 1-ridge)
    v = (.70+.60*ridge)*(1+.16*cloud(193, .6, 20, 420, 1, .06))*(1-.35*split)*(1-.50*gap)
    pale = step(.5, 2., cloud(194, 1.4, 2, 50, 1., .3))
    c = np.stack([v*(1.10-.06*pale), v*(1+.02*pale), v*(.90+.16*pale)], -1)
    return c, .0052*ridge**.7-.0022*split-.0026*gap, .92-.05*ridge


def soil():
    d1, d2, i = cells(70, 70, 210, warp=(cloud(211, .8, 10, 90)*.4, cloud(212, .8, 10, 90)*.4))
    clod = np.sqrt(np.clip(1-d1**2*1.6, 0, 1))
    e1, e2, j = cells(210, 210, 213)
    v = (.55+.55*clod)*(1+.12*take(i, 214))*(1+.12*cloud(215, .5, 30, 480))
    needle = np.zeros((N, N))
    r = np.random.default_rng(216)
    for _ in range(420):
        x0, y0, a, L = r.uniform(), r.uniform(), r.uniform(0, np.pi), r.uniform(.010, .030)
        px, py = int(x0*N), int(y0*N)
        k = int(L*N)+3
        ys, xs = np.mgrid[-k:k+1, -k:k+1]/N
        s, t = xs*np.cos(a)+ys*np.sin(a), -xs*np.sin(a)+ys*np.cos(a)
        m = np.clip(1.6-np.abs(t)*N, 0, 1)*(np.abs(s) < L/2)
        q = np.ix_(np.arange(py-k, py+k+1) % N, np.arange(px-k, px+k+1) % N)
        needle[q] = np.maximum(needle[q], m*r.uniform(.5, 1))
    c = rgb(v)*np.array([1.05, 1., .92])
    c = c*(1-needle[..., None]*.8)+np.array([2.3, 1.55, .85])*needle[..., None]*.8
    return c, .0050*clod+.0010*(1-e1)+.0010*needle, .95-.02*needle


def rubble():
    d1, d2, i = cells(9, 9, 230, warp=(cloud(231, 1.4, 3, 60)*.35, cloud(232, 1.4, 3, 60)*.35))
    facet = (X*9 % 1-.5)*take(i, 233, .006)+(Y*9 % 1-.5)*take(i, 234, .006)
    v = (1+.10*cloud(235, 1.5, 2, 80)+.09*cloud(236, .5, 40, 480)+.05*take(i, 237))
    iron = step(.8, 2.4, cloud(238, 1.5, 2, 40))[..., None]
    c = rgb(v, .02)*(1-iron*np.array([.0, .10, .24]))
    return c, facet+.0018*cloud(239, 1.3, 4, 160)+.0004*cloud(240, .4, 80, 400), .88+.03*cloud(241, 1, 6, 90)


def paint_():
    run = step(.6, 2.4, cloud(250, 1.4, 3, 60, .10, 1.))
    peel = step(2.2, 2.6, cloud(251, 1.3, 4, 120))
    v = (1+.02*cloud(252, 1.4, 2, 60))*(1-.08*run)*(1-.35*peel)
    return rgb(v), .00022*cloud(253, .7, 60, 300)-.0004*peel, .58+.05*cloud(254, 1.3, 2, 60)+.25*peel


def zinc():
    v = 1+.06*cloud(260, 1.8, 1, 30)+.02*cloud(261, .5, 40, 480, 1., .1)
    spot = step(1.6, 2.8, cloud(262, 1.2, 6, 90))
    return rgb(v*(1+.12*spot), -.01), .0010*cloud(263, 2.6, 1, 10)+.00004*cloud(264, .4, 60, 500), .42+.06*cloud(265, 1.4, 2, 70)+.10*spot


MAKERS = dict(plain=plain, granite=granite, wood=wood, clay=clay, plaster=plaster, asphalt=asphalt, brick=brick, paver=paver, slate=slate,
              concrete=concrete, bark=bark, soil=soil, rubble=rubble, paint=paint_, zinc=zinc, plank=plank)


def png(path, a):
    a = np.clip(np.round(a), 0, 255).astype('u1')
    h, w, c = a.shape
    raw = np.concatenate([np.zeros((h, 1), 'u1'), a.reshape(h, -1)], 1).tobytes()
    part = lambda k, d: struct.pack('>I', len(d))+k+d+struct.pack('>I', zlib.crc32(k+d))
    kind = {1: 0, 3: 2, 4: 6}[c]
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n'+part(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, kind, 0, 0, 0))+part(b'IDAT', zlib.compress(raw, 6))+part(b'IEND', b''))


def encode(v):
    v = np.clip(v, 0, 1)
    return 255*np.where(v <= .0031308, v*12.92, 1.055*v**(1/2.4)-.055)


def main(out, names):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name in names or LAYERS:
        c, h, r = MAKERS[name]()
        c = np.maximum(c, 0)
        # Tints in the model are ratios to the mean colour, so the mean must be exact.
        for _ in range(4):
            c = np.clip(c*np.array(LAYERS[name])/c.mean((0, 1)), 0, 1)
        d = SIZE[name]/N
        gx, gy = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*d), (np.roll(h, -1, 0)-np.roll(h, 1, 0))/(2*d)
        k = 1/np.sqrt(1+gx*gx+gy*gy)
        # Image rows run down while v runs up: textures load unflipped, so row 0 is v = 0.
        n = np.stack([-gx*k, -gy*k], -1)
        png(out/f'{name}-a.png', encode(c))
        png(out/f'{name}-n.png', np.concatenate([127.5+127.5*n, 255*np.clip(r, .04, 1)[..., None]], -1))
        print(f'{name:9s} mean {c.mean((0, 1)).round(3)} slope {np.hypot(gx, gy).mean():.3f} rough {r.mean():.2f}', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])

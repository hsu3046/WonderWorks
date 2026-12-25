"""Surface textures, computed from noise: albedo and relief for the layers in MAKERS, and one map of weather.
The other layers in kit.LAYERS are pictures of whole walls; pictures.py makes those.

python3 model/textures.py <out dir> [layer… | weather]
    writes <layer>-a.png (sRGB), <layer>-n.png (slope along u and v, height) and weather.png (stains, runs, grime)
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
SIZE = dict(plain=1., granite=1.2, wood=1.2, clay=.8, plaster=1.6, asphalt=1.5, brick=1.2, paver=1.2,
            slate=1.5, concrete=2., bark=.8, soil=.8, rubble=1., glaze=.6, zinc=1.5, plank=1.2, hewn=1.2)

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


def chipped(n, seed, tilt=1., round_=.35, warp=.25):
    """Broken stone: the highest of many tilted planes, so that flat facets meet along sharp ridges. About −1…1."""
    r = np.random.default_rng(seed)
    ox, oy = r.uniform(.08, .92, (2, n, n))
    lift, tx, ty = r.uniform(-.5, .5, (n, n)), r.normal(0, tilt, (n, n)), r.normal(0, tilt, (n, n))
    u, v = X*n+warp*cloud(seed+1, 1.5, 2, n*3), Y*n+warp*cloud(seed+2, 1.5, 2, n*3)
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    best = np.full((N, N), -9.)
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            a, b = (iu+i) % n, (iv+j) % n
            du, dv = u-(iu+i)-ox[b, a], v-(iv+j)-oy[b, a]
            best = np.maximum(best, lift[b, a]+tx[b, a]*du+ty[b, a]*dv-round_*3*(du*du+dv*dv))
    best -= best.mean()
    return best/best.std()*.5


def crystals(seed, across, dark=.11):
    """Granite: milky feldspar, grey quartz and flakes of black mica that gather in clusters."""
    w = (cloud(seed, .8, 40, 300)*.20, cloud(seed+1, .8, 40, 300)*.20)
    d1, d2, i = cells(across, across, seed+2, warp=w)
    pick = np.random.default_rng(seed+3).uniform(size=i.max()+1)[i]
    milk = pick < .56
    tone = np.where(milk, .66+.055*take(i, seed+4), .45+.055*take(i, seed+5))
    warm = np.where(milk, .035+.030*take(i, seed+6), -.01)
    e1, e2, j = cells(int(across*1.6), int(across*1.6), seed+7, warp=w)
    chance = np.random.default_rng(seed+8).uniform(size=j.max()+1)[j]
    mica = chance < dark*(1+.75*np.clip(cloud(seed+9, 1.2, 6, 60), -1.1, 2))
    tone = np.where(mica, .15+.09*np.random.default_rng(seed+10).uniform(size=j.max()+1)[j], tone)
    warm = np.where(mica, 0, warm)
    tone, warm = blur(tone, .5), blur(warm, .8)
    return np.stack([tone*(1+warm), tone, tone*(1-warm*1.5)], -1), mica, milk


def level(v):
    """The same field with every value equally common, 0…1."""
    return (np.argsort(np.argsort(v, axis=None))/(v.size-1)).reshape(v.shape)


def rgb(v, warm=0.):
    """Grey value to colour, leaning warm (+) or cool (−)."""
    v = np.asarray(v, float)
    return np.stack([v*(1+warm), v, v*(1-warm)], -1)


# Every maker returns albedo (any scale; the mean is fixed later) and height in metres.
# Broad stains would show where a tile repeats, so they belong to weather() and not here.

def scratches(seed, count, length, width=.0006):
    r = np.random.default_rng(seed)
    out = np.zeros((N, N))
    for _ in range(count):
        x0, y0, a, L = r.uniform(), r.uniform(), r.uniform(0, np.pi), length*r.uniform(.2, 1)
        k = int(L*N/2)+3
        ys, xs = np.mgrid[-k:k+1, -k:k+1]/N
        s, t = xs*np.cos(a)+ys*np.sin(a), -xs*np.sin(a)+ys*np.cos(a)+r.uniform(-1.5, 1.5)*(xs**2+ys**2)
        m = np.clip(1.3-np.abs(t)/width, 0, 1)*np.clip(1-(2*s/L)**2, 0, 1)
        q = np.ix_(np.arange(int(y0*N)-k, int(y0*N)+k+1) % N, np.arange(int(x0*N)-k, int(x0*N)+k+1) % N)
        out[q] = np.maximum(out[q], m*r.uniform(.3, 1))
    return out


def plain():
    """Painted metal and plastic: brush marks, scuffs, dust in the hollows."""
    speck = step(1.7, 2.8, cloud(5, .5, 60, 420))
    scuff = scratches(6, 150, .14)
    v = (1+.05*cloud(1, 1.4, 4, 160)+.035*cloud(2, .4, 60, 500))*(1-.35*speck)*(1+.35*scuff)
    return rgb(v, .01*cloud(7, 1.4, 3, 60)), .00016*cloud(3, .8, 20, 400)-.0004*speck-.00022*scuff


def granite():
    """Bush-hammered granite: crystals a few millimetres wide and a face pecked all over."""
    c, mica, milk = crystals(10, 340)
    peck = np.minimum(cells(110, 110, 21, jitter=1.)[0]*1.6, 1)
    pits = step(1.3, 2.6, cloud(20, .6, 40, 260))
    h = .00055*peck+.00024*cloud(23, .5, 60, 420)+.00016*milk-.0009*pits
    return c*(1+.05*cloud(18, 1.2, 6, 80)-.28*pits)[..., None], h


def hewn():
    """The same stone split with a pitching tool: broken planes, steps and bruised white edges."""
    big, mid, small = chipped(14, 410, 1.1, .35), chipped(33, 415, 1.25, .30), chipped(80, 420, 1.2, .4)
    c, mica, milk = crystals(425, 340, .11)
    h = .0050*big+.0034*mid+.0014*small+.00035*cloud(440, .5, 50, 420)
    # Ridges are bruised pale where the tool hit; hollows hold dust.
    edge = h-blur(h, 14)
    edge = np.clip(edge/edge.std(), -2.2, 2.2)
    return c*(1+.085*edge+.04*cloud(441, 1.2, 6, 80))[..., None], h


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
    """Old structural timber: stained dark, then weathered until the grain stands up."""
    late, pores, fibre = grain(30, 44, .016)
    crack = np.maximum(checks(36, 34, .62), .7*checks(37, 150, .22, .55))
    base = np.array([1.16, 1., .84])
    bare = step(.25, 1.5, cloud(38, 1.5, 3, 90, 1, .22)+.35*fibre)
    v = (1.16-.46*late)*(1+.17*fibre+.12*pores)*(1+.05*cloud(39, 1.3, 4, 50, 1, .3))
    c = rgb(v)*base*(1-.22*bare)[..., None]+rgb(v*1.32)*np.array([1.05, 1., .92])*(.34*bare)[..., None]
    c *= (1-.86*crack)[..., None]
    return c, .00075*fibre+.00085*(1-late)-.0036*blur(crack, .8)


def plank():
    """Sawn boards: open grain, dark pores and a few knots."""
    r = np.random.default_rng(50)
    late, pores, fibre = grain(51, 38, .017, .78)
    knot = np.zeros((N, N))
    v = (1.14-.50*late)*(1+.13*fibre+.10*pores)
    for _ in range(4):
        x0, y0, s = r.uniform(), r.uniform(), r.uniform(.006, .011)
        dx, dy = (X-x0+.5) % 1-.5, (Y-y0+.5) % 1-.5
        q = np.hypot(dx*.55, dy)/s+.12*cloud(60, 1, 8, 90)
        ring = .5+.5*np.cos(q*7)
        halo = np.exp(-(q/2.6)**2)
        v = v*(1-halo*.30)+halo*.10*ring
        knot = np.maximum(knot, 1-step(.75, 1.05, q))
    v *= 1-.62*knot
    line = step(1.0, 2.3, cloud(64, .5, 40, 480, 1., .035))
    crack = np.maximum(checks(62, 12, .35, .7), .5*checks(65, 60, .16, .5))
    c = rgb(v*(1-.38*line))*np.array([1.14, 1., .85])*(1-.80*crack)[..., None]
    return c, .00040*fibre+.00055*(1-late)-.00035*line-.0022*blur(crack, .7)


def clay():
    """Fired grey tile: silvery bloom over a dark, sandy skin, with crusts of lichen."""
    bloom = step(-1.1, 1.7, cloud(70, 1.4, 4, 90))
    pit = step(1.6, 2.7, cloud(71, .5, 60, 420))
    brush = cloud(72, .8, 10, 300, 1., .10)
    sand = cloud(73, .3, 90, 500)
    d1, _, i = cells(26, 26, 76, warp=(cloud(77, 1., 8, 160)*.16, cloud(78, 1., 8, 160)*.16))
    size = np.random.default_rng(79).uniform(-.55, .36, i.max()+1)[i]*step(-.4, 1.2, cloud(74, 1.4, 2, 12))
    lichen = step(0, .06, size-d1)*(1-.45*step(.10, .30, size-d1))
    v = (.80+.38*bloom)*(1+.09*brush+.09*sand)*(1-.55*pit)
    c = rgb(v, -.015)*(1-lichen*.75)[..., None]+np.array([1.75, 1.82, 1.60])*(1+.10*sand)[..., None]*(lichen*.75)[..., None]
    return c, .00034*brush+.00016*sand-.0010*pit+.0007*lichen


def plaster():
    """Lime and paint over sand: trowel arcs, hairline cracks, blisters."""
    trowel = np.abs(cloud(80, 1.5, 3, 60, 1., .55))
    crack = np.clip(1-np.abs(cloud(81, 1.7, 3, 90))/.022, 0, 1)*step(.4, 1.5, cloud(82, 1.6, 2, 10))
    chip = step(2.0, 2.25, cloud(89, 1.1, 8, 160))
    sand = cloud(87, .3, 120, 500)
    v = (1+.035*cloud(84, 1.2, 4, 80)-.045*trowel+.035*sand)*(1-.45*crack)*(1-.22*chip)
    return rgb(v, .012*chip), .0007*cloud(86, 1.2, 5, 140)+.00022*sand-.0012*crack-.0008*chip


def asphalt():
    """Worn lane: crushed stones, a few of them nearly white, set in black binder with open pores."""
    w = (cloud(90, .9, 16, 160)*.34, cloud(91, .9, 16, 160)*.34)
    d1, d2, i = cells(215, 215, 92, warp=w)
    e1, e2, j = cells(400, 400, 93, warp=w)
    pick, small_pick = (np.random.default_rng(k).uniform(size=q.max()+1)[q] for k, q in ((95, i), (99, j)))
    shown = np.random.default_rng(94).uniform(size=i.max()+1)[i] < .60
    big = step(.10, .26, d2-d1)*shown
    small = step(.10, .32, e2-e1)*(small_pick < .72)
    stone = np.where(pick < .07, .50, np.where(pick < .36, .285, .215))*(1+.16*take(i, 96))
    chip = np.where(small_pick < .05, .42, .205)*(1+.18*take(j, 97))
    pore = step(1.0, 2.2, cloud(101, .7, 50, 380))*(1-big)
    v = .135*(1-small)+chip*small
    v = (v*(1-big)+stone*(1+.06*cloud(102, .5, 60, 480))*big)*(1-.50*pore)
    v /= blur(v, 60)/v.mean()
    h = .0007*big+.0004*small+.00020*cloud(100, .6, 40, 400)-.0011*pore
    warm = np.where(pick < .5, .022*take(i, 103), 0)*big
    return rgb(v, warm), blur(h, .5)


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
    """Wire-cut face, burnt spots, chipped arrises and salt near the joints."""
    face, i, d = courses(6, 18, .010, 110, .55, .0025)
    sand = cloud(113, .3, 100, 500)
    v = (1+.13*take(i, 111))*(1+.08*cloud(112, 1.0, 8, 220)+.06*sand)
    warm = .024*take(i, 114)+.02
    pit = step(1.5, 2.6, cloud(115, .6, 40, 300))
    burnt = step(1.2, 2.2, cloud(120, 1.1, 10, 120))*.30
    drag = cloud(116, .6, 30, 400, .10, 1.)
    salt = step(.9, 2.3, cloud(121, 1.2, 5, 140))*np.exp(-np.maximum(d, 0)/.010)*.40
    mortar = .80*(1+.12*cloud(117, .6, 20, 460))
    c = rgb(v*(1-.50*pit)*(1-burnt)*(1+.05*drag), warm)
    c = c*(1-salt)[..., None]+rgb(1.5*np.ones((N, N)))*salt[..., None]
    c = c*face[..., None]+rgb(mortar, .015)*(1-face)[..., None]
    return c, .0046*face+.00045*drag*face-.0014*pit*face+.00018*sand+.0006*cloud(119, .8, 30, 400)*(1-face)


def paver():
    face, i, d = courses(6, 14, .0105, 130, .9, .014)
    dome = 1-np.exp(-np.maximum(d, 0)/.006)
    speck = cloud(133, .25, 90, 500)
    pit = step(1.5, 2.6, cloud(141, .6, 40, 300))
    v = (1+.21*take(i, 131))*(1+.10*cloud(132, 1.2, 4, 160)+.11*speck)*(1-.45*pit)
    rub = np.exp(-np.maximum(d, 0)/.010)*.18
    grit = .19*(1+.38*cloud(135, .5, 60, 460))
    c = rgb(v, .014*take(i, 136))*(1-rub[..., None])+rgb(1.35*np.ones((N, N)), .01)*rub[..., None]
    c = c*face[..., None]+rgb(grit, .05)*(1-face)[..., None]
    across = (X*6+.5*(np.floor(Y*14) % 2)) % 1-.5
    tilt = across*take(i, 137, .0012)+(Y*14 % 1-.5)*take(i, 138, .0012)
    return c, (.0052*dome+tilt+take(i, 139, .0005))*face+.0005*cloud(140, .7, 20, 300)+.00018*speck-.0010*pit*face


def slate():
    """Flamed dark stone cladding: fine crystals, faint cleft and pale veins."""
    vein = np.exp(-(cloud(150, 1.8, 2, 40, 1., .6)/.05)**2)*step(.2, 1.4, cloud(151, 1.6, 1, 10))
    c, mica, milk = crystals(152, 420, .20)
    g = c.mean(-1)
    cleft = cloud(156, 1.4, 4, 160)
    v = (.62+.72*g/g.mean()*.55)*(1+.10*cloud(154, 1.4, 4, 60)+.06*cloud(155, .8, 20, 200))*(1+.16*vein)
    return rgb(v, -.012+.012*cloud(157, 1.6, 2, 12)), .00075*cleft+.00022*cloud(158, .3, 90, 500)-.0003*mica


def concrete():
    """Cast against boards: air holes, sand showing through the skin, hairline cracks."""
    pore = step(2.0, 2.6, cloud(170, .7, 24, 220))
    crack = np.clip(1-np.abs(cloud(172, 1.7, 2, 80))/.016, 0, 1)*step(.7, 1.7, cloud(173, 1.6, 1, 7))
    worn = step(.2, 1.5, cloud(178, 1.0, 5, 140))
    d1, d2, i = cells(330, 330, 179)
    sand = step(.05, .3, d2-d1)*(1+.30*take(i, 180))
    v = (1+.07*cloud(174, 1.4, 4, 60)+.05*cloud(175, .3, 90, 500))*(1-.55*pore)*(1-.55*crack)*(1+(.22*sand-.24)*worn)
    return rgb(v, .008), .00045*cloud(176, 1., 10, 300)+.00050*sand*worn-.0022*pore-.0014*crack


def bark():
    """Juniper: long shredding ribbons that split, lift and overlap along the limb."""
    bend = cloud(190, 2., 1, 8, 1., .5)*.012
    strips = sample(cloud(191, 1.1, 6, 70, 11., 1.), X, Y+bend)
    # Every contour of a stretched field is a ribbon with one lifted edge.
    turn = strips*1.25+.12*cloud(196, .8, 20, 200, 7., 1.)
    ribbon = turn-np.floor(turn)
    lift = ribbon**1.6
    gap = step(.90, 1., ribbon)+(1-step(0, .10, ribbon))
    hair = sample(cloud(195, .5, 50, 480, 16., 1.), X, Y+bend)
    split = step(1.1, 2.1, sample(cloud(192, .7, 30, 300, 18., 1.), X, Y+bend))
    v = (.72+.46*lift)*(1+.15*hair+.08*cloud(193, .5, 60, 460))*(1-.55*split)*(1-.62*gap)
    pale = step(.4, 1.9, cloud(194, 1.4, 2, 50, 1., .3))
    c = np.stack([v*(1.10-.06*pale), v*(1+.02*pale), v*(.90+.16*pale)], -1)
    return c, .0040*lift-.0018*split-.0022*gap+.00040*hair


def soil():
    d1, d2, i = cells(70, 70, 210, warp=(cloud(211, .8, 10, 90)*.4, cloud(212, .8, 10, 90)*.4))
    clod = np.sqrt(np.clip(1-d1**2*1.6, 0, 1))
    e1, e2, j = cells(210, 210, 213)
    v = (.40+.70*clod)*(1+.16*take(i, 214))*(1+.18*cloud(215, .5, 30, 480))
    needle = np.zeros((N, N))
    r = np.random.default_rng(216)
    for _ in range(700):
        x0, y0, a, L = r.uniform(), r.uniform(), r.uniform(0, np.pi), r.uniform(.010, .036)
        px, py = int(x0*N), int(y0*N)
        k = int(L*N)+3
        ys, xs = np.mgrid[-k:k+1, -k:k+1]/N
        s, t = xs*np.cos(a)+ys*np.sin(a), -xs*np.sin(a)+ys*np.cos(a)
        m = np.clip(1.6-np.abs(t)*N, 0, 1)*(np.abs(s) < L/2)
        q = np.ix_(np.arange(py-k, py+k+1) % N, np.arange(px-k, px+k+1) % N)
        needle[q] = np.maximum(needle[q], m*r.uniform(.4, 1))
    c = rgb(v)*np.array([1.05, 1., .92])
    c = c*(1-needle[..., None]*.8)+np.array([2.3, 1.55, .85])*needle[..., None]*.8
    return c, .0050*clod+.0010*(1-e1)+.0010*needle


def rubble():
    """Field stone: weathered planes, coarse grain and iron stains."""
    big, mid, small = chipped(7, 230, 1., .5), chipped(24, 233, 1.1, .5), chipped(70, 236, 1.1, .5)
    c, mica, milk = crystals(242, 230, .10)
    g = c.mean(-1)
    iron = step(.6, 2.2, cloud(238, 1.4, 3, 50))[..., None]
    v = (.30+.70*g/g.mean())*(1+.16*np.clip(mid, -2, 1.2)+.10*cloud(235, 1.4, 3, 80)+.09*cloud(236, .5, 40, 480))
    return rgb(v, .02)*(1-iron*np.array([.0, .12, .28])), .0060*big+.0030*mid+.0012*small+.0005*cloud(240, .4, 80, 400)


def glaze():
    """Glazed tile: the skin pools and ripples, with pinholes, fine crazing and splashes of lime."""
    d1, d2, i = cells(34, 34, 250, warp=(cloud(251, 1.2, 4, 60)*.25, cloud(252, 1.2, 4, 60)*.25))
    craze = np.clip(1-(d2-d1)/.030, 0, 1)*step(-.3, 1., cloud(253, 1.4, 2, 14))
    hole = step(2.5, 3.0, cloud(254, .5, 60, 420))
    pool = cloud(255, 1.3, 3, 50)
    d3, _, k = cells(44, 44, 256, jitter=1., warp=(cloud(257, 1., 8, 90)*.08, cloud(258, 1., 8, 90)*.08))
    drop = np.random.default_rng(259).uniform(-1.4, .20, k.max()+1)[k]
    lime = np.exp(-((d3-drop)/.030)**2)*(drop > .08)*.12+step(1.9, 3.2, cloud(247, .9, 10, 260))*.10
    v = (1+.045*pool+.03*cloud(248, .8, 20, 200))*(1-.30*craze)*(1-.6*hole)
    c = rgb(v)*(1-lime)[..., None]+rgb(4.2*np.ones((N, N)), .02)*lime[..., None]
    return c, .00042*cloud(249, 1.6, 6, 60)+.00006*pool-.00012*craze-.0005*hole+.00006*lime


def zinc():
    """Weathered sheet: a soft patina, handling scratches and white bloom."""
    spot = step(1.3, 2.6, cloud(262, 1.1, 6, 120))
    grainy = cloud(261, .5, 40, 480, 1., .1)
    scuff = scratches(266, 110, .22)
    v = (1+.07*cloud(260, 1.4, 4, 60)+.045*grainy)*(1+.26*spot)*(1+.22*scuff)
    return rgb(v, -.01), .0010*cloud(263, 2.6, 1, 10)+.00008*cloud(264, .4, 60, 500)-.00012*scuff


def weather():
    """Five metres of what rain and dust do to a wall: broad stains, runs that fade downwards, and grime."""
    r = np.random.default_rng(300)
    runs = np.zeros((N, N))
    wander = cloud(301, 1.8, 1, 14, 1., 1.)*.0035
    for _ in range(420):
        x0, top, L, w = r.uniform(), r.uniform(), r.uniform(.05, .50)**1.2, r.uniform(.0008, .0060)
        down = (top-Y) % 1
        near = np.abs((X+wander-x0+.5) % 1-.5)
        body = np.clip(1-down/L, 0, 1)**.8*np.clip(down/.006, 0, 1)
        runs = np.maximum(runs, np.exp(-(near/(w*(.45+.75*down/L)))**2)*body*r.uniform(.25, 1))
    veil = step(-.4, 2.2, cloud(302, 1.2, 4, 160)*.25+cloud(303, 1.1, 6, 200, .06, 1.)*.9)
    runs = np.clip(.85*runs*(1+.25*cloud(304, .6, 30, 400))+.42*veil, 0, 1)
    stains = level(cloud(305, 1.65, 1, 220))
    grime = level(cloud(306, 1.05, 5, 460))
    return np.stack([stains, runs, grime], -1)


MAKERS = dict(plain=plain, granite=granite, wood=wood, clay=clay, plaster=plaster, asphalt=asphalt, brick=brick, paver=paver, slate=slate,
              concrete=concrete, bark=bark, soil=soil, rubble=rubble, glaze=glaze, zinc=zinc, plank=plank, hewn=hewn)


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
    for name in names or [*MAKERS, 'weather']:
        if name == 'weather':
            png(out/'weather.png', 255*weather())
            continue
        c, h = MAKERS[name]()
        c = np.maximum(c, 0)
        # Tints in the model are ratios to the mean colour, so the mean must be exact.
        for _ in range(6):
            c = np.clip(c*np.array(LAYERS[name])/c.mean((0, 1)), 0, 1)
        d = SIZE[name]/N
        gx, gy = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*d), (np.roll(h, -1, 0)-np.roll(h, 1, 0))/(2*d)
        k = 1/np.sqrt(1+gx*gx+gy*gy)
        # Image rows run down while v runs up: textures load unflipped, so row 0 is v = 0.
        n = np.stack([-gx*k, -gy*k], -1)
        # Height is relative: its mean must sit at the middle, where the page changes nothing.
        z = (h-h.mean())/h.std()*.20
        for _ in range(4):
            z = np.clip(z-z.mean(), -.5, .5)
        png(out/f'{name}-a.png', encode(c))
        png(out/f'{name}-n.png', np.concatenate([127.5+127.5*n, 255*(z+.5)[..., None]], -1))
        lum = c.mean(-1)
        print(f'{name:9s} mean {c.mean((0, 1)).round(3)} contrast {lum.std()/lum.mean():.2f} slope {np.hypot(gx, gy).mean():.3f}', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])

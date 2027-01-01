# SPDX-License-Identifier: GPL-3.0-only
"""Author the connected karst passage. Coordinates here are (east, downstream, elevation), metres."""
import json
from functools import lru_cache
from pathlib import Path

import fast_simplification as decimate
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation
import trimesh

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / 'public' / 'karst'
COLLECTION = HERE.parents[1] / 'projects'
# S, river axis, chamber centre, wall radius, lowest bed, roof above datum.
SECTIONS = np.array([
    [-17, -3, -3,  .1,  4,  9], [-10,-3,-4, 8, 1.8, 8],
    [0,   0,  0,  10, .55,  9], [7, 0, 0, 15, -1.7, 12],
    [20,  1, -1,  25, -4, 19], [32,-.5, -1, 29, -5, 21],
    [44,  3,  1,  19, -3, 16], [55, 8, 8, 7.2, -.8, 8],
    [62, 10, 10,   9,  1, 11], [77, 5, 4, 18, 5.1, 24],
    [86,  1, -2,  16,  7, 21], [98, -6, -6, 7.3, 3.2, 10],
    [107,-7, -7,  11, .9, 15], [117, -2, -4, 20, -6, 21],
    [129, 4,  0,  24, -16.8, 18], [138, 7, 5, 20, -20.4, 9],
    [150, 9,  9,  10, -18, -5], [159, 6, 6, 6.4, -16.9, -11],
    [171, 2,  1,  12, -19, -8.8], [181, -4, -4, 7, -17.7, -11.4],
    [192,-9, -9,  10, -20, -9], [205,-8,-10, 20, -24, 7],
    [220, 1, -1,  18, -22, -.5], [230, 5, 4, 10, -18, -9],
    [241, 5,  5,  .1, -14, -8],
])
route, middle, width, bed, roof = [PchipInterpolator(SECTIONS[:, 0], v) for v in SECTIONS.T[1:]]
PI = np.pi
# A sill, a split veil and the much higher drop beyond the saddle.
# x, s, start elevation, end elevation, width, horizontal displacement in x and s
FALLS = [[11.2, 34., 8.42, 0, 2.2, -2.34, -2.52], [13.1, 32.4, 8.14, 0, .9, -1.1, -2.35],
         [-10., 132.5, 2.54, -16, 4.8, 3.6, -4.8], [-13.6, 131., 2.21, -16, 1.6, 3.4, -4.2]]
EYES = [(-5.35, 32., 7.4, 5.6), (1.1, 75.6, 1.65, 5.3), (-15.6, 133., 3.4, 2.76)]
# Sample points for bounced daylight and shadow penumbras, not visible fixtures.
BOUNCE = [(1., 24., 1., 12.), (-7., 33., 15., 11.), (11., 33., 6., 6.),
          (4., 43., 3., 6.), (5., 76., 11., 8.), (-10., 126., 2., 9.),
          (-4., 133., -13., 11.), (2., 169., -12., 6.), (-9., 209., -18., 9.)]


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0., 1.)
    return t * t * (3. - 2. * t)


# Entry, exit, signed eastward displacement and length of each throat.
FORKS = json.loads((HERE / 'src/forks.json').read_text())


def branch(s):
    return sum(d*smooth(a,a+r,s)*smooth(b,b-r,s) for a,b,d,r in FORKS)


def banks(s):
    x = route(s) + branch(s)
    # Keep the original shore and extend the outer wall past the new river.
    return np.minimum(middle(s)-width(s), x-6.8), np.maximum(middle(s)+width(s), x+6.8)


def noise(x, s, y=0.):
    """Continuous value noise with a new phase on each bedding plane."""
    X, S, Y = np.floor(x), np.floor(s), np.floor(y)
    f, g, h = [smooth(0, 1, a) for a in (x - X, s - S, y - Y)]
    def plane(z):
        i = X + 47. * S + 173. * z
        def val(k):
            return np.modf(np.sin(k * 47.175) * 11375.413)[0]
        return ((1-f)*val(i) + f*val(i+1)) * (1-g) + ((1-f)*val(i+47) + f*val(i+48))*g
    return plane(Y) * (1-h) + plane(Y+1) * h


def skylight(x, s):
    return np.minimum.reduce([np.hypot((x-a)/rx, (s-b)/rz) for a, b, rx, rz in EYES]) + \
           .12 * noise(x*.75, s*.66) + .04 * noise(x*2.4, s*2.8)


def elevations(x, s, ceil=False):
    w = width(s)
    u = np.abs((x - middle(s)) / w)
    axis = np.abs(x - route(s))
    broad = noise(x*.133, s*.106, -2)
    fine = noise(x*.52, s*.47, 5.1)
    grain = noise(x*1.45, s*1.38, -7)
    relief = broad * 2.15 + .73 * fine + .245 * grain + .118 * noise(4*x, 4*s)
    space = roof(s) - bed(s)
    if ceil:
        shelf = .19 * u**3 + .15*smooth(.58, .94, u) * (.85 + .27*broad)
        return roof(s) - shelf * space + relief * np.clip(space/12, .23, 1.42)
    # A scalloped shoreline and a quiet, continuously walkable path up the middle.
    shore = smooth(.22, .85, u + .17*broad + .05*fine)
    banks = shore * np.minimum(8., space*.29) + .115 * space * u**4
    banks += 1.4 * np.exp(-((s-2)/7)**2) * smooth(1, 4, axis)
    rise = smooth(1.3, 5, axis)
    base = bed(s) + .115 * relief
    h = base + rise * (banks + relief * np.clip(space/15, .29, 1.3))
    # Plunge pools are scoured below the river bed, back from the descent.
    for a, b, _, low, _, dx, ds in FALLS:
        depth = low - 3.8 + .37*relief
        k = np.hypot((x-a-dx)/5.2, (s-b-ds)/5.8)
        h += np.minimum(0., depth-h) * (1.-smooth(.38,1.73,k)) * rise
    # Tufa lips face the incoming viewer. Roughness increases towards the foot.
    r = np.hypot((x-16.2)/6.3, (s-37.)/5.65)
    q = np.hypot((x+15.)/8.8, (s-138.)/8.)
    for distance, height in [(r,8.25), (q,2.25)]:
        ledge = 1. - smooth(.89,1.18,distance+.053*fine+.023*grain)
        h += np.maximum(0.,height+.23*relief-h)*ledge
    return h


def carve(x, s, ceil=False):
    # Erode a low throat at each end, then open into a higher central vault.
    # Limit the original relief calculation to the original river valley.
    dx = branch(s)
    edge = np.abs(x-route(s)-dx)
    strength = smooth(6.6, 2.5, edge)*smooth(.1, 3., np.abs(dx))
    turn = smooth(-4.,-2.,s)*smooth(6.,1.,s)+smooth(224.,229.,s)*smooth(234.,232.,s)
    strength = np.maximum(strength,turn*smooth(6.,3.8,abs(x-route(s))))
    ref = np.clip(x, middle(s)-width(s), middle(s)+width(s))
    base = elevations(ref,s,ceil)
    detail = noise(.44*x,.39*s)+.31*noise(x*1.6,s*1.53)
    if ceil:
        arch = np.maximum(bed(s),np.where(s<96.,0.,-16.))+5.7+detail
        arch += np.select([s<51,s<100,s<150,s<190],[.23,.54,.35,.052],.32)*np.abs(dx)
        target = np.minimum(roof(s)+1.4,arch)
        # Keep the sky openings, and the original ceiling over shared ground.
        strength *= smooth(3.6,7.,np.abs(x-route(s)))
    else:
        target = bed(s)+.13*detail
        # A pair of raised green banks in the fern grotto.
        target += smooth(2.,3.5,edge)*smooth(9.,19.,s)*smooth(45.,35.,s)*5.8
        strength *= smooth(1.2,2.5,abs(x-route(s)))
    return base+(target-base)*strength


def grid(rows, columns, wrap=False, reverse=False):
    i = np.arange((rows-1)*columns, dtype='i').reshape(rows-1, columns)
    j = np.roll(i, -1, 1)
    if not wrap:
        i, j = i[:, :-1], j[:, :-1]
    f = np.stack([i, j, i+columns, j, j+columns, i+columns], -1).reshape(-1, 3)
    return f[:, ::-1] if reverse else f


class Cave:
    def __init__(self, cache):
        self.cache = cache
        self.rng = np.random.default_rng(1327)
        self.parts = []
        self.clusters = []
        self.seeds = dict(ferns=[], roots=[], drips=[], larvae=[], pools=[], weeds=[], falls=FALLS, eyes=EYES,
                          path=[[round(float(v), 3) for v in (s, route(s), bed(s))] for s in np.arange(-6., 235., .5)])

    def add(self, kind, v, f):
        self.parts.append((kind, v.reshape(-1, 3).astype('f'), f.astype('i')))

    def shell(self):
        # The two sheets meet a separately eroded, overhanging wall along each bank.
        s = np.linspace(-17., 241., 773)
        left, right = banks(s)
        u = np.linspace(-1, 1, 133)
        x = middle(s)[:, None] + width(s)[:, None] * u
        x += (left-middle(s)+width(s))[:,None]*smooth(-.65,-1,u)
        x += (right-middle(s)-width(s))[:,None]*smooth(.65,1,u)
        u = np.broadcast_to(s[:, None], x.shape)
        floor = np.stack([x, u, carve(x, u)], -1)
        ceiling = np.stack([x, u, carve(x, u, True)], -1)
        ground = grid(*x.shape)
        r = floor.reshape(-1, 3)[ground].mean(1)
        water = np.where(r[:, 1] < 95, 0, -16)
        gravel = (r[:, 2] < water + .4 + noise(r[:, 0], r[:, 1])*.55)
        self.add('bed', floor, ground[gravel])
        self.add('rock', floor, ground[~gravel])
        up = grid(*x.shape, reverse=True)
        r = ceiling.reshape(-1, 3)[up].mean(1)
        opening = skylight(r[:, 0], r[:, 1]) < 1.
        self.add('rock', ceiling, up[~opening])
        # Cut an actual shaft at each aperture. Extend all cut edges upwards.
        edges = np.concatenate([up[opening][:, [i, (i+1)%3]] for i in range(3)])
        _, ids, n = np.unique(np.sort(edges, 1), axis=0, return_index=True, return_counts=True)
        a, b = edges[ids[n == 1]].T
        line, inv = np.unique([a, b], return_inverse=True)
        xy = ceiling.reshape(-1, 3)[line]
        shaft = np.repeat(xy[None, :, :], 9, axis=0)
        shaft[:, :, 2] += np.linspace(0., 5.6, 9)[:, None]
        # This thinner fissure follows the dip of the bedding. Slant its throat
        # to admit a shaft of sunlight above the shallow rimstone pools.
        middle_eye = (xy[:,1] > 65) & (xy[:,1] < 90)
        up = np.linspace(0,5.6,9)[:,None]
        shaft[:,middle_eye,0] -= up*.39
        shaft[:,middle_eye,1] += up*.24
        for d in (0,1):
            shaft[1:, :, d] += self.rng.normal(0., .07, shaft[1:, :, d].shape)
            shaft[1:, :, d] += .31*noise(*(shaft[1:].transpose(2,0,1)*.76+d*16.))
        inv = inv.reshape(2, -1)
        n = len(line)
        a, b = inv[:, None, :] + (np.arange(8) * n)[None, :, None]
        self.add('rock', shaft, np.stack([a,b,b+n,a,b+n,a+n], -1).reshape(-1, 3))
        for p in xy[::2]:
            if p[1] < 50:
                self.seeds['roots'].append(p.tolist())
        for side, ix in [(-1, 0), (1, -1)]:
            begin, end = floor[:, ix], ceiling[:, ix]
            t = np.linspace(0, 1, 46)
            wall = begin[:, None] + (end-begin)[:, None] * t[None, :, None]
            y = wall[:, :, 2]
            k = y + .85 * np.sin(.11*s[:, None]) + noise(s[:, None]*.16, y*.25)
            d = 1.8 * noise(.21*s[:, None], k*.32) + .78*noise(.67*s[:, None], k*1.04)
            d += .3 * noise(s[:, None]*2.2, k*4.) - .5*np.abs(np.sin(k*1.3))
            wall[:, :, 0] += side * d * np.sin(t*PI)**.64 * np.minimum(1., width(s)/10.)[:, None]
            self.add('rock', wall, grid(*y.shape, reverse=(side == -1)))
        for at in (0, -1):
            self.add('rock', np.stack([floor[at], ceiling[at]]), grid(2, x.shape[1], reverse=at == 0))

    @lru_cache(None)
    def template(self, name, budget):
        if name in ('stalactite', 'stalagmite', 'salt'):
            obj = trimesh.load(self.cache / (name + '.glb'), force='mesh', process=False)
        else:
            work = 'fog-mountain' if name.startswith(('crag', 'slab')) else 'moonlit-river'
            batch = trimesh.load(COLLECTION / work / 'public/assets/rocks.glb', force='scene', process=False)
            obj = batch.geometry[name]
        # Remove the UV seam before reducing. The complete scene uses world-space mapping.
        obj.merge_vertices(merge_tex=True, merge_norm=True, digits_vertex=5)
        v, f = np.array(obj.vertices), np.array(obj.faces)
        if len(f) > budget:
            v, f = decimate.simplify(v, f, target_count=budget)
        v = v[:, [0, 2, 1]] * [1., -1., 1.]
        v -= (v.min(0) + v.max(0)) / 2.
        v /= np.ptp(v, axis=0)
        if name.startswith(('crag','slab')):
            # The two photogrammetry faces have open backs. Fold the rim
            # behind the outcrop before bedding the scan into a cave wall.
            edges = np.concatenate([f[:, [i,(i+1)%3]] for i in range(3)])
            _, idx, count = np.unique(np.sort(edges,axis=1), axis=0, return_index=True, return_counts=True)
            a, b = edges[idx[count==1]].T
            rim, inv = np.unique([a,b],return_inverse=True)
            j, k = inv.reshape(2,-1) + len(v)
            tip = np.full(len(j),len(v)+len(rim))
            v = np.vstack([v,v[rim]*.82+[0,.26,-.38],[0,.49,-.53]])
            f = np.vstack([f,np.stack([b,a,j,b,j,k,k,j,tip],-1).reshape(-1,3)])
        return v, f

    def rock(self, name, pos, size, spin, budget=410, tilt=(0., 0.), kind='rock'):
        v, f = self.template(name, budget)
        a = Rotation.from_euler('xyz', (*tilt, spin))
        self.add(kind, a.apply(v * size) + pos, f)

    def breakdown(self):
        rng = self.rng
        # Fallen blocks, broken ledges and a fan of scree below them.
        for i in range(355):
            s = rng.uniform(-6., 237.)
            side = rng.choice([-1,1])
            x = middle(s) + width(s) * side * rng.uniform(.42, 1.02)
            r = min(rng.lognormal(.73, .7), 6.8, abs(x-route(s))*.86-2.)
            if r < .4:
                continue
            h = elevations(x, s)
            z = r * rng.uniform(.52, 1.95)
            if i % 3 == 0:
                x = middle(s) + width(s)*side
                h = rng.uniform(bed(s), roof(s))
                r = min(width(s)*.5, 5.+r*.67)
                z = r*rng.uniform(.8, 1.9)
            model = rng.choice(['crag-far', 'slab-far'] if i%3==0 else ['boulder', 'dome'])
            spin = -side*1.57 + rng.uniform(-.41,.41) if i%3==0 else rng.uniform(0, 6.28)
            if abs(s-132.45)<3.7 and abs(x+11.)<3.7:
                s+=5.15
                h=elevations(x,s)
            self.rock(model, (x, s, h), (r, r*rng.uniform(.77, 1.7), z), spin,
                      570 if r > 3 else 220, rng.uniform(-.46, .46, 2))
        for i in range(1160):
            s = rng.uniform(-4, 234)
            x = route(s) + rng.uniform(-1, 1) * width(s) * .85
            if abs(x-middle(s)) > width(s) or (abs(x-route(s)) < 1.7 and s > 50):
                continue
            h = elevations(x, s)
            d = rng.uniform(.12, .5) + (rng.random()**5 * 1.55)
            self.rock('stone-' + rng.choice(list('abcd')), (x, s, h),
                      (d, d*rng.uniform(.45, 1.1), d*rng.uniform(.3, .89)),
                      rng.uniform(0, 6.28), 94 if d > .62 else 38, rng.uniform(-.32, .32, 2))
        # Blocks framing the water and the lips from which the two falls separate.
        for x,s,h,r,z in [(-4.7,5.2,.1,3.8,2.2),(4.8,4.6,-.04,2.5,1.6),(-7.8,7.3,.3,4.8,2.6),
                           (6.5,11.,-.2,3.1,2.0),(-8.4,21.,-.5,7.4,3.2),(-9.6,26,.6,5.4,2.7),
                           (7.1,34.,-.18,2.1,1.3),(12.4,35.2,7.2,5.2,2.5),(-11.,134.4,.39,9.,2.6),
                           (-15.6,132.2,.92,6.,2.7)]:
            self.rock('boulder', (x, s, h), (r, r*.8, z), .2*s, 1380)
        for x, s, top, base, w, dx, ds in FALLS:
            # Bedrock under the accelerating sheet of water. Erode a notch
            # through the sill and let the downstream face plunge into the bank.
            t = np.linspace(-.83,.26,23)[:,None]
            u = np.linspace(-.86,.86,43)[None,:]
            step = t+.053*np.sin(9.*u)+.015*np.sin(31.*u)
            ax = x+dx*step - u*w*ds/np.hypot(dx,ds)
            az = s+ds*step + u*w*dx/np.hypot(dx,ds)
            h = top-.25-.32*np.maximum(0.,-t)+.116*noise(u*w*4,t*5)
            h += .68*smooth(.45,.76,np.abs(u))+.046*noise(u*32,t*17)
            h -= 1.76*smooth(-.52,-.83,t)+5.45*smooth(.027,.26,t)+3.26*smooth(.74,.86,np.abs(u))
            self.add('rock',np.stack([ax,az,h],-1),grid(*h.shape,reverse=True))
            for _ in range(24):
                depth = rng.random()
                h = top-(top-base)*depth
                r = rng.uniform(1.5,4.)+.9*depth
                a = rng.uniform(-.8,.8)*w
                px = x + dx*depth*.7 + a - np.sign(dx)*.63
                ps = s + ds*depth*.7 - a*dx/ds*.5 + .84
                self.rock(rng.choice(['dome','boulder']),(px,ps,h-.8*r),(r,r*.95,1.36*r),
                          rng.uniform(0.,6.28), 525, rng.uniform(-.26,.26,2))


    def dripstone(self, x, s, h, length, radius, size=1, join=False):
        # Flowstone accumulates in many lobes. Vary the thickness of each lobe
        # down its own watercourse and thicken the roots where drips coalesce.
        rng = self.rng
        steps, count = ((7, 7), (13, 14), (24, 28), (54, 68))[size]
        a = np.arange(count)[None, :] * 2*PI/count
        t = np.linspace(0., 1., steps)[:, None]
        phase = rng.uniform(0., 16., 6)
        lobes = int(rng.integers(4, 9))
        w = a + .21*t + .06*np.sin(7*t + phase[2])
        wave = np.sin(lobes*w + phase[0]) + .35*np.sin(w*(lobes+2) + phase[4])
        channel = 1. + .17*wave + .19*np.abs(np.sin(a*11. + t*1.18 + phase[1]))
        channel += .16*np.sin(w*3. + phase[1]) + .086*np.sin(w*5. + phase[3])
        if join:
            equator = .55 + .22*np.sin(phase[4]) + .048*wave
            # A constricted neck with broad, tiered travertine flows below
            # and fluted drapery from above. Each fluting follows its own curve.
            seam = 1.-np.exp(-((t-equator)*4.6)**2)
            channel = .72*channel + .46*noise(np.cos(w)*1.7,np.sin(w)*1.7,2*t+phase[2])
            channel += .23*noise(np.cos(w)*5.8,np.sin(w)*5.8,4*t+phase[0])
            profile = .47+.44*seam + 1.04*(1.-t)**5 + .95*t**6
            profile += .08*np.sin(20.*t+phase[3]) + .07*np.sin(35.*t+2*wave)
        elif length < 0:
            profile = (.83 - .16*t + .75*(1.-t)**6) * (1-t)**rng.uniform(.55, 1.11) + .006
        else:
            profile = (.54 + .27*(1.-t) + .77*(1.-t)**7) * (1.-t**3)**.42 + .013
        r = radius * profile * np.maximum(channel,.32)
        r *= 1. + .07*np.sin(44.*t + phase[5] + 2.*wave) + .042*np.sin(27.*t + phase[2])
        if join:
            # Reduce the buried collars so they cannot jut out through a nearby bank.
            r *= .29 + .71*smooth(0.,.11,np.minimum(t,1.-t))
        else:
            r[0] *= .17
        u = np.cos(a)*r + .14*radius*np.sin(4.*t+phase[1])
        v = (np.sin(a)*r + .17*radius*np.cos(5.*t+phase[3])) * rng.uniform(.68, 1.24)
        z = h + length*t + np.minimum(1., radius)*.06*np.sin(7*a + phase[4]) * (1.-t)
        vertices = np.stack([x+u, s+v, z], -1).reshape(-1, 3)
        f = grid(steps, count, True, length < 0)
        for sign in (-1,1):
            end = np.arange(count) + (0 if sign==-1 else (steps-1)*count)
            cap = np.stack([end, np.roll(end, -1), np.full(count, len(vertices))], -1)
            vertices = np.vstack((vertices, vertices[end].mean(0)))
            f = np.concatenate([f, cap[:, ::-1] if sign*length < 0 else cap])
        self.add('flow', vertices, f)
        return vertices[-1]

    def formations(self):
        rng = self.rng
        # Large columns placed in staggered curtains, leaving a crooked line of sight.
        pillars = [
            (-7.9, 7.2, 1.75), (8.8, 9.7, 1.8), (12., 12., 2.4),
            (-11., 23.6, 2.08), (-13.2, 22.6, .78), (-16., 24.9, 2.25),
            (13.7, 22.5, 1.58), (-6.6, 42.6, 2.44), (-9.7, 43.8, 1.2),
            (6., 40.2, 1.7), (12.1, 47.1, 1.46), (3.3, 52.1, .96),
            (13.5, 63., .85), (5.75, 65., .92), (14., 72., 2.6), (1.8, 69., 1.95),
            (1., 72., 1.1), (-1.4, 81., 1.4), (9.5, 80., 2.4), (6., 89.6, 2.2),
            (-7.4, 90., 1.6), (-10.7, 100., 1.2), (-2., 105., 1.2), (-13.6, 108., 1.7),
            (6.3, 116.4, 2.45), (12., 132., 3.9), (-4., 139., 2.64), (3.5, 147., 1.65),
            (14.6, 151., 1.3), (3., 158., .56), (-3.5, 171., 1.6), (6.2, 173., 1.),
            (-8.1, 181.9, .8), (-4., 195., 1.4), (-17., 200., 2.6), (-.6, 206., 3.45),
            (3., 208., 1.5), (-8., 218., 3.3), (10., 223., 1.7), (1., 233., 1.65)]
        for x, s, radius in pillars:
            floor, top = elevations(x, s), elevations(x, s, True)
            if top < floor + 2 or skylight(x, s) < 1.01:
                continue
            # Deep roots disappear into the underlying bed and vault.
            root = min(3.4,1.+radius)
            self.dripstone(x, s, floor-root, top-floor+2.*root, radius, 3, True)
            for _ in range(17):
                a = rng.uniform(0, 2*PI)
                q = radius * rng.uniform(.54, 1.28)
                u, v = x+q*np.cos(a), s+q*np.sin(a)
                if abs(u-route(v)) < 2.0:
                    continue
                down = rng.random() < .63
                foot = elevations(u, v, down)
                length = rng.uniform(.17, .9) * (top-floor)
                margin = min(2.3, length*.4)
                self.dripstone(u, v, foot + (margin if down else -margin),
                               (length+margin)*(-1 if down else 1), rng.uniform(.14, .47)*radius, 1)
            self.clusters.append((x, s, radius))
        # Travertine ripples and scalloped folds from the CC0 salt specimen.
        for x, s, d in [(-5., 9., 1.6), (7.3, 15., 3.), (-9., 23., 3.2), (7.,40.,3.5),
                         (5., 60., 1.8), (13., 68., 3.2), (8.3, 82., 3.1), (-8., 100., 1.7),
                         (-4., 133., 4.), (8., 165., 2.), (-7., 180., 1.4),
                         (-12., 201., 3.4), (-3.5, 212., 4.7), (-4., 222., 1.9)]:
            h = elevations(x, s)
            self.rock('salt', (x,s,h+.28*d), (d,d*.84,1.15*d), rng.uniform(0., 6.28), 1330, kind='flow')
        # Secondary shapes from the Grab3D clusters. Elongate with gravity,
        # warp horizontal sections and bury the original flat support surface.
        for i in range(940):
            s = rng.uniform(-9, 238)
            x = middle(s) + width(s) * rng.uniform(-.9, .9)
            down = rng.random() < .69
            edge = abs(x-route(s))
            if (not down and edge < 2.5) or (down and skylight(x, s) < 1.14):
                continue
            foot = elevations(x, s, down)
            span = abs(elevations(x, s, not down) - foot)
            limit = (.42 if edge < 2.9 else .81) * span
            if down and edge < 3.:
                limit = min(limit, foot-max(bed(s), 0 if s < 98 else -16)-3.6)
            if limit < .48:
                continue
            length = min(limit, .6 + rng.random()**2 * (10. if down else 5.))
            if span < 3.1:
                continue
            radius = length * rng.uniform(.064, .152)
            h = foot + (1. if down else -1.) * min(1., length*.36)
            if i % 4 == 0:
                point = self.dripstone(x, s, h, length * (-1. if down else 1.), radius,
                                       2 if length > 4 else 1)
            else:
                v, f = self.template('stalactite' if down else 'stalagmite', 408 if length > 3.7 else 158)
                v = Rotation.from_euler('z', rng.uniform(0., 6.28)).apply(v * [radius*3., radius*3., length])
                v[:, :2] *= 1. + .22*noise(v[:, 0]*6, v[:, 1]*6, v[:, 2]*.7)[:, None]
                # Taper and extend the flat mesh base into the uneven host.
                foot_t = .5 + v[:, 2] / length * (1 if down else -1)
                bury = smooth(.69,1.,foot_t)
                v[:, :2] *= (1.-.46*bury[:,None])
                v[:, 2] += radius*bury * (1. if down else -1.)
                v += [x, s, h - .5*length if down else h + .5*length]
                self.add('flow', v, f)
                point = v[np.argmin(v[:, 2])]
            if down and (s < 54 or s > 129) and edge < 6. and point[2] > (1. if s<54 else -15.):
                self.seeds['drips'].append(point.tolist())

        # Drapery grows along fissures. Each hanging curtain has a sweep,
        # a scalloped lip and several very long terminal straws.
        for a, b, span, angle, size in [
            (-4.9, 8.1, 5.1, -.68, 6.92), (4.8,10.6,4.9,.51,7.4),
            (2.8,12.6,3.2,.73,6.3), (-8.1,21.3,7.2,.41,9.4),
            (11.4,24.,8.2,-.91,11.4), (3.1,37.8,11.,.38,12.2),
            (6.9,51.,4.,.33,4.6), (12.6,69.,6.,.72,10.),
            (7.8,83.,7.4,.82,9.),(-10.4,104.9,4.8,-.68,6.7),
            (2.4,114.7,8.,.1,11.6), (5.1,122.,9.4,1.18,17.5),
            (8.,151.,6.2,.2,6.),(2.,166.,9.,-.43,4.3),(-9.,191.,4.,.19,4.3),
            (-7.,213.5,12.6,.41,13.7)]:
            step = max(.14, size*.04)
            for d in np.arange(-span*.5,span*.5,step):
                x = a+np.cos(angle)*d + rng.uniform(-.19,.19)
                s = b+np.sin(angle)*d + .37*np.sin(d*2.8)
                if skylight(x,s) < 1.04:
                    continue
                height = elevations(x,s,True)
                short = abs(route(s)-x)<2.25
                limit = height-max(bed(s),0 if s<98 else -16)-(3.9 if short else .56)
                length = min(size*rng.uniform(.49,1.26)*(.85+.23*np.cos(d*2.36)), limit)
                if length < 1.6:
                    continue
                tip = self.dripstone(x,s,height+1.06,-length-1.06,step*rng.uniform(.69,2.3),2 if s<36 else 1)
                if s<54 or s>145:
                    self.seeds['drips'].append(tip.tolist())
                for _ in range(4):
                    self.dripstone(x+rng.uniform(-.42,.42),s+rng.uniform(-.55,.58),height+.76,
                                   -rng.uniform(.4,.98)*length-.76,rng.uniform(.16,.87)*step,0)
        # Fine, thin straws prefer common fracture lines across the vault.
        for _ in range(106):
            sx = rng.uniform(-1., 1.)
            ss = rng.uniform(-3, 233)
            for j in range(int(rng.integers(7, 18))):
                s = ss + rng.uniform(-.48,.48)
                x = middle(s) + sx*width(s)*.76 + j*.17 - 1.
                if skylight(x,s) < 1.05:
                    continue
                length = rng.uniform(.35, 2.8)
                h = elevations(x,s,True)
                if h-length < max(bed(s), 0 if s<98 else -16)+2.9 and abs(x-route(s)) < 3.1:
                    continue
                self.dripstone(x, s, h+.41, -length, length*rng.uniform(.042,.135), 0)

    def flows(self):
        # Low benches of eroded calcite. Group fingers at different stages of
        # growth around a common base and break the symmetry of a single cone.
        self.rng = np.random.default_rng(15174)
        rng=self.rng
        for x,s,z,r in [(5.22,11.06,.44,1.52),(-6.09,7.8,.56,1.55),(-8.6,22.8,.49,2.2),
                        (7.8,38.3,.3,1.79),(-1.6,46.,-.2,1.4),(-8.,108.4,1.25,.73),
                        (10.9,141.,-15.78,2.22),(4.7,160.7,-15.92,.75),(-4.1,173.,-15.96,1.38),
                        (-13.4,202.4,-19.77,1.86),(-5.03,205.1,-20.71,2.24),(-10.36,211.4,-20.34,1.8),
                        (-5.47,215.6,-18.26,1.45),(-7.63,218.,-15.66,1.93),(7.64,226.,-15.71,2.1)]:
            base = min(z-.4,elevations(x,s)-.12)
            self.rock('salt',(x,s,(base+z)*.5-.25),(r*1.53,r*1.63,z-base+1.14),rng.uniform(0,6.28),
                      2034, kind='flow')
            for i in range(12):
                a = 2.39996*i
                u, v = x+r*np.sin(a)*.5,s+r*np.cos(a)*.53
                if abs(route(v)-u) < 2:
                    continue
                h = min(z-.5,elevations(u,v)-.23)
                tall = r*rng.uniform(.14,1.37)
                self.dripstone(u,v,h,z-h+tall,r*rng.uniform(.09,.31),2 if i%4==0 else 1)

    def terraces(self):
        # Scalloped gours occupy a spring above the first chamber. Each lip
        # bears a thin bevel, a hollow and the horizontal water it impounds.
        rng = np.random.default_rng(969)
        shapes = [
            (2.42,69.05, 1.16,.65,3.41), (3.28,70.18, 2.08,1.13,3.93),
            (1.84,70.73, 1.13,.62,4.09), (3.38,71.91, 2.28,1.31,4.56),
            (2.74,73.45, 1.87,.98,4.93), (3.84,74.54, 2.59,1.47,5.35),
            (1.76,75.32, 1.18,.72,5.53), (4.33,76.19, 2.37,1.17,5.69),
            (3.21,77.48, 2.36,1.17,6.03), (4.25,78.9, 2.84,1.12,6.45),
            (2.25,79.21, 1.26,.86,6.57), (3.71,80.45, 2.58,1.37,6.96),
            (4.96,82., 2.96,1.14,7.29), (3.18,82.38, 1.93,1.09,7.51),
            (-2.75,72.35,1.51,.72,4.2), (-3.3,73.74,2.18,1.03,4.67)]
        for off, s, rx, rs, level in shapes:
            off+=np.sign(off)*.47
            level-=.25
            count = 128
            a = np.arange(count)[None,:]*2.*PI/count
            px, ps = np.cos(a),np.sin(a)
            w = noise(px*3,ps*3,s)
            teeth = noise(px*13,ps*12,s)
            scallop = 1. + w*.104 + .044*noise(px*7,ps*7,s)+.018*teeth
            # A continuous submerged floor keeps the fan centre from showing
            # through the water and gives the sunlight a smooth receiver.
            radii = np.linspace(0,.9,17)
            floor = [[r,-.238+.133*(r/.9)**3.35] for r in radii]
            shape = np.array(floor+[[.93,-.047],[.96,.019],
                              [.99,.041],[1.015,.032],[1.036,.002],[1.057,-.049],[1.064,-.11],
                              [1.092,-.19],[1.113,-.23],[1.147,-.24],[1.161,-.27],[1.171,-.31],
                              [1.206,-.42],[1.251,-.47],[1.271,-.56],[1.304,-.68],
                              [1.357,-.81],[1.43,-1.03],[1.52,-1.36],[1.56,-1.95],[1.6,-2.71]])
            r, h = shape.T[:,:,None]
            relief = noise(px*11,ps*11,h*5+s) + .54*noise(px*26,ps*26,h*8+s)
            outer = smooth(1.,1.38,r)
            distance = r*(1.+(scallop-1.)*smooth(.08,.87,r))
            distance += relief*(.004+.027*outer)*smooth(.27,.7,r)+.012*outer*teeth
            # Follow a hanging lobe with a thicker supporting skirt. A fold
            # on the outward face must never double back underneath the lip.
            distance = np.maximum.accumulate(distance,axis=0)
            q = s + ps*rs*distance
            x = route(q)+off + px*rx*distance
            y = level + h + (.014*w+.008*teeth+.021*np.sin(a*8+s)+.009*relief)*(.6+1.59*outer)*smooth(.21,.93,r)
            v = np.stack([x,q,y],-1)
            v[0,:,:] = [route(s)+off,s,level-.238]
            triangles=grid(len(r),count,True,True)
            triangles=triangles[(triangles<count).sum(axis=1)<2]
            triangles[triangles<count]=0
            self.add('rim', v, triangles)
            lip=len(floor)+2
            ring = np.stack([x[lip],q[lip],np.full(count,level)],-1)
            self.seeds['pools'].append(np.round(ring,3).tolist())
        # Loose fragments become finer near the crest.
        for _ in range(310):
            s = rng.uniform(55.,124.)
            x = route(s)+rng.choice([-1.,1.])*(rng.random()**.55)*4.67
            h = elevations(x,s)
            r = rng.uniform(.086,.48)*(.4+.6*smooth(.5,2.34,abs(x-route(s))))
            self.rock('stone-'+rng.choice(list('abcd')),(x,s,h-.03),
                      (r,r*rng.uniform(.62,1.4),r*rng.uniform(.53,.91)),rng.uniform(0,2*PI),64)

    def drapery(self):
        # A folded flowstone curtain, tracing a joint on a sloping ceiling.
        # Flutes, mineral banding and the scalloped lower rim share a phase.
        n, rows = 236, 29
        for x,s,w,spin,drop in [(4.35,235.64,7.14,.089,4.14), (1.57,230.4,6.9,1.1,5.2),
                                (10.4,226.4,5.7,1.46,8.8), (-2.,221.5,7.2,1.15,11.9),
                                (-12.4,210.1,7.4,1.16,12.9), (12.1,76.8,10.4,1.17,11.6),
                                (-10.2,27.8,9.4,.96,14.), (5.2,45.3,6.7,.94,12.)]:
            a = np.linspace(-.5,.5,n)[None,:]
            t = np.linspace(0.,1.,rows)[:,None]
            b = a*w
            phi = b*12.6+.5*np.sin(b*5.2)+.35*np.sin(b*3.+1.4*t)+.78*t
            arc = np.sin(b*1.7)*.2 + .137*np.sin(b*2.41+2.3*t)
            fold = .294*np.cos(phi)*(.56+.49*t)+.055*np.sin(b*34.6)
            dx = b + .34*(1.-t)+.095*np.sin(phi)
            dz = fold+arc-.47*t**1.34
            u = x+dx*np.cos(spin)-dz*np.sin(spin)
            q = s+dx*np.sin(spin)+dz*np.cos(spin)
            top = elevations(u[:1],q[:1],True)
            height = drop*(.88 +.09*np.cos(b*2.23) +.09*np.sin(b*3.64+1.4)+ .074*np.sin(phi))
            bottom = top-height * (1.-.34*smooth(.31,.5,abs(a)))
            if s>232:
                bottom = -13.24-.52*np.sin(2.01*b+.14)-.24*np.sin(5.9*b)-.28*np.sin(phi)
                bottom -= .7*smooth(.4,2.01,np.abs(b))
                bottom += .038*np.sin(61.*b+np.sin(phi)*2.16)
            y = (top+1.5)*(1-t)+bottom*t
            # Stop at dry rock or water. Keep the viewing passage unobstructed.
            if np.any(abs(u-route(q))<1.65) and s<213:
                y = np.maximum(y,np.maximum(bed(q),np.where(q<96,0.,-16.))+4.31)
            v = np.stack([u,q,y],-1)
            f = grid(rows,n,reverse=True)
            # Thin lobes with a rounded front and their own stone back.
            back = v + np.array([-.088*np.sin(spin),.088*np.cos(spin),.013])
            edges = np.concatenate([f[:,[i,(i+1)%3]] for i in range(3)])
            _, idx, m = np.unique(np.sort(edges,1),axis=0,return_index=True,return_counts=True)
            l,r = edges[idx[m==1]].T
            boundary = np.stack([r,l,l+n*rows,r,l+n*rows,r+n*rows],-1).reshape(-1,3)
            self.add('veil',np.concatenate([v,back]),np.concatenate([f,f[:,::-1]+n*rows,boundary]))
        self.rng = np.random.default_rng(24966)
        for x,s,r,h in [(2.1,232.7,.75,3.9),(7.9,233.4,.85,5.75),(3.54,235.1,.94,.74),
                        (6.74,235.3,.67,1.22),(8.8,229.2,.93,3.8),(-3.2,221.6,1.4,7.17)]:
            for i in range(18):
                u=x+np.cos(i*2.4)*r*self.rng.random()
                q=s+np.sin(i*2.4)*r*self.rng.random()
                z=min(-15.9,elevations(u,q)-.3)
                length=-15.8-z+h*self.rng.uniform(.23,1.)
                self.dripstone(u,q,z,length,r*self.rng.uniform(.16,.66),2 if i%5==0 else 1)
        # Slender hollow straws below the folds. A few reach low enough to
        # carry a visible droplet off the curtain into the final pool.
        for j in range(56):
            x=self.rng.uniform(1.7,7.46)
            s=234.87+.22*np.cos(3.*x)+self.rng.uniform(-.19,.19)
            h=elevations(x,s,True)+.74
            end=-12.78-.6*np.cos(x*1.9)-2.12*self.rng.random()**2
            if end >= h-.8:
                continue
            tip=self.dripstone(x,s,h,end-h,self.rng.uniform(.012,.116),1)
            self.seeds['drips'].append(tip.tolist())

    def islands(self):
        # Closed, fluted limestone divides. Their ends round off inside the
        # forks and both rims extend well into the floor and vault.
        rng = np.random.default_rng(570)
        for i,(a,b,d,r) in enumerate(FORKS):
            angle = np.arange(184)[None,:]*2*PI/184
            depth = np.linspace(0,1,54)[:,None]
            q = (a+b)*.5 + ((b-a)*.5-r*.62)*np.sin(angle)
            s = q + .48*noise(np.cos(angle)*3,q*.23,depth*5)
            y = bed(s)-4 + (roof(s)-bed(s)+8)*depth
            edge = np.cos(angle)
            x = route(s)+branch(s)*.5
            x += edge*(abs(branch(s))*.24 + .7*np.cos(2*PI*depth))
            x += .86*noise(s*.41,y*.13,edge)+.32*noise(s*2,y*.63,edge)+.12*noise(s*5,y*4)
            self.add('rock',np.stack([x,s,y],-1),grid(*s.shape,wrap=True))
            # Deposit limestone along the new rock faces and hang clusters
            # from the vault. The third cave is a dense forest of white spires.
            for _ in range(88 if i==2 else 42):
                q = rng.uniform(a+r*.76,b-r*.76)
                off = rng.choice([-1,1])*rng.uniform(2.65,4.75)
                x = route(q)+branch(q)+off
                h,top = carve(x,q),carve(x,q,True)
                if top-h<2.1:
                    continue
                down = rng.random() < (.71 if i==3 else .43)
                length = rng.uniform(.17,.92 if i==2 else .55)*(top-h)
                radius = min(.82, length*rng.uniform(.075,.18))
                self.dripstone(x,q,top+.67 if down else h-.64,
                               (length+.67)*(-1 if down else 1),radius,1)
                if i==2:
                    for j in range(4):
                        self.dripstone(x+.31*np.cos(j*2),q+.4*np.sin(j*2),h-.58,
                                       length*rng.uniform(.24,.68)+.58,radius*.38,1)

    def clear_forks(self, first):
        # Remove whole detached blocks which would seal a throat. Test the
        # vertices against a dense, precomputed swept band, including bends.
        samples = np.arange(-10.,241.,.02)
        dx = branch(samples)
        path = route(samples)+dx
        base = bed(samples)
        eye = np.maximum(base+1.65,np.where(samples<96.,.8,-15.2))
        end = ((samples>=-2.6)&(samples<6)) | ((samples>224)&(samples<=232.5))
        kept = self.parts[:first]
        for kind,v,f in self.parts[first:]:
            x,s,y = v.T
            j = np.clip(np.rint((s+10)*50).astype(int),0,len(samples)-1)
            lane = (np.abs(dx[j])>.2)&(np.abs(x-path[j])<2.1)
            bend = end[j]&(x>path[j]-.54)&(x<path[j]+4.6)
            if np.any((lane|bend)&(y>base[j]+.26)&(y<eye[j]+1.85)):
                continue
            kept.append((kind,v,f))
        self.parts = kept

    def assemble(self):
        self.shell()
        first = len(self.parts)
        self.breakdown()
        self.formations()
        self.flows()
        self.terraces()
        self.drapery()
        self.clear_forks(first)
        self.islands()
        positions, faces, kinds = [], [], []
        offset = 0
        for kind, v, f in self.parts:
            positions.append(v)
            faces.append(f+offset)
            kinds.append(np.full(len(f), kind, dtype='U4'))
            offset += len(v)
        return np.concatenate(positions), np.concatenate(faces), np.concatenate(kinds)

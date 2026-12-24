"""Terrain of the lane, its paving, paint and iron covers."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *

COEFF = (.48, -.107, 1.238, -.031, .487, .643)
YELLOW = paint('d8a93c', 'paint')
WHITE = paint('b9bbb8', 'paint')
IRON = paint('45423f', 'plain')
PATCH = paint('4b4c4e', 'asphalt')
CEMENT = paint('a3a29b', 'concrete')


def ground(x, y):
    """Height of the lane, fitted to matched photographs. The road north levels off after the corner."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    cx = np.clip(x, -27, 4)
    t = np.clip((x+7.6)/3.2, 0, 1)
    top = 5.9-1.55*t*t*(3-2*t)
    cy = np.maximum(np.where(y < top, y, top+(y-top)*.03), -5.2)
    a, b = (cx+9)/10, (cy-4)/10
    k = COEFF
    z = k[0]+k[1]*a+k[2]*b+k[3]*a*a+k[4]*a*b+k[5]*b*b
    # The road dips a little in front of the granite step at the gate.
    dip = np.exp(-((x+13.0)/2.1)**4)*np.clip((y-4.3)/.7, 0, 1)*np.clip((6.2-y)/.3, 0, 1)
    # An apron of tarmac climbs to the steps of the hanok at the bend.
    s, t = -.168*(x+26.377)+.986*(y-4.204), .986*(x+26.377)+.168*(y-4.204)
    ease = lambda v: np.clip(v, 0, 1)**2*(3-2*np.clip(v, 0, 1))
    return z+.012*np.maximum(-5.2-y, 0)-.085*dip+.27*ease((2.3-t)/1.5)*ease((s+.55)/.7)


def offset_line(path, d):
    """Shift a polyline sideways; positive d moves to the left of travel."""
    p = np.asarray(path, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return p+np.stack([-t[:, 1], t[:, 0]], 1)*np.reshape(d, (-1, 1) if np.ndim(d) else ())


def ribbon(path, width, mat, col, lift=.005, seed=0):
    """A poured or laid strip that follows the ground."""
    p = np.asarray(path, float)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = np.linspace(0, run[-1], max(2, int(run[-1]/.10)+1))
    q = np.stack([np.interp(s, run, p[:, i]) for i in (0, 1)], 1)
    ds = np.linspace(-width/2, width/2, 4)
    a = np.stack([offset_line(q, d) for d in ds], 1)[:, ::-1]
    z = (lift if callable(lift) else lambda x, y: ground(x, y)+lift)(a[..., 0], a[..., 1])
    uv = np.stack(np.broadcast_arrays(s[:, None], ds[None]), -1)
    sheet(np.concatenate([a, z[..., None]], -1), mat, col, uv=uv, flip=True)


def patch(points, mat, col, lift=.004, step=.2, uv_angle=0., tone=.08, seed=1, aux=0.):
    def shade(p):
        q = np.c_[p[:, :2], np.zeros(len(p))]
        return np.asarray(col)*(1+tone*fbm(q, 1.3, 4, seed))[:, None]
    polygon(points, mat, shade, step=step, height=lambda x, y: ground(x, y)+lift, uv_angle=uv_angle, aux=aux)


def blob(x, y, rx, ry, seed, n=26, angle=0., rough=.35):
    t = np.linspace(0, 2*np.pi, n, endpoint=False)
    r = 1+rough*fbm(np.stack([np.cos(t), np.sin(t), np.full(n, seed*1.)], 1), 1.6, 3, seed)
    p = np.stack([rx*r*np.cos(t), ry*r*np.sin(t)], 1)
    c, s = np.cos(angle), np.sin(angle)
    return p@np.array([[c, s], [-s, c]])+[x, y]


def asphalt():
    near = [(-28.5, .5), (-19, 1.2), (-14.2, .2), (-13.2, -1.2), (-13.6, -6), (-13.6, -15), (-3, -15), (-3, -3), (3, -1.2), (14, -1.2), (14, 4.6), (-3.4, 6), (-3.4, 10.), (-8.4, 10.), (-8.4, 6.6), (-20, 7.6), (-28.5, 8.6)]

    def shade(p):
        q = np.c_[p[:, :2], np.zeros(len(p))]
        v = 1+.10*fbm(q, .55, 4, 5)+.05*fbm(q, 4., 2, 9)
        # Tyre tracks polish two pale bands along the west lane; the kerbs collect dirt.
        lane = np.exp(-((p[:, 1]-(3.2+.10*(-p[:, 0]-10)))/.35)**2)+np.exp(-((p[:, 1]-(4.9+.03*(-p[:, 0]-10)))/.35)**2)
        v += .07*lane*(p[:, 0] < -10)
        return np.array([1.42, 1.44, 1.46])[None]*v[:, None]
    polygon(near, 'asphalt', shade, step=.17, height=ground)
    far = [(-13.6, -15), (-24, -18.5), (-24, -26.6), (5, -27.4), (5, -18.5), (-3, -15)]
    polygon(far, 'asphalt', shade, step=.6, height=ground)
    polygon([(-8.4, 10.), (-3.4, 10.), (-1.9, 23), (0, 40), (-7, 40), (-5.8, 22)], 'asphalt', shade, step=.6, height=ground)
    # Everything else under the houses.
    polygon([(-40, -40), (30, -40), (30, 36), (-40, 36)], 'concrete', (.5, .5, .5), step=1.5, height=lambda x, y: ground(x, y)-.07)
    for loop in ([(-90, -90), (90, -90), (90, -40), (-90, -40)], [(-90, 36), (90, 36), (90, 90), (-90, 90)], [(-90, -40), (-40, -40), (-40, 36), (-90, 36)], [(30, -40), (90, -40), (90, 36), (30, 36)]):
        polygon(loop, 'concrete', (.5, .5, .5), step=9, height=lambda x, y: ground(x, y)-.07)


def lying(x, y, angle=0.):
    """A frame that lies on the road, following its slope."""
    e = .3
    gx, gy = (ground(x+e, y)-ground(x-e, y))/(2*e), (ground(x, y+e)-ground(x, y-e))/(2*e)
    n = np.array([-gx, -gy, 1])
    n /= np.linalg.norm(n)
    u = np.array([np.cos(angle), np.sin(angle), 0])
    u -= n*(u@n)
    u /= np.linalg.norm(u)
    return dict(x=x, y=y, z=float(ground(x, y)), axes=np.stack([u, np.cross(n, u), n]))


@contextmanager
def draped(x, y, angle=0.):
    """Like `lying`, but everything inside follows the road surface exactly."""
    f = lying(x, y, angle)
    n = f['axes'][2]
    parts = state['chunk'].parts
    k = len(parts)
    with at(**f):
        yield
    for i in range(k, len(parts)):
        p = parts[i][0]
        plane = f['z']-(n[0]*(p[:, 0]-x)+n[1]*(p[:, 1]-y))/n[2]
        p[:, 2] += (ground(p[:, 0], p[:, 1])-plane).astype(p.dtype)


def cover(x, y, r, angle=0., seed=0):
    """Round cast-iron cover with raised rings, studs and drainage holes."""
    c = IRON
    with draped(x, y, angle):
        prof = [(r*1.10, .001), (r*1.085, .008), (r*1.015, .008), (r*1.01, .001), (r*.997, .001), (r*.99, .009), (r*.93, .010), (r*.925, .004), (r*.76, .004), (r*.755, .009), (r*.73, .009), (r*.725, .004),
                (r*.48, .004), (r*.475, .009), (r*.45, .009), (r*.445, .004), (r*.20, .004), (r*.195, .010), (0.001, .011)]
        lathe(prof, 'plain', c, 48, aux=-.1)
        # Low curved dashes run around the rings; water drains through rows of small holes.
        for q, k, w in ((.88, 30, .045), (.66, 22, .040), (.55, 18, .040), (.36, 12, .036), (.28, 9, .036)):
            t = np.linspace(0, 2*np.pi, k, endpoint=False)+q*3
            ax = np.stack([np.stack([-np.sin(t), np.cos(t), 0*t], 1), np.stack([-np.cos(t), -np.sin(t), 0*t], 1), np.tile([0, 0, 1.], (k, 1))], 1)
            boxes(np.stack([r*q*np.cos(t), r*q*np.sin(t), np.full(k, .006)], 1), (w*r, .0042, .0035), 'plain', c*1.15, axes=ax, bevel=.0025, skip='-z', aux=-.2)
        for q, k in ((.80, 20), (.60, 14), (.42, 10)):
            t = np.linspace(.1, 2*np.pi+.1, k, endpoint=False)
            hole = np.stack([r*q*np.cos(t), r*q*np.sin(t), np.full(k, .0046)], 1)
            rods(hole-[0, 0, .001], hole, .013, .013, 'plain', (.03, .03, .03), 8, 'b')


def grate(x, y, w, d, angle, bars=13):
    """Sheet-iron drain cover in a cement frame."""
    with draped(x, y, angle):
        for a, b, u, v in ((-w/2-.06, w/2+.06, -d/2-.06, -d/2), (-w/2-.06, w/2+.06, d/2, d/2+.06), (-w/2-.06, -w/2, -d/2, d/2), (w/2, w/2+.06, -d/2, d/2)):
            box(a, b, u, v, -.05, .012, 'concrete', CEMENT*.42, bevel=.006, step=.15, skip='-z')
        quad((-w/2, -d/2, -.03), (w/2, -d/2, -.03), (w/2, d/2, -.03), (-w/2, d/2, -.03), 'plain', (.012, .012, .012), step=.2)
        xs = np.linspace(-w/2+.01, w/2-.01, bars)
        boxes([(q, 0, -.004) for q in xs], (.0055, d/2, .012), 'plain', IRON*.8, bevel=.002, skip='-z', aux=-.1)
        ys = np.linspace(-d/2+.01, d/2-.01, 4)
        boxes([(0, q, -.002) for q in ys], (w/2, .010, .012), 'plain', IRON*.85, bevel=.002, skip='-z', aux=-.1)


def slab_cover(corners):
    """Long rectangular cable cover with a woven tread pattern."""
    p = np.array(corners, float)
    a, b, d = p[0], p[1], p[3]
    w, h = np.linalg.norm(b-a), np.linalg.norm(d-a)
    c = p.mean(0)
    with draped(c[0], c[1], float(np.arctan2(*(b-a)[::-1]))):
        box(-w/2-.03, w/2+.03, -h/2-.03, h/2+.03, -.04, .006, 'plain', IRON*.75, bevel=.006, step=.2, skip='-z')
        box(-w/2, w/2, -h/2, h/2, -.04, .012, 'plain', IRON, bevel=.004, step=.2, skip='-z', aux=-.1)
        k, m = int(w/.034), int(h/.022)
        X, Y = np.meshgrid(np.linspace(-w/2+.04, w/2-.04, k), np.linspace(-h/2+.035, h/2-.035, m), indexing='ij')
        X = X+np.where(np.arange(m) % 2, .008, -.008)
        far = np.minimum(np.hypot(X-w*.24, Y), np.hypot(X+w*.24, Y)) > .12
        boxes(np.stack([X[far], Y[far], np.full(far.sum(), .013)], 1), (.0115, .0045, .0026), 'plain', IRON*1.2, bevel=.002, skip='-z', aux=-.25)
        for x in (-w*.24, w*.24):
            lathe([(.11, .012), (.107, .0175), (.095, .0175), (.092, .014), (.05, .014), (.046, .018), (.001, .018)], 'plain', IRON*1.05, 28, (x, 0, 0), aux=-.1)


def furniture():
    cover(-6.24, 4.25, .324, .4)
    cover(-24.75, 4.7, .33, 1.)
    cover(-16.72, 5.86, .19)
    cover(-10.62, 5.52, .10)
    cover(-12.9, -5.4, .22)
    grate(-14.62, 5.42, .46, .26, .12)
    grate(-7.62, -.32, .42, .62, .10, 9)
    slab_cover([(-7.0, 6.06), (-6.95, 5.39), (-6.54, 5.33), (-6.58, 6.09)])
    # A valve cap in front of the photographer.
    lathe([(.062, .002), (.058, .010), (.04, .010), (.036, .004), (.001, .005)], 'plain', IRON, 20, (-9.6, .55, float(ground(-9.6, .55))))
    # Dry leaves and grit along the retaining wall.
    r = np.random.default_rng(12)
    path = np.array([(-12.95, .35), (-13.98, 2.42), (-17.3, 2.74)])
    pts = []
    for _ in range(260):
        k = r.integers(0, 2)
        t = r.uniform()
        a, b = path[k], path[k+1]
        d = b-a
        nrm = np.array([d[1], -d[0]])/np.linalg.norm(d)
        pts.append(a+d*t+nrm*(-1 if k == 0 else -1)*abs(r.normal(.0, .10)))
    leaves(np.array(pts), r)
    pts = np.stack([r.uniform(-26.3, -24.7, 120), r.uniform(1.6, 3.1, 120)], 1)
    leaves(pts, r)


def leaves(p, r):
    k = len(p)
    a = r.uniform(0, 6.28, k)
    s = r.uniform(.012, .034, k)
    q = np.array([(-1, 0, .1), (0, -.45, 0), (1, 0, .35), (0, .45, 0)])
    c, n = np.cos(a), np.sin(a)
    v = np.stack([q[None, :, 0]*c[:, None]-q[None, :, 1]*n[:, None], q[None, :, 0]*n[:, None]+q[None, :, 1]*c[:, None], np.broadcast_to(q[None, :, 2], (k, 4))], -1)*s[:, None, None]
    v[..., :2] += p[:, None]
    v[..., 2] += ground(p[:, 0], p[:, 1])[:, None]+.012
    col = np.repeat(vary(paint('6e4a2c'), .3, k), 4, 0)
    emit(v, np.broadcast_to([0, 0, 1.], v.shape), np.zeros(2), 'plain', col, (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(k)[:, None, None]*4).reshape(-1, 3), .4, both=True)


def build():
    with chunk('street'):
        asphalt()
    with chunk('street-marks'):
        furniture()

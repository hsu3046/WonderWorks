"""Korean tiled roofs: pan and cover tiles, lime plugs, rafters, corner beams and stacked ridges."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *

CLAY = paint('5d6166', 'clay')
LIME = paint('d9d6cd', 'plaster')
SOOT = paint('241c18', 'wood')
CHALK = paint('cfccc2', 'plaster')


class Roof:
    """A roof over the local rectangle 0…w × 0…d whose front eave is y=0.

    `hips` lists the ends that slope ('l', 'r'); the others are gables. Heights are those of
    the tile bed; the eave line rises and swings out toward each corner
    (`lift` and `reach` may differ between the left and right ends). `skew` slides the plan
    sideways as it climbs, for roofs whose tile rows are not square to the eave. `apex` moves the
    ridge away from the middle of the depth.
    """

    def __init__(self, w, d, z, slope=(.42, .10), lift=.32, reach=.85, flare=.10, hips='lr', tilt=0., pitch=.29,
                 course=.115, tint=CLAY, end='lime', radius=.071, skew=0., apex=None, dish=.072):
        self.w, self.d, self.z, self.slope = w, d, z, slope
        self.lift, self.reach = np.broadcast_to(lift, 2), np.broadcast_to(reach, 2)
        self.flare, self.hips, self.skew, self.dish = np.broadcast_to(flare, 2), hips, skew, dish
        self.apex = d/2 if apex is None else apex
        self.tilt, self.pitch, self.course, self.tint, self.end, self.r = tilt, pitch, course, np.asarray(tint, float), end, radius
        self.sides = {'front': ((0, 0), (1, 0), (0, 1), w), 'back': ((w, d), (-1, 0), (0, -1), w)}
        if 'l' in hips:
            self.sides['left'] = ((0, d), (0, -1), (1, 0), d)
        if 'r' in hips:
            self.sides['right'] = ((w, 0), (0, 1), (-1, 0), d)

    def surface(self, q):
        """Plan points [...,2] → tile bed positions [...,3]."""
        q = np.asarray(q, float)
        x, y = q[..., 0], q[..., 1]
        w, d = self.w, self.d
        dist = np.minimum(y, (d-y)*self.apex/(d-self.apex))
        if 'l' in self.hips:
            dist = np.minimum(dist, x)
        if 'r' in self.hips:
            dist = np.minimum(dist, w-x)
        z = self.z+self.tilt*x+dist*(self.slope[0]+self.slope[1]*np.maximum(dist, 0))
        out = np.stack([x, y, z], -1)
        for e, (cx, side) in enumerate(((0, 'l'), (w, 'r'))):
            for cy in (0, d):
                r = np.maximum(np.abs(x-cx), 0)+np.maximum(np.abs(y-cy), 0)
                k = np.exp(-(r/self.reach[e])**1.55)
                if side not in self.hips:
                    k = k*.6
                out[..., 2] += self.lift[e]*k
                out[..., 0] += (1 if cx else -1)*self.flare[e]*k
                out[..., 1] += (1 if cy else -1)*self.flare[e]*k
        out[..., 0] -= self.skew*y
        return out

    def limit(self, side, s):
        """How far up the slope a tile column at s runs."""
        w, d = self.w, self.d
        if side in ('front', 'back'):
            m = np.full(np.shape(s), self.apex if side == 'front' else d-self.apex)
            a, b = ('l', 'r') if side == 'front' else ('r', 'l')
            if a in self.hips:
                m = np.minimum(m, s)
            if b in self.hips:
                m = np.minimum(m, w-s)
            return m
        return np.minimum(np.minimum(s, d-s), w/2)

    def on(self, side, s, t, lift=0.):
        """Positions, normals and slope directions at (along s, up-slope t)."""
        o, a, i, _ = self.sides[side]
        o, a, i = np.array(o, float), np.array(a, float), np.array(i, float)
        s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float))
        f = lambda ds, dt: self.surface(o+a*(s+ds)[..., None]+i*(t+dt)[..., None])
        p, e = f(0, 0), .02
        ds, dt = f(e, 0)-f(-e, 0), f(0, e)-f(0, 0)
        ds /= np.linalg.norm(ds, axis=-1, keepdims=True)
        dt /= np.linalg.norm(dt, axis=-1, keepdims=True)
        n = np.cross(ds, dt)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        return p+n*np.asarray(lift)[..., None], n, ds, dt

    # ------------------------------------------------------------ tiles

    def tiles(self, side, start=0., stop=None, crop=None):
        length = self.sides[side][3]
        stop = length if stop is None else stop
        n = max(1, int(round((stop-start)/self.pitch)))
        w = (stop-start)/n
        self._pans(side, start+(np.arange(n)+.5)*w, w, crop)
        self._covers(side, start+np.arange(n+1)*w, crop)
        # A dark deck just below the tiles closes every gap seen from under the eaves.
        x = np.linspace(start, stop, max(3, int((stop-start)/.5)+1))
        t = np.linspace(.03, 1, 5)
        top = self.limit(side, x) if not crop else np.minimum(self.limit(side, x), crop)
        for lift, sign in ((.028-self.dish, -1), (.040-self.dish, 1)):
            q = self.on(side, x[:, None], top[:, None]*t[None], np.full((len(x), 5), lift))
            emit(q[0], q[1]*sign, np.zeros(2), 'plain', (.03, .03, .032), grid_index(len(x), 5), .8)

    def _pans(self, side, s, w, crop):
        top = self.limit(side, s)
        if crop:
            top = np.minimum(top, crop)
        e = self.course
        rows = np.maximum(1, np.ceil(top/e)).astype(int)
        i = np.repeat(np.arange(len(s)), rows)
        j = np.concatenate([np.arange(r) for r in rows])
        t0 = j*e
        t1 = np.minimum(t0+e*2.1, np.maximum(top[i], t0+e*.6))
        k = len(i)
        jog = rng.normal(0, .0035, (k, 1))
        q = np.linspace(-.5, .5, 5)
        across = s[i][:, None]+q*w*1.04
        dish = .052-self.dish+self.dish*(2*q)**2
        lower, n0, a0, u0 = self.on(side, across, t0[:, None]+jog, dish+.024+jog)
        upper, n1, a1, _ = self.on(side, across, t1[:, None], dish+.001)
        lip, _, _, _ = self.on(side, across, t0[:, None]+jog+.004, dish-(.024 if self.end == 'disc' else .026)*(j[:, None] == 0)+jog)
        tip = -(.208*2*q)/w
        nn0, nn1 = n0+a0*tip[None, :, None], n1+a1*tip[None, :, None]
        p = np.stack([lower, upper, lip, lower], 1)
        n = np.stack([nn0, nn1, -u0-.2*n0, -u0-.2*n0], 1)
        uv = np.stack([np.broadcast_to(q*w, (k, 5))]*4, 1)
        uv = np.stack([uv, np.broadcast_to(np.array([0, e*2.1, .02, 0])[None, :, None], (k, 4, 5))], -1)+rng.uniform(0, 4, (k, 1, 1, 2))
        # The cut front edge of each tile stays damp and darker than its face.
        c = np.repeat(vary(self.tint*.80, .08, k), 20, 0)*np.tile(np.repeat([1, .62], 10), k)[:, None]
        base = np.concatenate([grid_index(2, 5, True), grid_index(2, 5, True)+10])
        emit(p, n, uv.reshape(-1, 2), 'clay', c, (base[None]+np.arange(k)[:, None, None]*20).reshape(-1, 3))

    def _covers(self, side, s, crop):
        top = self.limit(side, s)
        if crop:
            top = np.minimum(top, crop)
        ok = top > .06
        s, top = s[ok], top[ok]
        e = .275
        # A short remainder joins the last tile, so no sliver hides under the ridge.
        rows = np.maximum(1, np.floor((top-.03)/e+.20)).astype(int)
        i = np.repeat(np.arange(len(s)), rows)
        j = np.concatenate([np.arange(r) for r in rows])
        t0 = j*e+rng.normal(0, .004, len(i))-.012*(j == 0)
        t1 = np.where(j == rows[i]-1, top[i], j*e+e+.02)
        k = len(i)
        th = np.linspace(0, np.pi, 8)
        shift = rng.normal(0, .003, (k, 1))
        r0, r1 = self.r*1.03, self.r*.93
        a = self.on(side, s[i][:, None]-np.cos(th)*r0+shift, t0[:, None], .030+np.sin(th)*r0)
        b = self.on(side, s[i][:, None]-np.cos(th)*r1+shift, t1[:, None], .030+np.sin(th)*r1)
        # The ridge hides the head of the last tile; keep a ring just outside it, where light still falls.
        t2 = np.maximum(t1-np.where(j == rows[i]-1, .17, .034), t0+.02)
        r2 = r0+(r1-r0)*((t2-t0)/np.maximum(t1-t0, 1e-6))[:, None]
        m = self.on(side, s[i][:, None]-np.cos(th)*r2+shift, t2[:, None], .030+np.sin(th)*r2)
        rim = self.on(side, s[i][:, None]-np.cos(th)*r0*.78+shift, t0[:, None]+.006, .030+np.sin(th)*r0*.78)
        na = -np.cos(th)[None, :, None]*a[2]+np.sin(th)[None, :, None]*a[1]
        nb = -np.cos(th)[None, :, None]*b[2]+np.sin(th)[None, :, None]*b[1]
        p = np.stack([a[0], m[0], b[0], rim[0], a[0]], 1)
        n = np.stack([na, (na+nb)/2, nb, -a[3], -a[3]], 1)
        uv = np.stack(np.broadcast_arrays((th*self.r)[None, None, :], np.array([0, e-.034, e, 0, .02])[None, :, None], np.zeros((k, 1, 1)))[:2], -1)+rng.uniform(0, 4, (k, 1, 1, 2))
        c = np.repeat(vary(self.tint, .065, k), 40, 0)
        base = np.concatenate([grid_index(3, 8, True), grid_index(2, 8, True)+24])
        emit(p, n, uv.reshape(-1, 2), 'clay', c, (base[None]+np.arange(k)[:, None, None]*40).reshape(-1, 3))
        first = s
        (self._discs if self.end == 'disc' else self._plugs)(side, first)

    def _plugs(self, side, s):
        """Lime packed under the lowest cover tile; no two lumps are alike."""
        k, th = len(s), np.linspace(-.5*np.pi, 1.5*np.pi, 15)
        lump = rng.uniform(.8, 1.25, (k, 1, 1))
        rings = np.array([.99, .90, .5, .0])
        out = np.array([-.008, .008, .015, .017])
        wob = 1+rng.normal(0, .028, (k, 1, 15))
        wob[..., -1] = wob[..., 0]
        rr = self.r*rings[None, :, None]*wob
        # A mound: round on top, slumped where it sits on the pan tiles.
        rise = np.sin(th)*np.where(np.sin(th) < 0, .58, 1)*rr
        p, n, along, up = self.on(side, s[:, None, None]-np.cos(th)*rr, -.012-out[None, :, None]*lump, .024+rise-.004*rings[None, :, None])
        nn = -up+(-np.cos(th)[None, None, :, None]*along+np.sin(th)[None, None, :, None]*n)*np.array([1.1, .7, .3, 0])[None, :, None, None]
        uv = np.stack(np.broadcast_arrays(np.cos(th)*rr, np.sin(th)*rr), -1)+rng.uniform(0, 4, (k, 1, 1, 2))
        c = np.repeat(vary(LIME, .07, k), 60, 0)
        base = grid_index(4, 15)
        emit(p, nn, uv.reshape(-1, 2), 'plaster', c, (base[None]+np.arange(k)[:, None, None]*60).reshape(-1, 3))

    def _discs(self, side, s):
        """Round end tiles with a raised rim."""
        k, th = len(s), np.linspace(0, 2*np.pi, 17)
        rings = np.array([1.22, 1.22, 1.03, .96, .50, .0])*self.r
        out = np.array([-.010, .018, .018, .002, .004, .010])
        p, n, along, up = self.on(side, s[:, None, None]-np.cos(th)*rings[None, :, None], -.012-out[None, :, None], .030+np.sin(th)*rings[None, :, None])
        radial = -np.cos(th)[None, None, :, None]*along+np.sin(th)[None, None, :, None]*n
        w = np.array([1.5, .8, -.4, -.5, .3, 0])[None, :, None, None]
        c = np.repeat(vary(self.tint*.62, .1, k), 6*17, 0)
        base = grid_index(6, 17)
        emit(p, -up+radial*w, np.zeros(2), 'clay', c, (base[None]+np.arange(k)[:, None, None]*102).reshape(-1, 3))

    # ------------------------------------------------------------ timber

    def eave(self, side, start=0., stop=None, depth=1.2, tint=SOOT, drop=.055, boards=True, mat='wood', batten=True):
        """Boards under the tiles and the shaped batten that carries the first course."""
        length = self.sides[side][3]
        stop = length if stop is None else stop
        s = np.linspace(start, stop, max(3, int((stop-start)/.18)))
        t = np.r_[.03, np.linspace(.10, depth, 5)]
        ss, tt = np.meshgrid(s, t, indexing='ij')
        tt = np.minimum(tt, np.maximum(self.limit(side, ss), .03))
        if boards:
            sheet(self.on(side, ss, tt, np.full(ss.shape, -drop))[0], mat, tint, flip=True)
        if not batten:
            return
        a = [self.on(side, s, .035, h)[0] for h in (.05-self.dish, -drop-.035)]
        b = self.on(side, s, .085, -drop-.035)[0]
        sheet(np.stack([a[1], a[0]], 1), mat, tint)
        sheet(np.stack([b, a[1]], 1), mat, tint)

    def rafters(self, side, start=0., stop=None, spacing=.3, out=.45, into=1.6, size=.055, drop=.15, square=None,
                fan=1.5, tint=SOOT, cap=CHALK, taper=1.):
        """Round rafters, or square flying rafters when `square`=(width, height). They fan out at hips."""
        length = self.sides[side][3]
        stop = length if stop is None else stop
        n = max(1, int(round((stop-start)/spacing)))
        s = start+(np.arange(n)+.5)*(stop-start)/n
        left = {'front': 'l', 'back': 'r', 'left': 'l', 'right': 'r'}[side] in self.hips or side in ('left', 'right')
        right = {'front': 'r', 'back': 'l', 'left': 'l', 'right': 'r'}[side] in self.hips or side in ('left', 'right')
        s1 = s.copy()
        t0, t1 = np.full(n, out), np.full(n, into)
        if left:
            k = s < fan
            s1[k] = fan-(fan-s[k])*.30
            t1[k] = np.maximum(out+.35, into)
            ok = s > out*.55
        else:
            ok = np.ones(n, bool)
        if right:
            k = length-s < fan
            s1[k] = length-fan+(fan-(length-s[k]))*.30
            ok &= length-s > out*.55
        s, s1, t0, t1 = s[ok], s1[ok], t0[ok], t1[ok]
        a = self.on(side, s, t0, np.full(len(s), -drop))[0]
        b = self.on(side, s1, t1, np.full(len(s), -drop))[0]
        c = vary(tint, .10, len(a))
        if square:
            w, h = square
            beam(a, b, w, h, 'wood', c, bevel=.003)
            f = frame_of(b-a)
            boxes(a-f[:, 0]*.0025, [.0035, w/2-.002, h/2-.002], 'plaster', vary(cap, .05, len(a)), axes=f, bevel=.001, skip='+x')
        else:
            rods(a, b, size, size*taper, 'wood', c, 12, 'a', ('plaster', vary(cap, .05, len(a))))

    def corner(self, x, y, out, into, size, drop, tint=SOOT, cap=CHALK, rise=.0):
        """The big diagonal beam under a hip."""
        sx, sy = (1 if x == 0 else -1), (1 if y == 0 else -1)
        a = self.surface(np.array([x+sx*out, y+sy*out]))-[0, 0, drop-rise]
        b = self.surface(np.array([x+sx*into, y+sy*into]))-[0, 0, drop]
        w, h = size
        beam(a, b, w, h, 'wood', tint, bevel=.006)
        f = frame_of((b-a)[None])
        boxes(a-f[0, 0]*.003, [.005, w/2-.004, h/2-.004], 'plaster', cap, axes=f, bevel=.002, skip='+x')

    def verge(self, end, board=.26, tint=SOOT, cap=CHALK, inset=.36, layers=4, lump=True, brackets=True, sides='fb'):
        """A gable edge: barge boards on small brackets, short outward tiles and a ridge down each slope."""
        x0, out = (0., -1.) if end == 'l' else (self.w, 1.)
        for half in sides:
            t = np.linspace(-.02, self.apex, 12) if half == 'f' else np.linspace(self.d+.02, self.apex, 12)
            line = lambda x, up: self.surface(np.stack([np.full(len(t), x), np.clip(t, 0, self.d)], -1))+[0, 0, up]
            a = line(x0+out*.02, -.10-board/2)
            plankway(a, .05, board, 'wood', tint)
            b = line(x0+out*.10, -.055)
            plankway(b, .24, .035, 'wood', np.asarray(tint)*.9)
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]
            at_ = lambda p, s: np.stack([np.interp(s, run, p[:, i]) for i in range(3)], 1)
            if brackets:
                s = np.arange(.22, run[-1]-.08, .34)
                q = at_(line(x0, -.115), s)
                f = frame_of((a[-1]-a[0])[None])
                ax = np.stack([np.array([out, 0, 0]), f[0, 0], np.cross([out, 0, 0], f[0, 0])])
                boxes(q+[out*.10, 0, 0], (.105, .038, .045), 'wood', np.asarray(tint)*1.05, axes=ax, bevel=.004)
            s = np.arange(.10, run[-1]-.06, .262)
            self._outward(at_(line(x0+out*.18, .0), s), at_(line(x0-out*.22, .015), s), (a[-1]-a[0])/np.linalg.norm(a[-1]-a[0]))
            u = np.linspace(.10, 1, 8) if half == 'f' else np.linspace(.10, 1, 10)
            y = self.apex*u if half == 'f' else self.d-(self.d-self.apex)*u
            q = self.surface(np.stack([np.full(len(u), x0-out*inset), y], -1))+[0, 0, .07]
            ridge(q, layers, .115, .078, self.tint, skirt=.14)
            finial(q[0]+[0, 0, .04], q[0]-q[2], .33, self.tint*.42, lean=.42, width=.24)
            if lump:
                for k in range(3):
                    rock(q[0]+(q[0]-q[1])*(.12-.35*k)+[out*.10*(k-1), 0, .0], (.17, .15, .13), 'plaster', LIME*.97, 60+k, 9)

    def _outward(self, a, b, up_slope):
        """Short cover tiles that point over the gable, each packed with lime."""
        th = np.linspace(0, np.pi, 9)
        k = len(a)
        d = (b-a)/np.linalg.norm(b-a, axis=1, keepdims=True)
        side = np.broadcast_to(up_slope, a.shape)
        up = np.cross(d, side)
        up *= np.sign(up[:, 2:])
        ring = np.cos(th)[None, :, None]*side[:, None]+np.sin(th)[None, :, None]*up[:, None]
        r = self.r
        p = np.stack([a[:, None]+ring*r, b[:, None]+ring*r], 1)
        flip = float(np.cross(d[0], side[0])@up[0]) > 0
        c = np.repeat(vary(self.tint, .065, k), 18, 0)
        base = grid_index(2, 9, not flip)
        emit(p, np.stack([ring, ring], 1), rng.uniform(0, 4, (k*18, 2))*0+np.tile(np.stack([np.tile(th*r, 2), np.repeat([0, .4], 9)], 1), (k, 1)), 'clay', c, (base[None]+np.arange(k)[:, None, None]*18).reshape(-1, 3))
        rr, oo = np.array([1.05, .94, .5, 0.])*r, np.array([-.012, .014, .024, .026])
        th = np.linspace(-.5*np.pi, 1.5*np.pi, 15)
        ring = np.cos(th)[None, :, None]*side[:, None]+np.sin(th)[None, :, None]*up[:, None]
        lump = rng.uniform(.8, 1.25, (k, 1, 1, 1))
        q = a[:, None, None]+ring[:, None]*rr[None, :, None, None]-d[:, None, None]*oo[None, :, None, None]*lump-up[:, None, None]*(.006*(1.05-rr/r))[None, :, None, None]
        n = -d[:, None, None]+ring[:, None]*np.array([1.1, .7, .3, 0])[None, :, None, None]
        emit(q, np.broadcast_to(n, q.shape), rng.uniform(0, 4, (k*60, 2)), 'plaster', np.repeat(vary(LIME, .07, k), 60, 0), (grid_index(4, 15, flip)[None]+np.arange(k)[:, None, None]*60).reshape(-1, 3))
        # Flat tiles between them.
        m = (a[:-1]+a[1:])/2
        boxes((m+(b[:-1]+b[1:])/2)/2-up[:1]*.005, np.stack([np.linalg.norm(b[:-1]-a[:-1], axis=1)/2+.03, np.full(k-1, .13), np.full(k-1, .012)], 1), 'clay', vary(self.tint*.8, .07, k-1),
              axes=np.stack([d[:-1], np.cross(up[:-1], d[:-1]), up[:-1]], 1), bevel=.004)

    # ------------------------------------------------------------ ridges

    def hip_line(self, x, y, start=.14, stop=None, up=.05):
        sx, sy = (1 if x == 0 else -1), (1 if y == 0 else -1)
        stop = min(self.d/2, self.w/2) if stop is None else stop
        t = np.linspace(start, stop, max(3, int((stop-start)*1.41/.27)+1))
        return self.surface(np.stack([x+sx*t, y+sy*t], -1))+[0, 0, up]

    def ridge_line(self, up=.03, rise=.14, inset=0.):
        a = self.d/2 if 'l' in self.hips else 0
        b = self.w-(self.d/2 if 'r' in self.hips else 0)
        x = np.linspace(a-inset, b+inset, max(3, int((b-a+2*inset)/.27)+1))
        p = self.surface(np.stack([x, np.full(len(x), self.apex)], -1))
        p[:, 2] = p[len(p)//2, 2]+up+self.tilt*(x-(a+b)/2)+rise*(2*(x-a)/max(b-a, .1)-1)**2
        return p


def ridge(points, layers=4, width=.13, cap=.075, tint=CLAY, skirt=.05, seed=0, step=.026):
    """Flat tiles stacked in courses with a round tile on top, one piece per point interval."""
    p = np.asarray(points, float)
    prof = [(width+.02, -skirt), (width+.012, .012)]
    h = .012
    for k in range(layers):
        w = width-.012*(k % 2)-.004*k
        prof += [(w-.016, h), (w, h+.003), (w, h+step-.007), (w-.016, h+step-.005)]
        h += step
    th = np.linspace(.12, np.pi-.12, 8)
    tail = [(np.cos(a)*cap, h+np.sin(a)*cap*1.05-.008) for a in th]
    half = prof
    full = [(-a, b) for a, b in half][::1]
    line = np.array([(a, b) for a, b in half]+tail+full[::-1])
    seg = np.stack([line[:-1], line[1:]], 1)
    e = seg[:, 1]-seg[:, 0]
    m = np.stack([e[:, 1], -e[:, 0]], 1)/np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]
    smooth = np.arange(len(half), len(half)+7)
    d = np.diff(p, axis=0)
    ax = frame_of(d)
    k = len(d)
    # d × up points to the right of travel; mirror so that +side is right.
    right = -ax[:, 1]
    up = ax[:, 2]
    nseg = len(seg)
    nrm = np.repeat(m[:, None], 2, 1)
    for q in smooth:
        for v in range(2):
            a = np.arctan2(seg[q, v, 1]-(h-.008), seg[q, v, 0])
            nrm[q, v] = np.cos(a), np.sin(a)
    out, nor, uvs = [], [], []
    gap = -.001
    dirn = ax[:, 0]
    jig = rng.normal(0, .002, (k, 1, 1, 1))
    for z, o in ((0, p[:-1]), (1, p[1:])):
        side = seg[None, ..., 0:1]*right[:, None, None]+seg[None, ..., 1:]*up[:, None, None]
        out.append(o[:, None, None]+side+dirn[:, None, None]*(gap if z == 0 else -gap)+jig*right[:, None, None])
        nor.append(nrm[None, ..., 0:1]*right[:, None, None]+nrm[None, ..., 1:]*up[:, None, None])
    P = np.stack(out, 2)
    N = np.stack(nor, 2)
    size = np.linalg.norm(e, axis=1)
    turn = np.r_[0, np.cumsum(size)]
    uv = np.empty((nseg, 2, 2, 2))
    uv[..., 0], uv[..., 1] = np.stack([turn[:-1], turn[1:]], 1)[:, :, None], np.array([0, .27])[None, None]
    uv = uv[None]+rng.uniform(0, 4, (k, 1, 1, 1, 2))
    # Each course of each piece gets its own shade.
    tone = vary(tint, .075, k*nseg).reshape(k, nseg, 3)
    tone[:, smooth] = vary(tint, .06, k)[:, None]
    c = np.broadcast_to(tone[:, :, None, None], (k, nseg, 2, 2, 3)).reshape(-1, 3)
    base = np.array([[0, 2, 3], [0, 3, 1]])
    idx = (base[None]+np.arange(k*nseg)[:, None, None]*4).reshape(-1, 3)
    emit(P, N, uv.reshape(-1, 2), 'clay', c, idx)
    return h+cap


def finial(p, direction, size=.30, tint=None, lean=.35, lime=True, width=.24):
    """The upright tile that closes a ridge, backed by a wedge of lime."""
    d = np.asarray(direction, float)
    d = d/np.linalg.norm(d)
    side = np.array([-d[1], d[0], 0.])
    up = np.array([0, 0, 1.])*np.cos(lean)+d*np.sin(lean)
    out = d*np.cos(lean)-np.array([0, 0, 1.])*np.sin(lean)
    tint = CLAY*.55 if tint is None else tint
    v, t = np.linspace(0, 1, 11), np.linspace(-1, 1, 11)
    V, T = np.meshgrid(v, t, indexing='ij')
    wid = width/2*np.where(V < .45, .86+.31*V, np.sqrt(np.maximum(1-((V-.45)/.56)**2, 0)))
    bow = .055*(1-T**2)*np.sqrt(np.maximum(1-(V*1.6-.8)**2, 0))
    p = np.asarray(p, float)
    f = lambda off: p+side*(wid*T)[..., None]+up*(V*size)[..., None]+out*off[..., None]
    sheet(f(bow+.018), 'clay', tint, flip=True)
    sheet(f(bow*.6-.020), 'clay', tint)
    a, b = f(bow+.018), f(bow*.6-.020)
    for i in (0, -1):
        sheet(np.stack([a[:, i], b[:, i]], 1), 'clay', tint, flip=i != 0)
    if lime:
        rock(p-d*.05+np.array([0, 0, size*.22]), (.12, width*.52, size*.36), 'plaster', LIME*.93, seed=int(abs(p[0]*911+p[1]*77)) % 9999, detail=7, angle=np.arctan2(d[1], d[0]), boxy=.5)


def straps(points, radius, tint, every=.92):
    """Bands that hold a gutter, one at each joint."""
    p = np.asarray(points, float)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = np.linspace(-np.pi, 0, 10)
    for s in np.arange(every*.5, run[-1], every):
        c, e = (np.array([np.interp(v, run, p[:, i]) for i in range(3)]) for v in (s, s+.03))
        d = (e-c)/np.linalg.norm(e-c)
        side = np.array([-d[1], d[0], 0])
        q = np.stack([o+np.cos(t)[:, None]*side*(radius+.004)+np.sin(t)[:, None]*np.array([0, 0, radius+.004]) for o in (c, e)], 0)
        sheet(q, 'plain', tint, flip=True, aux=-.2)


def crane(p, direction, size=.2, tint=None):
    """The small cast bird that rides on the end of the corner gutter."""
    d = np.asarray(direction, float)
    d = np.array([d[0], d[1], 0])/np.hypot(d[0], d[1])
    side, up = np.array([-d[1], d[0], 0]), np.array([0, 0, 1.])
    tint = paint('2c2f2b') if tint is None else tint
    at_ = lambda a, b, c=0.: np.asarray(p, float)+(d*a+up*b+side*c)*size
    neck = curve([at_(-.35, -.05), at_(.25, .0), at_(.62, .22), at_(.70, .52), at_(.82, .66), at_(.95, .64)], .015)
    tube(neck, np.interp(np.linspace(0, 1, len(neck)), [0, .3, .6, .82, 1], [.17, .19, .085, .075, .055])*size, 'plain', tint, 9, cap=True, aux=.1)
    rods([at_(.95, .64)], [at_(1.28, .66)], .035*size, .006*size, 'plain', tint*1.3, 6)
    # Raised wings and tail, each a curved blade.
    for a, h, lean, c in ((.18, .95, .25, .10), (.05, .80, -.15, -.12), (-.18, 1.02, .05, .04), (-.42, .62, -.45, 0)):
        t = np.linspace(0, 1, 8)
        w = .17*np.sin(np.pi*np.clip(t*.85+.12, 0, 1))**.8
        mid = np.stack([at_(a+lean*v**1.6, .05+h*v, c*(1+v)) for v in t])
        q = np.stack([mid-d*(w*size)[:, None], mid+d*(w*size*.6)[:, None]], 1)
        for flip in (False, True):
            sheet(q+side*(.004 if flip else -.004), 'plain', tint, flip=flip, aux=.1)


def coping(length, y, z, half=.27, tint=CLAY, pitch=.25, cap=.085, rise=.13, lime=True, start=0., layers=2, back=True, radius=.062, course=.12):
    """Tiles that shelter a garden wall running along local x. The wall centre is y."""
    r = Roof(length, half*2, z, slope=(rise/half, 0), lift=0, flare=0, hips='', pitch=pitch, tint=tint, radius=radius, course=course, dish=.074)
    with at(start, y-half):
        for side in ('front', 'back') if back else ('front',):
            r.tiles(side)
            r.eave(side, depth=half, tint=paint('6f6b62', 'plaster'), drop=.052, mat='plaster', batten=False)
        x = np.linspace(0, length, max(2, int(round(length/.27))+1))
        ridge(np.stack([x, np.full(len(x), half), np.full(len(x), z+rise+.05)], 1), layers, .10, cap, tint, skirt=.07)


def gutter(points, radius=.075, tint=paint('2a2d2c'), fall=0.):
    """Half-round eaves gutter with a rolled lip."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    d[:, 2] = 0
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.stack([-d[:, 1], d[:, 0], np.zeros(len(d))], 1)
    t = np.linspace(-np.pi, 0, 11)
    for r, flip in ((radius, False), (radius-.006, True)):
        q = p[:, None]+np.cos(t)[None, :, None]*side[:, None]*r+np.sin(t)[None, :, None]*np.array([0, 0, 1.])*r
        sheet(q, 'plain', tint, flip=not flip, aux=-.3)
    for s in (-1, 1):
        tube(p+side*radius*s, .008, 'plain', tint, 6, aux=-.3)

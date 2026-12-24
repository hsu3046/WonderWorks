"""10 A word made of crystal is struck. The crystal goes; its core stands. "Keep what holds."

The breaking happens here: the letters are built from convex blocks, cut into cells around random seeds,
and thrown with a small solver for rigid bodies. scene.py traces the pieces as real glass.
"""

import cv2
import numpy as np
from scipy.spatial import ConvexHull, HalfspaceIntersection

import draw2d as fm
import synth as s
from paths import work

W, H, FPS, FRAMES = 1920, 1080, 60, 480
CRF = 19
MARKS = [0, 74, 96, 112, 240, 330]
HIT, BURST = 76, 104      # the ball touches; the pieces let go
DEPTH, BEVEL, INSET = 0.22, 0.045, 0.085
STRIKE = np.array([-0.08, 0.64, DEPTH])
RATE = 480  # solver steps per second


def blocks():
    """Convex blocks per letter: outline points (counterclockwise) and, for each edge, whether it is on the outside."""
    def box(x0, y0, x1, y1, out):
        return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float), out
    letters, x = [], -1.47
    letters.append([box(x, 0, x + 0.27, 1, (1, 1, 1, 1))])
    x += 0.27 + 0.15
    stem, n = 0.25, 7
    d = [box(x, 0, x + stem, 1, (1, 0, 1, 1))]
    cx, r, q = x + 0.27, np.array((0.47, 0.5)), np.array((0.21, 0.25))
    a = np.linspace(-np.pi / 2, np.pi / 2, n + 1)
    outer = [(cx + r[0] * np.cos(t), 0.5 + r[1] * np.sin(t)) for t in a]
    inner = [(cx + q[0] * np.cos(t), 0.5 + q[1] * np.sin(t)) for t in a]
    for i in range(n):
        d.append((np.array([inner[i], outer[i], outer[i + 1], inner[i + 1]]), (0, 1, 0, 1)))
    d.append(box(x + stem, 0, cx, 0.25, (1, 0, 1, 0)))
    d.append(box(x + stem, 0.75, cx, 1, (1, 0, 1, 0)))
    letters.append(d)
    x = cx + r[0] + 0.15
    e = [box(x, 0, x + 0.25, 1, (1, 0, 1, 1))]
    for low, long in ((0.0, 0.60), (0.385, 0.54), (0.77, 0.60)):
        e.append(box(x + 0.25, low, x + long, low + 0.23, (1, 1, 1, 0)))
    letters.append(e)
    x += 0.60 + 0.11
    wide, slope, leg = 0.94, 0.32, 0.275
    mid = x + wide / 2
    top = (mid - leg - x) / slope  # where the inner edge meets the middle
    left = [(x, 0), (x + leg, 0), (mid, top), (mid, 1), (x + slope, 1)]
    letters.append([(np.array(left), (1, 1, 0, 1, 1)),
                    (np.array([(2 * mid - px, py) for px, py in left[::-1]]), (1, 1, 0, 1, 1))])
    lo, hi = 0.20, 0.40
    letters[-1].append((np.array([(x + leg + slope * lo, lo), (2 * mid - x - leg - slope * lo, lo), (2 * mid - x - leg - slope * hi, hi), (x + leg + slope * hi, hi)]), (1, 0, 1, 0)))
    # The mirrored leg has its edges in another order: top, middle, inner, foot, outside.
    letters[-1][1] = (letters[-1][1][0], (1, 0, 1, 1, 1))
    return letters


def walls(points, out, depth, bevel, inset=0.0):
    """Planes n.x <= d of a block."""
    planes = [((0, 0, 1), depth), ((0, 0, -1), depth)]
    for i, p in enumerate(points):
        q = points[(i + 1) % len(points)]
        n = np.array([q[1] - p[1], p[0] - q[0]]) / np.hypot(*(q - p))
        d = float(n @ p)
        floor = n[1] < -0.99 and abs(p[1]) < 1e-6
        if out[i] and inset and not floor:
            d -= inset
        planes.append(((n[0], n[1], 0), d))
        if out[i] and bevel:
            for z in (1, -1):
                planes.append(((n[0] * 0.7071, n[1] * 0.7071, z * 0.7071), (d + depth) * 0.7071 - bevel * 0.7071))
    return np.array([(*n, d) for n, d in planes])


def solid(planes):
    """Corners of a body given by planes, and only the planes that touch it. None if there is no body."""
    from scipy.optimize import linprog
    a, b = planes[:, :3], planes[:, 3]
    best = linprog([0, 0, 0, -1], A_ub=np.hstack([a, np.ones((len(a), 1))]), b_ub=b, bounds=[(None, None)] * 3 + [(0, None)], method="highs")
    if not best.success or best.x[3] < 0.006:
        return None
    v = HalfspaceIntersection(np.hstack([a, -b[:, None]]), best.x[:3]).intersections
    v = v[np.unique(np.round(v, 6), axis=0, return_index=True)[1]]
    keep = [(np.abs(v @ n - d) < 1e-6).sum() >= 3 for n, d in zip(a, b)]
    return v, planes[keep]


def mass(v):
    """Volume, middle and inertia (density 1) of a convex body."""
    hull, inside = ConvexHull(v), v.mean(0)
    volume, first, second = 0.0, np.zeros(3), np.zeros((3, 3))
    for tri in hull.simplices:
        a, b, c = v[tri] - inside
        k = abs(np.dot(a, np.cross(b, c))) / 6
        volume += k
        first += k * (a + b + c) / 4
        m = np.stack([a, b, c])
        second += k / 20 * (m.T @ m + np.outer(m.sum(0), m.sum(0)))
    middle = first / volume
    second -= volume * np.outer(middle, middle)
    return volume, middle + inside, np.eye(3) * np.trace(second) - second


def turn(q):
    w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
                     2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)


def clock(f):
    """Seconds of real time after the pieces let go, at frame f: a burst, a long look, and on again."""
    knots = [(BURST, 0.0), (BURST + 7, 0.085), (BURST + 26, 0.160), (236, 0.330), (262, 0.52), (300, 1.12), (480, 4.12)]
    x, y = np.array(knots).T
    from scipy.interpolate import PchipInterpolator
    return float(PchipInterpolator(x, y)(max(f, BURST)))


def bake(folder):
    if (folder / "motion.npy").exists() and (folder / "made.txt").exists() and (folder / "made.txt").read_text() == signature():
        return
    rng = np.random.default_rng(1010)
    shards, core = [], []
    for letter in blocks():
        low, high = np.vstack([p for p, _ in letter]).min(0), np.vstack([p for p, _ in letter]).max(0)
        area = (high[0] - low[0])
        n = int(26 + 46 * area)
        seeds = np.column_stack([rng.uniform(low[0], high[0], n), rng.uniform(0, 1, n), rng.uniform(-DEPTH, DEPTH, n)])
        near = STRIKE + rng.normal(0, 0.13, (26, 3)) * (1, 1, 0.8)
        near = near[(near[:, 0] > low[0]) & (near[:, 0] < high[0]) & (np.abs(near[:, 2]) < DEPTH)]
        seeds = np.vstack([seeds, near])
        for points, out in letter:
            block = walls(points, out, DEPTH, BEVEL)
            core.append(solid(walls(points, out, 0.095, 0.022, INSET)))
            for i, p in enumerate(seeds):
                others = np.delete(seeds, i, 0)
                gap = others - p
                far = np.linalg.norm(gap, axis=1)
                close = far < 0.95
                n2 = gap[close] / far[close, None]
                cut = np.column_stack([n2, np.einsum("ij,ij->i", n2, (others[close] + p) / 2)])
                body = solid(np.vstack([block, cut]))
                if body and mass(body[0])[0] > 4e-6:
                    shards.append(body)
    core = [c for c in core if c]
    print(f"{len(shards)} pieces of glass, {len(core)} blocks of core")
    bodies = [(v - (m := mass(v))[1], np.column_stack([p[:, :3], p[:, 3] - p[:, :3] @ m[1]]), m) for v, p in shards]
    # planes of all bodies in one list, the core after the glass
    start, table = [], []
    for v, p, m in bodies:
        start.append((len(table), len(p), 0, 0))
        table += p.tolist()
    for v, p in core:
        start.append((len(table), len(p), 1, 0))
        table += p.tolist()
    np.save(folder / "planes.npy", np.array(table, "f4"))
    np.save(folder / "start.npy", np.array(start, "f4"))
    most = max(len(v) for v, _, _ in bodies)
    corners = np.stack([np.vstack([v, np.repeat(v[-1:], most - len(v), 0)]) for v, _, _ in bodies])
    np.save(folder / "corners.npy", corners.astype("f4"))
    np.save(folder / "core.npy", np.array([(*v.min(0), *v.max(0)) for v, _ in core], "f4"))
    np.save(folder / "motion.npy", throw(bodies, corners, rng))
    (folder / "made.txt").write_text(signature())


def signature():
    from pathlib import Path
    text = Path(__file__).read_text()
    return text[: text.index("def frame(f):")]


def throw(bodies, corners, rng):
    """Middle and turn (w, x, y, z) of every piece in every frame."""
    n = len(bodies)
    middle = np.array([m[1] for _, _, m in bodies])
    volume = np.array([m[0] for _, _, m in bodies])
    inertia = np.array([m[2] for _, _, m in bodies]) + np.eye(3) * 1e-9
    back = np.linalg.inv(inertia)
    x, q = middle.copy(), np.tile((1.0, 0, 0, 0), (n, 1))
    gap = x - STRIKE - (0, 0, 0.25)
    far = np.linalg.norm(gap, axis=1)
    way = gap / far[:, None]
    small = (volume.mean() / volume) ** 0.16
    side = np.where(x[:, 2] + rng.normal(0, 0.06, n) > 0, 1.0, -1.0)
    v = way * (2.0 / (0.40 + far) * small)[:, None] * rng.uniform(0.7, 1.25, (n, 1))
    v[:, 2] = side * rng.uniform(1.0, 2.6, n) * small * (0.65 + 0.55 / (0.5 + far))
    v[:, 1] = np.abs(v[:, 1]) * 0.55 + rng.uniform(0.2, 1.7, n)
    spin = rng.normal(0, 5.0, (n, 3)) * small[:, None]
    states, times = [], []
    end = clock(FRAMES + 1)
    dt = 1 / RATE
    asleep = np.zeros(n)
    for step in range(int(end * RATE) + 2):
        states.append(np.hstack([x, q]))
        times.append(step * dt)
        v[:, 1] -= 9.81 * dt
        v *= 1 - 0.10 * dt
        r = turn(q)
        world = np.einsum("nij,nkj->nki", r, corners)          # corners about the middle
        low = world[:, :, 1] + x[:, 1:2]
        inv = np.einsum("nij,njk,nlk->nil", r, back, r)
        touching = low.min(1) < 0.0005
        order = np.argsort(low, axis=1)
        rows = np.nonzero(touching)[0]
        for k in (0, 1, 2, 3, 0):
            if not len(rows):
                break
            at = order[rows, k]
            arm = world[rows, at]
            speed = v[rows] + np.cross(spin[rows], arm)
            meets = (low[rows, at] < 0.0015) & (speed[:, 1] < 0)
            i, arm, speed = rows[meets], arm[meets], speed[meets]
            if not len(i):
                continue
            up = np.array((0, 1.0, 0))
            k1 = 1 / volume[i] + np.cross(np.einsum("nij,nj->ni", inv[i], np.cross(arm, up)), arm)[:, 1]
            j = -(1 + np.where(speed[:, 1] < -0.55, 0.34, 0.0)) * speed[:, 1] / k1
            slide = speed * (1, 0, 1)
            m = np.linalg.norm(slide, axis=1) + 1e-9
            t = slide / m[:, None]
            k2 = 1 / volume[i] + np.einsum("ni,ni->n", np.cross(np.einsum("nij,nj->ni", inv[i], np.cross(arm, t)), arm), t)
            push = up * j[:, None] - t * np.minimum(m / k2, 0.38 * j)[:, None]
            v[i] += push / volume[i][:, None]
            spin[i] += np.einsum("nij,nj->ni", inv[i], np.cross(arm, push))
        x[:, 1] += np.maximum(0.0, -low.min(1)) * 0.5
        # The core stands where it is: nothing may come to rest inside it.
        inside = (np.abs(x[:, 0]) < 1.55) & (np.abs(x[:, 2]) < 0.24) & (step * dt > 0.25)
        v[inside, 2] += side[inside] * 9 * dt
        v[touching] *= 1 - 1.6 * dt
        spin[touching] *= 1 - 3.0 * dt
        calm = touching & (np.linalg.norm(v, axis=1) < 0.06) & (np.linalg.norm(spin, axis=1) < 0.5)
        asleep = np.where(calm, asleep + dt, 0)
        still = asleep > 0.12
        v[still] = 0
        spin[still] = 0
        x += v * dt
        w = np.column_stack([np.zeros(n), spin])
        q = q + 0.5 * dt * np.column_stack([-(w[:, 1:] * q[:, 1:]).sum(1), w[:, 1:] * q[:, :1] + np.cross(w[:, 1:], q[:, 1:])])
        q /= np.linalg.norm(q, axis=1)[:, None]
    states, times = np.array(states), np.array(times)
    # Every quarter of a frame, for motion blur.
    out = np.zeros((FRAMES * 4 + 8, n, 7), "f4")
    delay, loose = np.linalg.norm(middle - STRIKE, axis=1), rng.uniform(0.35, 1.9, n)
    for i in range(len(out)):
        f = i / 4
        t = clock(f)
        k = min(len(times) - 2, int(t * RATE))
        p = min(1.0, max(0.0, t * RATE - k))
        now = states[k] * (1 - p) + states[k + 1] * p
        # Before that: the crack runs outward and opens by a hair.
        open_ = np.clip((f - HIT - 1 - delay * 13) / 5, 0, 1) if f < BURST + 1 else np.ones(n)
        now[:, :3] += way * (0.006 * loose * open_)[:, None]
        out[i] = now
    return out


def frame(f):
    y = cv2.cvtColor(cv2.imread(str(work("10") / "card" / f"{f:04d}.png")), cv2.COLOR_BGR2RGB).astype("f4") / 255
    a = 322
    if f >= a:
        run = fm.text("Barlow-SemiBold.ttf", "Keep what holds.", 84, W / 2, 236, align=0.5, tracking=-0.005)

        def draw(c):
            word = 0
            for i, piece in enumerate(run.clusters):
                word = "Keep what holds."[: piece.start].count(" ")
                p = fm.out(f, a + 10 * word, a + 10 * word + 24)
                c.save()
                c.translate(0, 26 * (1 - p))
                c.drawPath(piece.path, fm.paint("#FFFFFF", min(1.0, 1.6 * p)))
                c.restore()
        y = fm.over(y, fm.Surface(W, H).draw(draw))
    return y


def landings():
    """Frame, place and force of every touch of the floor, read from the motion itself."""
    m = np.load(work("10") / "baked" / "motion.npy")
    y = m[:, :, 1]
    fall = np.diff(y, axis=0)
    out = []
    for i in range(y.shape[1]):
        last = -99
        for k in range(BURST * 4 + 8, len(fall) - 1):
            stop = fall[k + 1, i] - fall[k, i]
            if fall[k, i] < -0.0022 and stop > 0.0020 and y[k, i] < 0.22 and k - last > 10:
                out.append((k / 4, m[k, i, 0], stop))
                last = k
    return sorted(out)


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.7, 8000, 301, 0.01), "hall": s.room(3.4, 7000, 302, 0.03)})
    r = np.random.default_rng(303)

    def shard(at, high, db, pan, long=0.25, hall=-14):
        """A splinter rings: a few partials that do not fit together."""
        t = s.time(long)
        x = sum(a * np.sin(2 * np.pi * high * k * t + r.uniform(0, 6)) * np.exp(-t * (18 + 14 * j) * 0.25 / long) for j, (k, a) in enumerate(((1, 1), (1.47, 0.6), (2.09, 0.45), (2.83, 0.25))))
        d.play(s.fade(x * 0.3, 0.0005, 0.02), at, db, pan, hall=hall, room=-16)

    # Before: a held breath, glass singing.
    for j, n in enumerate(("D4", "A4", "E5")):
        d.play(s.strings(n, 1.9, 0.7, 0.25, 0.3, 0.12, 5, 310 + j), 0, -19, -0.5 + 0.5 * j, hall=-7)
    for at, n in ((4, "A5"), (22, "E6"), (40, "D6"), (58, "A6")):
        d.play(s.bell(n, 1.4, 0.6), at, -17, r.uniform(-0.5, 0.5), hall=-6)
    d.play(s.paint(1.0, lambda p: 300 + 1500 * p ** 2, 1.0, lambda p: p ** 2.5, 320), HIT - 58, -17, (0.5, 0.0))
    # The ball touches, and for a moment only cracks run.
    d.play(s.boom(0.35, 70, 210, 0.3, 321), HIT, -9, 0, room=-10)
    for j, f in enumerate((1870, 2750, 4210)):
        shard(HIT, f, -11 - 2 * j, 0, 0.9, hall=-7)
    for k in range(46):
        at = HIT + 2 + 24 * (k / 46) ** 0.8 + r.uniform(-0.5, 0.5)
        d.play(s.tick(r.uniform(1500, 6500), r.uniform(0.006, 0.022), 330 + k), at, r.uniform(-22, -13), r.uniform(-0.9, 0.9), room=-10, hall=-14)
    # It lets go.
    d.play(s.boom(1.6, 32, 120, 0.25, 322), BURST, -4, 0, hall=-14)
    d.play(s.paint(0.5, lambda p: 5200 - 2500 * p, 1.4, lambda p: np.exp(-7 * p), 323), BURST, -8, 0, room=-10, hall=-12)
    for k in range(90):
        shard(BURST + 13 * r.random() ** 1.7, r.uniform(1700, 7200), r.uniform(-27, -17), r.uniform(-1, 1), r.uniform(0.1, 0.35))
    # Time stretches: low air, and pieces turning in the light.
    t = s.time(2.35)
    low = np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 82.4 * t + 1) + 0.3 * np.sin(2 * np.pi * 110.3 * t)
    d.play(s.fade(low * 0.25 * np.sin(np.pi * t / 2.35) ** 0.7, 0.2, 0.3), BURST + 10, -11, 0, hall=-14)
    for k in range(22):
        at = BURST + 20 + 105 * k / 22 + r.uniform(-2, 2)
        d.play(s.bell(("D6", "E6", "A6", "B6", "D7", "E7")[r.integers(6)], r.uniform(0.7, 1.5), 0.5), at, r.uniform(-28, -21), r.uniform(-1, 1), hall=-4)
    d.play(s.paint(0.75, lambda p: 400 + 3800 * p ** 3, 1.0, lambda p: p ** 3, 324), 236 - 40, -15, 0, hall=-14)
    # They come down. Every landing is one in the picture.
    touch = landings()
    top = max(j for _, _, j in touch)
    print(f"{len(touch)} landings heard")
    for at, x, force in touch:
        db = -8 + 12 * np.log10(max(0.05, force / top))
        shard(at, r.uniform(1900, 6800), db, float(np.clip(x / 2.6, -1, 1)), r.uniform(0.08, 0.3), hall=-13)
    # What holds.
    for j, n in enumerate(("D2", "D3", "A3", "F#4", "A4", "E5")):
        d.play(s.piano(n, 2.4, 0.55, 340 + j), 326 + 1.2 * j, -11.5, -0.35 + 0.14 * j, hall=-8)
    for j, n in enumerate(("D3", "A3", "F#4", "D5")):
        d.play(s.strings(n, 2.4, 0.5, 0.8, 0.35, 0.12, 5, 350 + j), 322, -17, -0.5 + 0.33 * j, hall=-8)
    d.play(s.bell("D6", 2.0, 0.6), 342, -16, 0.2, hall=-5)
    return s.master(d.mix(), -14.5, end=0.5)

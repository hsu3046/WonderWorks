"""03 One mark, ten entrances, a second each. The mark is AIB's own; its curves are never bent at rest.

Every sting ends in the same place and at the same size, and plays the same three notes on another
instrument.
"""

import functools
import math
import re

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import clamp, mix, out, phase, smooth, spring

W, H, FPS, FRAMES = 1080, 1080, 60, 600
MARKS = [60 * i for i in range(10)]
INK, WHITE, BLUE = "#0B1215", "#FFFFFF", "#007BFF"

GLYPHS = {  # curves of the company mark, moved by (x, y)
    "a": ((51.08, 523.15),
          "m 171.88,0 v -189.22 h 48.09 V 0 Z M 109.2,6.31 C 91.33,6.31 75.03,1.84 60.31,-7.09 45.59,-16.03 33.96,-28.19 25.42,-43.56 c -8.54,-15.38 "
          "-12.81,-32.39 -12.81,-51.05 0,-18.93 4.27,-36.01 12.81,-51.25 8.54,-15.24 20.17,-27.33 34.89,-36.27 14.72,-8.94 31.02,-13.41 48.89,-13.41 17.6,0 "
          "33.5,4.47 47.69,13.41 14.2,8.94 25.5,21.03 33.91,36.27 8.41,15.24 12.62,32.32 12.62,51.25 0,18.66 -4.21,35.67 -12.62,51.05 -8.41,15.38 -19.71,27.53 "
          "-33.91,36.47 -14.19,8.94 -30.09,13.41 -47.69,13.41 z m 7.48,-46.52 c 10.25,0 19.52,-2.43 27.8,-7.3 8.28,-4.86 14.85,-11.37 19.7,-19.52 4.86,-8.14 "
          "7.3,-17.34 7.3,-27.59 0,-10.25 -2.43,-19.52 -7.3,-27.8 -4.86,-8.28 -11.42,-14.79 -19.7,-19.52 -8.28,-4.73 -17.55,-7.09 -27.8,-7.09 -10.25,0 "
          "-19.52,2.43 -27.8,7.3 -8.27,4.87 -14.84,11.37 -19.7,19.52 -4.87,8.15 -7.3,17.34 -7.3,27.59 0,9.99 2.43,19.12 7.3,27.41 4.86,8.27 11.43,14.84 19.7,19.7 "
          "8.28,4.87 17.55,7.3 27.8,7.3 z m 0,0 "
          ),
    "i": ((0, 0),
          "M 323.87,523.15 V 333.93 h 48.5 V 523.15 Z "
          ),
    "b": ((394.43, 523.15),
          "m 26.41,0 v -283.84 h 48.5 V 0 Z m 110.39,6.31 c -17.34,0 -33.12,-4.47 -47.31,-13.41 -14.19,-8.94 -25.49,-21.09 -33.91,-36.47 -8.41,-15.38 "
          "-12.61,-32.39 -12.61,-51.05 0,-18.93 4.2,-36.01 12.61,-51.25 8.41,-15.24 19.72,-27.33 33.91,-36.27 14.2,-8.94 29.97,-13.41 47.31,-13.41 18.13,0 "
          "34.49,4.47 49.08,13.41 14.58,8.94 26.21,21.03 34.88,36.27 8.68,15.24 13.02,32.32 13.02,51.25 0,18.66 -4.34,35.67 -13.02,51.05 -8.67,15.38 -20.29,27.53 "
          "-34.88,36.47 C 171.29,1.84 154.93,6.31 136.8,6.31 Z m -7.09,-46.52 c 10.25,0 19.51,-2.43 27.78,-7.3 8.28,-4.86 14.85,-11.37 19.72,-19.52 4.86,-8.14 "
          "7.3,-17.34 7.3,-27.59 0,-10.25 -2.43,-19.52 -7.3,-27.8 -4.87,-8.28 -11.44,-14.79 -19.72,-19.52 -8.27,-4.73 -17.53,-7.09 -27.78,-7.09 -10.25,0 "
          "-19.52,2.43 -27.8,7.3 -8.28,4.87 -14.86,11.37 -19.72,19.52 -4.86,8.15 -7.28,17.34 -7.28,27.59 0,9.99 2.43,19.12 7.28,27.41 4.86,8.27 11.44,14.84 "
          "19.72,19.7 8.28,4.87 17.55,7.3 27.8,7.3 z m 0,0 "
          ),
}


def curves(data, dx, dy):
    """The few SVG commands these glyphs use."""
    path = sk.Path()
    x = y = 0.0
    parts = re.findall(r"[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?", data)
    i, cmd = 0, ""
    start = (0.0, 0.0)
    while i < len(parts):
        if parts[i].isalpha():
            cmd = parts[i]
            i += 1
        rel = cmd.islower()
        k = cmd.upper()
        if k == "Z":
            path.close()
            x, y = start
            continue
        n = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6}[k]
        v = [float(p) for p in parts[i:i + n]]
        i += n
        if k == "H":
            x = v[0] + (x if rel else 0)
        elif k == "V":
            y = v[0] + (y if rel else 0)
        else:
            v = [p + ((x, y)[j % 2] if rel else 0) for j, p in enumerate(v)]
            if k == "C":
                path.cubicTo(v[0] + dx, v[1] + dy, v[2] + dx, v[3] + dy, v[4] + dx, v[5] + dy)
            x, y = v[-2], v[-1]
        if k == "M":
            path.moveTo(x + dx, y + dy)
            start = (x, y)
            cmd = "l" if rel else "L"
        elif k != "C":
            path.lineTo(x + dx, y + dy)
    return path


K = 1.10  # mark to frame
OX, OY = 540 - 386 * K, 540 - 384.5 * K
BASE = OY + 523.15 * K
DOTS = [(348.1, 274.2, 30.35), (677.6, 493.6, 30.35)]


@functools.lru_cache(None)
def glyphs():
    """Letter outlines in frame pixels, overlaps removed."""
    m = sk.Matrix()
    m.setScale(K, K)
    m.postTranslate(OX, OY)
    result = {}
    for name, ((dx, dy), data) in GLYPHS.items():
        p = curves(data, dx, dy)
        p.setFillType(sk.PathFillType.kWinding)
        p = sk.Simplify(p)
        p.transform(m)
        result[name] = p
    return result


def spots():
    return [(OX + x * K, OY + y * K, r * K) for x, y, r in DOTS]


def mark(c, ink=INK, dot=BLUE, alpha=1.0):
    for p in glyphs().values():
        c.drawPath(p, fm.paint(ink, alpha))
    for x, y, r in spots():
        c.drawCircle(x, y, r, fm.paint(dot, alpha))


_surface = None


def flat(fn):
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, H)
    return _surface.draw(fn)


@functools.lru_cache(None)
def stencil(size=W):
    """Coverage of the letters and of the dots."""
    a = flat(lambda c: [c.drawPath(p, fm.paint(WHITE)) for p in glyphs().values()])[:, :, 3].copy()
    b = flat(lambda c: [c.drawCircle(x, y, r, fm.paint(WHITE)) for x, y, r in spots()])[:, :, 3].copy()
    if size != W:
        a, b = [cv2.resize(m, (size, size), interpolation=cv2.INTER_AREA) for m in (a, b)]
    return a, b


def hue(color):
    return np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], "f4")


# Ten entrances ------------------------------------------------------------------------------------------

def bounce(t):
    """Two dots fall; the letters are startled up."""
    (x0, y0, r), (x1, y1, _) = spots()

    def go(c):
        c.clear(fm.rgb("#FAFAF6"))
        for name, at in (("a", 9), ("i", 11), ("b", 14)):
            q = spring(t, at, 17, 6.5)
            if q > 0.01:
                c.save()
                c.translate(0, BASE)
                c.scale(1 + 0.16 * (1 - q) * (q > 0.2), max(0.01, q))
                c.translate(0, -BASE)
                c.drawPath(glyphs()[name], fm.paint(INK))
                c.restore()
        # First dot: down to the floor, up over its stem, home.
        if t < 10:
            y = mix(70, BASE - r, (t / 10) ** 1.8)
        else:
            q = clamp((t - 10) / 17)
            y = mix(BASE - r, y0, q) - 4 * 190 * q * (1 - q)
            if t > 27:
                y = y0 - 10 * math.exp(-(t - 27) / 5) * abs(math.sin((t - 27) * 0.42))
        push = 0.30 * math.exp(-abs(t - 10) / 1.8) if t < 27 else 0.20 * math.exp(-(t - 27) / 4) * math.cos((t - 27) * 0.6)
        c.save()
        c.translate(x0, y + r)
        c.scale(1 + push, 1 - push)
        c.drawCircle(0, -r, r, fm.paint(BLUE))
        c.restore()
        # Second dot rolls in.
        q = out(t, 12, 34, 3)
        c.drawCircle(mix(1180, x1, q) - 9 * math.sin(clamp((t - 30) / 12) * math.pi), y1, r, fm.paint(BLUE))

    return flat(go)[:, :, :3]


def slices(t):
    n = 20

    def go(c):
        c.clear(fm.rgb(BLUE))
        for j in range(n):
            q = 1 - spring(t, -3 + (j * 7 % n) * 0.62, 26, 4.2, 0.9)
            side = 1 if j % 2 else -1
            top = 220 + j * 32
            c.save()
            c.clipRect(sk.Rect.MakeXYWH(0, top, W, 32.0), False)
            c.translate(side * q * 1250, 0)
            mark(c, WHITE, INK)
            c.restore()

    return flat(go)[:, :, :3]


def flips(t):
    """A wall of turning discs, black on one side and yellow on the other."""
    n = 60
    cell = W / n
    a, _ = stencil(n)
    dot = np.zeros((n, n), bool)
    for x, y, _r in spots():  # a round spot of twelve discs
        i, j = int(round(x / cell)), int(round(y / cell))
        dot[j - 2:j + 2, i - 1:i + 1] = dot[j - 1:j + 1, i - 2:i + 2] = True
    on = (a > 0.46) | dot
    jj, ii = np.mgrid[0:n, 0:n]
    far = np.hypot(ii - 19, jj - 15) * 0.75
    noise = np.random.default_rng(3).uniform(0, 2.2, (n, n))
    first, second = -6 + far * 0.42 + noise, 9 + far * 0.50 + noise
    u, v = [(k + 0.5) / cell % 1 * 2 - 1 for k in np.mgrid[0:H, 0:W].astype("f4")[::-1]]
    ci, cj = np.minimum((np.arange(W) / cell).astype(int), n - 1), np.minimum((np.arange(H) / cell).astype(int), n - 1)
    turn = np.clip((t - first) / 7, 0, 1) + np.where(on, 0, np.clip((t - second) / 7, 0, 1))
    angle = turn * math.pi
    face = np.cos(angle)  # 1 black, -1 yellow
    grid = np.ix_(cj, ci)
    f = face[grid]
    tall = np.maximum(np.abs(f), 0.06)
    d = np.sqrt(u * u + (v / tall) ** 2)
    cover = np.clip((0.90 - d) * cell / 2 * tall + 0.5, 0, 1)[:, :, None]
    gold = np.where(dot[grid][:, :, None], hue("#38A0FF"), hue("#FFE14A"))
    side = np.where((f < 0)[:, :, None], gold * (0.80 + 0.20 * np.abs(f))[:, :, None], 0.105 + 0.03 * (1 - np.abs(f))[:, :, None])
    shine = np.exp(-(((u + 0.3) / 0.7) ** 2 + ((v / tall + 0.4) / 0.6) ** 2))[:, :, None] * 0.07
    return hue("#0C0C0E") * (1 - cover) + (side + shine) * cover


_blobs = np.random.default_rng(33).uniform(0, 1, (22, 4))


def goo(t):
    a, b = stencil()
    p = smooth(t, 9, 31)

    def go(c):
        for x, y, size, lag in _blobs:
            q = out(t, lag * 6, 16 + lag * 6, 3)
            ang = x * math.tau
            tx, ty = 220 + 640 * y, 480 + 210 * ((x * 7.3) % 1)
            c.drawCircle(mix(540 + math.cos(ang) * 900, tx, q), mix(540 + math.sin(ang) * 900, ty, q), (46 + 70 * size) * (1 - 0.9 * smooth(t, 13, 27)), fm.paint(WHITE))

    blobs = flat(go)[:, :, 3]
    sigma = mix(26, 0.4, smooth(t, 10, 33))
    field = np.maximum(blobs * (1 - smooth(t, 22, 27)), a * p)
    field = cv2.GaussianBlur(field, (0, 0), sigma)
    level = mix(0.40, 0.5, p) * (max(0.35, p) if t > 9 else 1)
    width = max(0.5, 0.16 - 0.0) if sigma < 1 else 0.7 / sigma
    m = np.clip((field - level) / width + 0.5, 0, 1)[:, :, None]
    pop = [spring(t, 27 + 3 * j, 13, 5) for j in (0, 1)]
    d = flat(lambda c: [c.drawCircle(x, y, r * max(0, q), fm.paint(WHITE)) for (x, y, r), q in zip(spots(), pop)])[:, :, 3:4]
    img = hue("#FF9EC4") * (1 - m) + hue("#3A0CA3") * m
    return img * (1 - d) + hue("#FFF04A") * d


def trim(c, path, q, p):
    """Draw the first part of every contour."""
    if q <= 0:
        return
    meter = sk.PathMeasure(path, False, 1.0)
    while True:
        part = sk.Path()
        meter.getSegment(0, meter.getLength() * q, part, True)
        c.drawPath(part, p)
        if not meter.nextContour():
            return


def plan(t):
    """Compasses and rulers first, then the mark."""
    def go(c):
        c.clear(fm.rgb("#0B3B8C"))
        thin, faint = fm.paint(WHITE, 0.62, 1.6), fm.paint(WHITE, 0.13, 1.2)
        for k in range(0, 1081, 40):
            c.drawLine(k, 0, k, H, faint)
            c.drawLine(0, k, W, k, faint)
        g = glyphs()
        boxes = {n: p.computeTightBounds() for n, p in g.items()}
        top, bottom, x_top = boxes["b"].top(), BASE, boxes["i"].top()
        for j, y in enumerate((top, x_top, bottom)):
            q = out(t, j * 1.5 - 4, 9 + j * 1.5, 3)
            c.drawLine(0, y, W * q, y, thin)
        for j, x in enumerate((boxes["i"].left(), boxes["i"].right(), boxes["b"].left(), boxes["a"].right())):
            q = out(t, j * 1.5 - 2, 11 + j * 1.5, 3)
            c.drawLine(x, H, x, H * (1 - q), thin)
        s_ = 1024 / 768
        for j, (x, y, r) in enumerate(((213, 571, 134.5), (223.5, 571, 73), (708, 571, 134.5), (699, 571, 73))):
            circle = sk.Path()
            circle.addCircle(OX + x / s_ * K, OY + y / s_ * K, r / s_ * K)
            trim(c, circle, out(t, 5 + j * 2, 22 + j * 2, 2), thin)
        for x, y, r in spots():
            circle = sk.Path()
            circle.addCircle(x, y, r)
            trim(c, circle, out(t, 12, 26, 2), thin)
            q = out(t, 12, 20, 2)
            c.drawLine(x - r * 1.7 * q, y, x + r * 1.7 * q, y, thin)
            c.drawLine(x, y - r * 1.7 * q, x, y + r * 1.7 * q, thin)
        for p in g.values():
            trim(c, p, out(t, 14, 31, 2), fm.paint(WHITE, 1, 4.5))
        # Ink runs in at a slant.
        q = smooth(t, 25, 37)
        if q > 0:
            edge = mix(60, 1500, q)
            clip = sk.Path()
            clip.addPoly([sk.Point(-600, 0), sk.Point(edge, 0), sk.Point(edge - 420, H), sk.Point(-600, H)], True)
            c.save()
            c.clipPath(clip, True)
            mark(c, WHITE, "#FFD400")
            c.restore()

    return flat(go)[:, :, :3]


def solid(t):
    """Cut from a slab and spun to the front."""
    angle = math.radians(-300 * (1 - spring(t, -4, 52, 8.0, 0.35)))
    far = 1500.0

    def go(c):
        c.clear(fm.rgb("#FF5A3C"))
        n = 44
        depth = 120.0
        order = range(n) if math.cos(angle) >= 0 else range(n - 1, -1, -1)
        for j in order:
            z = (j / (n - 1) - 0.5) * depth
            ca, sa = math.cos(angle), math.sin(angle)
            # x' = x ca + z sa, depth' = -x sa + z ca; then divide.
            m = np.array([[ca, 0, z * sa], [0, 1, 0], [sa / far, 0, 1 - z * ca / far]])
            shift, back = np.array([[1, 0, 540], [0, 1, 540], [0, 0, 1]]), np.array([[1, 0, -540], [0, 1, -540], [0, 0, 1]])
            m = shift @ m @ back
            lead = j == n - 1 if ca >= 0 else j == 0
            c.save()
            c.concat(sk.Matrix.MakeAll(*m.ravel().tolist()))
            k = 0.62 + 0.38 * j / n
            if lead:
                mark(c, WHITE, INK)
            else:
                shade = sk.Color4f(0.40 * k, 0.055 * k, 0.075 * k, 1)
                for p in glyphs().values():
                    c.drawPath(p, sk.Paint(AntiAlias=True, Color4f=shade))
                for x, y, r in spots():
                    c.drawCircle(x, y, r, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.02, 0.03, 0.04, 1)))
            c.restore()

    img = flat(go)[:, :, :3].copy()
    # A strip light passes when it faces us.
    q = phase(t, 24, 40)
    if 0 < q < 1:
        yy, xx = np.mgrid[0:H, 0:W].astype("f4")
        band = np.exp(-(((xx + yy * 0.35 - mix(-100, 1500, q)) / 60) ** 2))[:, :, None]
        a, b = stencil()
        img = img + band * (a + b)[:, :, None] * np.array([-0.10, -0.30, -0.30], "f4")
    return img


@functools.lru_cache(None)
def relief():
    a, b = stencil()
    return cv2.GaussianBlur(a + b, (0, 0), 9), a, b


def waves(t):
    """Seventy lines that swell where the mark lies."""
    high, a, b = relief()
    rise = spring(t, 6, 30, 8)
    xs = np.arange(0, W + 1, 4)
    xi = np.minimum(xs, W - 1)

    def go(c):
        c.clear(fm.rgb("#0A0A0C"))
        for k in range(82):
            y = 14 + k * 13.0
            yi = int(min(H - 1, max(0, y)))
            p = xs / W
            swell = 34 * np.exp(-((p * W - mix(-300, 1500, phase(t, 0, 30))) / 150) ** 2) * math.sin(k * 0.55 + t * 0.4)
            top = y - high[yi, xi] * 24 * rise - swell - 2.2 * np.sin(p * 21 + k * 0.7 + t * 0.12)
            fat = 0.9 + 3.9 * np.clip(rise, 0, 1.3) * (cv2.GaussianBlur(a + b, (0, 0), 1.2)[yi, xi])
            pts = [sk.Point(float(x), float(v)) for x, v in zip(xs, top - fat)] + [sk.Point(float(x), float(v)) for x, v in zip(xs[::-1], (top + fat)[::-1])]
            under = sk.Path()
            under.addPoly([sk.Point(0, y + 40)] + [sk.Point(float(x), float(v)) for x, v in zip(xs, top)] + [sk.Point(W, y + 40)], True)
            c.drawPath(under, fm.paint("#0A0A0C"))
            line = sk.Path()
            line.addPoly(pts, True)
            c.drawPath(line, fm.paint(WHITE))

    img = flat(go)[:, :, :3]
    spot = cv2.warpAffine(cv2.dilate(b, np.ones((9, 9), "u1")), np.array([[1, 0, 0], [0, 1, -24.0 * rise]], "f4"), (W, H))[:, :, None]
    return img * (1 - spot) + img * spot * hue("#2E97FF")


def tiles(t):
    """A sliding wall of squares, each a quarter turn or more away from sense."""
    n = 6
    size = W / n

    def go(c):
        c.clear(fm.rgb("#06392A"))
        for j in range(n):
            for i in range(n):
                k = (i * 5 + j * 3) % 4
                turns = (1, 2, -1, -2)[k]
                q = 1 - spring(t, 1 + (i + j) * 1.35, 24, 4.4, 0.6)
                cx, cy = (i + 0.5) * size, (j + 0.5) * size
                busy = clamp(abs(q) * 3)
                c.save()
                c.translate(cx, cy)
                c.rotate(90 * turns * q)
                e = 1 - 0.13 * busy
                c.scale(e, e)
                c.clipRect(sk.Rect.MakeXYWH(-size / 2 - 0.3, -size / 2 - 0.3, size + 0.6, size + 0.6), busy > 0)
                c.translate(-cx, -cy)
                c.drawRect(sk.Rect.MakeXYWH(cx - size / 2 - 1, cy - size / 2 - 1, size + 2, size + 2), fm.paint("#22C486"))
                mark(c, "#06392A", "#FFF3D6")
                c.restore()

    return flat(go)[:, :, :3]


def echo(t):
    """Sixteen colors of one light arrive from everywhere and add up to white."""
    n = 16
    total = np.zeros((H, W, 3), "f4")
    a, b = stencil()
    both = np.dstack([a, a, a]) + b[:, :, None] * hue("#2E97FF")
    far = (1 - out(t, 1, 31, 3)) if t < 40 else 0
    weights = np.zeros(3)
    for j in range(n):
        h = j / n
        color = np.array([0.5 + 0.5 * math.cos(math.tau * (h - k / 3)) for k in range(3)], "f4")
        weights += color
        ang = h * math.tau + far * 3.4
        m = cv2.getRotationMatrix2D((540, 540), far * 130 * math.cos(ang), 1 + far * (0.6 + 0.5 * math.sin(ang * 2)))
        m[:, 2] += far * 430 * np.array([math.cos(ang), math.sin(ang)])
        total += cv2.warpAffine(both, m, (W, H), flags=cv2.INTER_LINEAR) * color
    total /= weights.astype("f4") * mix(1.0, 0.42, clamp(far * 3))
    glow = cv2.GaussianBlur(cv2.resize(total, (270, 270), interpolation=cv2.INTER_AREA), (0, 0), 14)
    flash = math.exp(-((t - 31) / 3.5) ** 2) if t < 60 else 0
    return hue("#12062E") + total + cv2.resize(glow, (W, H)) * (0.28 + 0.5 * flash)


def look(t):
    """The dots alone. They blink, step aside, and the word was behind them."""
    (x0, y0, r), (x1, y1, _) = spots()
    go_ = smooth(t, 15, 31)
    lid = min(1.0, *[abs(clamp((t - at) / 3.2, -1, 1)) for at in (8, 45)])

    def go(c):
        c.clear(fm.rgb(WHITE))
        big = mix(2.1, 1.0, go_)
        ax, ay = mix(445, x0, go_), mix(540, y0, go_) - 150 * math.sin(math.pi * go_)
        bx, by = mix(635, x1, go_), mix(540, y1, go_) + 0 * go_
        for name, at, dx in (("a", 18, 170), ("i", 20, 0), ("b", 18, -170)):
            q = out(t, at, at + 16, 4)
            if q > 0:
                box = glyphs()[name].computeTightBounds()
                c.save()
                c.clipRect(sk.Rect.MakeLTRB(box.left() - 2, box.top() - 2, box.right() + 2, box.bottom() + 2), True)
                c.translate(0, (box.height() + 6) * (1 - q))
                c.drawPath(glyphs()[name], fm.paint(INK))
                c.restore()
        for x, y in ((ax, ay), (bx, by)):
            c.save()
            c.translate(x, y)
            c.scale(1 + 0.12 * (1 - lid), max(0.07, lid))
            c.drawCircle(0, 0, r * big, fm.paint(BLUE))
            c.restore()

    return flat(go)[:, :, :3]


STINGS = [bounce, slices, flips, goo, plan, solid, waves, tiles, echo, look]


def frame(f):
    k, t = divmod(f, 60)
    fn = STINGS[k]
    n = {flips: 4, goo: 9 if t < 14 else 4, waves: 3, echo: 5}.get(fn, 9) if t < 46 or fn is look else 1
    return np.clip(fm.exposed(lambda u: fn(clamp(u, 0, 59.99)), t, n, 0.6), 0, 1)


# Sound: G, C, E on ten instruments --------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.5, 6500, 301, 0.006), "hall": s.room(2.0, 5200, 302, 0.02)})
    notes, times, pans = ("G4", "C5", "E5"), (10, 20, 31), (-0.35, 0.0, 0.35)

    def low(note, step, db=-9):
        d.play(s.kick(0.35, 48, 170, 0.25, 28), step * 60 + 31, db + 3, 0)
        d.play(s.piano(note, 0.55, 0.5), step * 60 + 31, db, 0, hall=-16)

    def sweep(step, a, b, start=0, long=0.5, db=-19):
        d.play(s.paint(long, lambda p: a + (b - a) * p, 1.0, lambda p: np.sin(np.pi * p ** 0.8) ** 1.4, 310 + step), step * 60 + start, db, (-0.6, 0.6), room=-14)

    def tune(step, make, db, **sends):
        for n, at, pan in zip(notes, times, pans):
            d.play(make(n), step * 60 + at, db, pan, **sends)

    for k, root in enumerate(("C3", "A2", "F2", "G2", "C3", "A2", "F2", "G2", "A2", "C2")):
        low(root, k)
    # 1 marimba and rubber
    tune(0, lambda n: s.marimba(n, 0.6, 0.9), -9, room=-12)
    d.play(s.boing(180, 420, 0.25), 11, -14, -0.2, room=-12)
    # 2 stabs and blades
    tune(1, lambda n: s.stab((n, n[0] + str(int(n[1]) + 1)), 0.24, 3), -12, room=-12)
    for j in range(9):
        d.play(s.paint(0.09, lambda p: 5200 + 0 * p, 1.2, lambda p: np.sin(np.pi * p) ** 1.5, 320 + j), 62 + j * 2.4, -20, (-1) ** j * 0.7, room=-16)
    # 3 a wall of clicks
    r = np.random.default_rng(303)
    for j in range(150):
        at = 120 + r.triangular(0, 12, 38)
        d.play(s.tick(r.uniform(2200, 5200), 0.012, 340 + j % 40), at, -25, r.uniform(-0.9, 0.9), room=-16)
    tune(2, lambda n: s.add(s.bell(n, 0.7, 0.6), 0.3 * s.tick(3000, 0.02, 304)), -14, hall=-14)
    # 4 bubbles
    tune(3, lambda n: s.boing(s.hz(n) * 0.6, s.hz(n), 0.24), -9, room=-10)
    for j in range(7):
        d.play(s.boing(r.uniform(200, 400), r.uniform(500, 900), 0.09), 182 + j * 3.3, -21, r.uniform(-0.6, 0.6), room=-12)
    # 5 pencil and glass
    for j in range(6):
        d.play(s.band(s.noise(0.20, 350 + j), 2600, 7800) * np.linspace(0.2, 1, int(0.20 * s.SR)) ** 2 * 0.8, 240 + j * 3.4, -27, -0.5 + j * 0.2, room=-16)
    tune(4, lambda n: s.pluck(n, 0.7, 0.6, 351), -10, room=-12)
    # 6 brass
    tune(5, lambda n: s.brass(n, 0.26, 0.9, 3, 305), -11, room=-12)
    sweep(5, 200, 1500, 0, 0.55, -15)
    # 7 strings, swelling
    sweep(6, 160, 900, 0, 0.6, -14)
    tune(6, lambda n: s.strings(n, 0.62, 0.10, 0.18, 0.6, 0.25, 5, 306), -14, hall=-10)
    # 8 wood blocks
    for j in range(11):
        d.play(s.tick(900 + 140 * j, 0.05, 370 + j), 421 + j * 1.35, -14, -0.7 + j * 0.13, room=-12)
    tune(7, lambda n: s.add(s.marimba(n, 0.3, 1.3), 0.6 * s.tick(s.hz(n) * 2, 0.05, 307)), -10, room=-14)
    # 9 bells backwards into light
    for n, at, pan in zip(notes, times, pans):
        y = s.bell(n, 0.42, 1.0)[::-1] * np.linspace(0, 1, len(s.bell(n, 0.42, 1.0))) ** 1.5
        d.play(y, 480 + 31 - 25 + (at - 20) * 0.3, -18, -pan, hall=-10)
    for n, pan in zip(notes, pans):
        d.play(s.bell(n, 0.8, 1.0), 511, -14, pan, hall=-8)
    # 10 piano, and a blink
    for at in (548, 585):
        d.play(s.add(s.tick(1900, 0.03, 308), 0.5 * s.tick(900, 0.04, 309)), at, -15, 0, room=-12)
    tune(9, lambda n: s.piano(n, 1.2, 0.7), -8, hall=-10)
    return s.master(d.mix(), -15.0, end=0.12)

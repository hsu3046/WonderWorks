"""17 Cut-paper stop motion, twelve pictures a second. Everything lies on a table under one lamp."""

import math

import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import clamp, mix, out, phase, smooth

W, H, FPS, FRAMES = 1920, 1080, 24, 240  # every drawing is held for two frames
MARKS = [0, 48, 112, 120, 160, 196]
CRF = 18
SIZE = 322
LINES = [("Underline", 316), ("what stays", 616), ("with you.", 916)]
TABLE, YELLOW, RED = "#79BDE3", "#FFC61A", "#E8412B"
MIXED = ["#FFF6E4", "#1E2B5E", "#FFF6E4", "#F79DB4", "#FFF6E4", "#176B4B"]


def shade_of(color, k):
    v = [int(color[i:i + 2], 16) / 255 * k for i in (1, 3, 5)]
    return sk.Color4f(*[min(1, x) for x in v], 1)


def cut(path, seed, step=15.0, wobble=1.15):
    """The same outline, followed by scissors: short straight snips with small errors."""
    rng = np.random.default_rng(seed)
    result = sk.Path()
    result.setFillType(path.getFillType())
    meter = sk.PathMeasure(path, True, 1.0)
    while True:
        length = meter.getLength()
        n = max(5, int(length / step))
        for k in range(n):
            at = (k + rng.uniform(-0.22, 0.22)) / n * length
            x, y = fm.path_at(meter, at % length)
            x, y = x + rng.normal(0, wobble), y + rng.normal(0, wobble)
            result.moveTo(x, y) if k == 0 else result.lineTo(x, y)
        result.close()
        if not meter.nextContour():
            return result


def box(w, h, r=2.0):
    path = sk.Path()
    path.addRoundRect(fm.rect(-w / 2, -h / 2, w, h), r, r)
    return path


def blob(points):
    path = sk.Path()
    path.moveTo(*points[0])
    for p in points[1:]:
        path.lineTo(*p)
    path.close()
    return path


_fiber = None


def fiber():
    """Seamless paper surface: cloudy pulp, long fibers and tooth."""
    rng = np.random.default_rng(170)
    n = 900
    freq = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.rfftfreq(n) * n, indexing="ij"))

    def layer(low, high):
        spec = np.fft.rfft2(rng.standard_normal((n, n))) * np.exp(-(freq / high) ** 2) * (1 - np.exp(-(freq / low) ** 2))
        y = np.fft.irfft2(spec, (n, n))
        return y / y.std()

    y = 0.930 + 0.012 * layer(1, 14) + 0.016 * layer(60, 260) + 0.013 * layer(200, 450)
    img = np.zeros((n, n, 4), "u1")
    data = fm.Surface(n, n)

    def hairs(c):
        for _ in range(620):
            x, y0, a, size = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, math.tau), rng.uniform(14, 50)
            b = a + rng.uniform(-0.7, 0.7)
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    path = sk.Path()
                    path.moveTo(x + ox, y0 + oy)
                    path.quadTo(x + ox + math.cos(a) * size / 2, y0 + oy + math.sin(a) * size / 2, x + ox + math.cos(a) * size / 2 + math.cos(b) * size / 2, y0 + oy + math.sin(a) * size / 2 + math.sin(b) * size / 2)
                    c.drawPath(path, fm.paint("#FFFFFF", 0.7, 1.2))

    y = y + (data.draw(hairs)[:, :, 0] - 0.05) * 0.045
    img[:, :, :3] = np.clip(y * 255, 0, 255)[:, :, None]
    img[:, :, 3] = 255
    return sk.Image.fromarray(img, colorType=sk.kRGBA_8888_ColorType).withDefaultMipmaps()


class Piece:
    count = 0

    def __init__(self, path, color, seed=None, rough=True, step=15.0, wobble=1.15):
        Piece.count += 1
        self.seed = Piece.count if seed is None else seed
        self.path = cut(path, 1700 + self.seed, step, wobble) if rough else path
        self.color = color

    def draw(self, c, x, y, turn=0.0, lift=0.0, sx=1.0, sy=1.0, tone=1.0, still=False, path=None):
        """Lift is the height above the table; it moves and softens the shadow. path is the same piece, bent."""
        path = path or self.path
        if not still:
            rng = np.random.default_rng([self.seed, _drawing[0]])
            x, y, turn = x + rng.normal(0, 0.9), y + rng.normal(0, 0.9), turn + rng.normal(0, 0.28)
        global _fiber
        if _fiber is None:
            _fiber = fiber()
        for off, soft, dark in ((3 + lift * 0.10, 2.2 + lift * 0.05, 0.30), (8 + lift * 0.75, 8 + lift * 0.40, 0.34 / (1 + lift / 160))):
            c.save()
            c.translate(x + off * 0.62, y + off)
            c.rotate(turn)
            c.scale(sx, sy)
            c.drawPath(path, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.02, 0.04, 0.12, dark), MaskFilter=sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, soft)))
            c.restore()
        c.save()
        c.translate(x, y)
        c.rotate(turn)
        c.scale(sx, sy)
        c.drawPath(path, sk.Paint(AntiAlias=True, Color4f=shade_of(self.color, tone)))
        shift = sk.Matrix.Translate(self.seed * 137 % 900, self.seed * 311 % 900)
        cloth = _fiber.makeShader(sk.TileMode.kRepeat, sk.TileMode.kRepeat, sk.SamplingOptions(sk.FilterMode.kLinear, sk.MipmapMode.kLinear), shift)
        c.drawPath(path, sk.Paint(AntiAlias=True, Shader=cloth, BlendMode=sk.BlendMode.kMultiply))
        # The cut edge catches the lamp on one side and turns away on the other.
        a = math.radians(-turn)
        lx, ly = math.cos(a) * 1.3 - math.sin(a) * 1.8, math.sin(a) * 1.3 + math.cos(a) * 1.8
        c.clipPath(path, True)
        for sign, color in ((1, sk.Color4f(1, 1, 1, 0.50)), (-1, sk.Color4f(0.05, 0.03, 0.08, 0.16))):
            c.save()
            c.translate(lx * sign, ly * sign)
            c.drawPath(path, sk.Paint(AntiAlias=True, Color4f=color, Style=sk.Paint.kStroke_Style, StrokeWidth=2.6))
            c.restore()
        c.restore()


_drawing = [0]
_set = None


def build():
    """Cut everything once."""
    p = {}
    Piece.count = 0
    letters = []
    index = 0
    for line, base in LINES:
        run = fm.text("BarlowCondensed-Black.ttf", line, SIZE, 268, base, tracking=0.012)
        for piece in run.clusters:
            l, t, r, b = piece.ink
            m = sk.Path(piece.path)
            m.offset(-(l + r) / 2, -(t + b) / 2)
            keep = line == "what stays" and piece.start >= 5
            color = RED if keep else MIXED[index * 5 % 6]
            rng = np.random.default_rng(300 + index)
            letters.append({"piece": Piece(m, color), "home": ((l + r) / 2, (t + b) / 2, rng.normal(0, 2.2)), "keep": keep, "order": index,
                            "side": rng.uniform(0, math.tau), "spin": rng.uniform(-60, 60), "ink": (l, t, r, b)})
            index += 1
    p["letters"] = letters
    kept = [k["ink"] for k in letters if k["keep"]]
    p["line"] = (min(k[0] for k in kept) - 26, 616 + 46, max(k[2] for k in kept) + 34)
    p["strip_w"] = p["line"][2] - p["line"][0]
    p["whole"] = Piece(box(p["strip_w"], 640), YELLOW, step=60, wobble=2.0)
    # Both parts come out of the same sheet, so edges and fibers run through the cut.
    blade_line = cut(box(p["strip_w"] + 80, 700), 61, 40, 1.6)
    blade_line.offset(0, 262 - 350)
    p["sheet"] = Piece(sk.Op(p["whole"].path, blade_line, sk.kIntersect_PathOp), YELLOW, seed=p["whole"].seed, rough=False)
    rest = sk.Op(p["whole"].path, blade_line, sk.kDifference_PathOp)
    rest.offset(0, -291)
    p["strip"] = Piece(rest, YELLOW, rough=False)
    p["table"] = Piece(box(3000, 2000), TABLE, rough=False)
    # Scissors, closed, pivot at 0, 0, pointing left. The half whose blade opens upward has its ring below.
    for name, side, steel in (("over", 1, "#CDD3DB"), ("under", -1, "#B3BAC5")):
        flat = lambda points, side=side: blob([(x, y * side) for x, y in points])  # noqa: E731
        ring = sk.Path()
        ring.addOval(fm.rect(118, side * 64 - 55, 168, 110))
        ring = sk.Op(ring, flat([(8, -17), (60, -14), (150, 22), (190, 60), (150, 84), (96, 40), (8, 17)]), sk.kUnion_PathOp)
        hole = sk.Path()
        hole.addOval(fm.rect(146, side * 65 - 32, 112, 64))
        p[name] = {
            "blade": Piece(flat([(30, -17), (-20, -25), (-90, -27), (-260, -20), (-392, -6), (-424, EDGE - 2), (-404, EDGE), (30, EDGE + 4)]), steel, step=44, wobble=0.5),
            "ground": Piece(flat([(-70, EDGE - 9), (-300, EDGE - 8), (-404, EDGE - 5), (-418, EDGE - 1), (-404, EDGE), (-70, EDGE)]), "#EEF1F5", step=60, wobble=0.2),
            "handle": Piece(sk.Op(ring, hole, sk.kDifference_PathOp), "#1E2B5E", step=17, wobble=0.8)}
    dot = sk.Path()
    dot.addCircle(0, 0, 12)
    p["pin"] = Piece(dot, "#F6EBD2", step=9, wobble=0.5)
    p["plane"] = [Piece(blob([(190, 0), (-170, -104), (-120, -8)]), "#FFF9EC", step=60), Piece(blob([(190, 0), (-120, -8), (-150, 26)]), "#CFD6E6", step=60), Piece(blob([(190, 0), (-150, 26), (-96, 104)]), "#FFFFFF", step=60)]
    leaf = sk.Path()
    leaf.moveTo(0, 0)
    leaf.cubicTo(18, -40, 60, -52, 104, -34)
    leaf.cubicTo(84, 8, 40, 22, 0, 0)
    p["leaf"] = [Piece(leaf, color, step=13) for color in ("#176B4B", "#2F9463", "#176B4B", "#55B07C", "#2F9463", "#176B4B", "#55B07C", "#2F9463")]
    petals = sk.Path()
    for k in range(6):
        a = k / 6 * math.tau
        petals.addCircle(math.cos(a) * 26, math.sin(a) * 26, 19)
    petals.addCircle(0, 0, 24)
    petals = sk.Simplify(petals)
    p["flower"] = [Piece(petals, color, step=9, wobble=0.9) for color in ("#FFF6E4", "#F79DB4", "#FFF6E4", "#F79DB4")]
    p["heart"] = [Piece(dot, YELLOW, step=8, wobble=0.6) for _ in range(4)]
    return p


# Drawing numbers: 12 a second.
CUT_Y = 752
EDGE = 7.0       # how far each cutting edge reaches past the middle when the scissors are closed
SNIP = 194.0     # paper cut by one snip
FIRST = 1350.0   # where the blades meet before the first one
CUT_END, SHEET_OFF, LETTERS, CRAWL, PLANE, PUSH, GROW = 17, 19, 23, 57, 79, 88, 93


def meet(gap):
    """Distance from the pivot to the point where the two edges cross."""
    return EDGE / math.sin(math.radians(gap))


OPEN = 14.0
SHUT = math.degrees(math.asin(EDGE / (meet(OPEN) + SNIP)))


def snip(d):
    """Pivot, opening of each blade in degrees and end of the cut. The paper is cut where the edges meet:
    open, half shut, shut, then slide on while opening again."""
    k, n = divmod(int(d), 4)
    if d < 15:
        pivot = FIRST - k * SNIP + meet(OPEN)
        gap = (OPEN, 6.0, SHUT, 8.5)[n]
        return pivot - (SNIP * 0.5 if n == 3 else 0), gap, (pivot - meet(gap) if n < 3 else FIRST - (k + 1) * SNIP)
    away = (70, 210, 430, 730, 1090, 1500)[min(5, int(d) - 15)]
    return FIRST - 3 * SNIP + meet(OPEN) - away, 2.5, FIRST - 4 * SNIP


def scissors(c, d, under):
    """One blade goes under the paper; draw it first. The rest lies on top."""
    p = _set
    pivot, gap, _ = snip(d)
    rng = np.random.default_rng([29, int(d)])
    x, y = pivot + rng.normal(0, 0.8), CUT_Y + rng.normal(0, 0.8)
    if under:
        p["under"]["blade"].draw(c, x, y, -gap, 1, still=True)
        p["under"]["ground"].draw(c, x, y, -gap, 0, still=True)
        return
    p["under"]["handle"].draw(c, x, y, -gap, 14, still=True)
    p["over"]["blade"].draw(c, x, y, gap, 12, still=True)
    p["over"]["ground"].draw(c, x, y, gap, 0, still=True)
    p["over"]["handle"].draw(c, x, y, gap, 18, still=True)
    p["pin"].draw(c, x, y, 0, 2, still=True)


def hanging(d, end):
    """The strip while it is being cut: still part of the sheet at the end of the cut, sinking away behind it."""
    path, half = sk.Path(_set["strip"].path), _set["strip_w"] / 2
    loose = clamp((d - 14) / 3)
    meter, bent = sk.PathMeasure(path, True, 1.0), sk.Path()
    n = int(meter.getLength() / 9)
    for k in range(n):
        x, y = fm.path_at(meter, k / n * meter.getLength())
        sunk = 15 * clamp((x + 960 - end) / (2 * half)) ** 1.7
        y += mix(sunk, 15, loose)
        bent.moveTo(x, y) if k == 0 else bent.lineTo(x, y)
    bent.close()
    return bent


def strip(c, x0, y, d):
    """The yellow strip, walking like an inchworm. x0 is its left end when flat."""
    p = _set
    size = p["strip_w"]
    fold = 0.0
    if CRAWL <= d < CRAWL + 18:
        step = (d - CRAWL) % 6
        fold = (0.0, 0.34, 0.46, 0.46, 0.30, 0.0)[int(step)]
    shown = size * (1 - fold)
    p["strip"].draw(c, x0 + shown / 2, y, 0, 26 * fold, sx=1 - fold, still=fold > 0)
    if fold > 0:  # the hump is nearer the lamp, its far side is not
        c.save()
        c.clipRect(fm.rect(x0 + 4, y - 27, shown - 8, 54), True)
        shader = sk.GradientShader.MakeLinear([sk.Point(x0, 0), sk.Point(x0 + shown, 0)],
                                              [sk.ColorSetARGB(0, 255, 255, 255), sk.ColorSetARGB(84, 255, 250, 220), sk.ColorSetARGB(0, 120, 70, 0), sk.ColorSetARGB(92, 130, 70, 0), sk.ColorSetARGB(0, 120, 70, 0)], [0.1, 0.38, 0.55, 0.68, 0.92])
        c.drawPaint(sk.Paint(Shader=shader))
        c.restore()


def strip_place(d):
    """Left end and height of the strip."""
    x1, y1, _ = _set["line"]
    start = x1 - 0.46 * _set["strip_w"] * 3
    if d < CRAWL:
        p = smooth(d, SHEET_OFF, SHEET_OFF + 5)
        return mix(960 - _set["strip_w"] / 2, start, p), mix(CUT_Y + 44, y1, p)
    k, step = divmod(min(d - CRAWL, 17), 6)
    pulled = (0, 0.34, 0.46, 0.46, 0.46, 0.46)[int(step)]
    # The tail comes up first, then the head goes out.
    return start + (k * 0.46 + pulled) * _set["strip_w"], y1


def draw(c, d):
    global _set
    if _set is None:
        _set = build()
    _drawing[0] = d
    p = _set
    # Camera pushes in on what is left.
    q = smooth(d, PUSH, PUSH + 20)
    ux = (p["line"][0] + p["line"][2]) / 2
    zoom = 1.0 + 0.62 * q + 0.004 * max(0, d - PUSH - 20)
    c.save()
    c.translate(960, 540)
    c.scale(zoom, zoom)
    c.translate(-mix(960, ux, q), -mix(540, 556, q))
    p["table"].draw(c, 960, 540, still=True)

    sx, sy = strip_place(d)
    if d < 21:
        scissors(c, d, True)
    if d < CUT_END:  # one sheet ahead of the scissors, two pieces behind them
        end = snip(d)[2]
        c.save()
        c.clipRect(sk.Rect.MakeLTRB(-2000, 0, round(end), H), False)
        p["whole"].draw(c, 960, 490, 0, 5, still=True)
        c.restore()
        c.save()
        c.clipRect(sk.Rect.MakeLTRB(round(end), 0, 3000, H), False)
        p["sheet"].draw(c, 960, 490, 0, 5, still=True)
        p["strip"].draw(c, 960, CUT_Y + 29, 0, 5, still=True, path=hanging(d, end))
        c.restore()
    elif d < CRAWL + 18:
        away = clamp((d - SHEET_OFF) / 6) ** 1.6
        if away < 1:
            p["sheet"].draw(c, 960, 490 - away * 1300, -6 * away, 5 + 120 * away)
        strip(c, sx, sy, d)

    if d >= CRAWL + 18:
        for k in range(8):  # leaves come out from under the strip
            grown = clamp((d - GROW - k * 1.3) / 4)
            if grown <= 0:
                continue
            side = -1 if k % 2 else 1
            x = mix(p["line"][0] + 60, p["line"][2] - 60, (k * 0.618 + 0.06) % 1)
            turn = 62 + 26 * math.sin(k * 2.4) if side > 0 else 112 + 20 * math.sin(k * 1.7)
            p["leaf"][k].draw(c, x, p["line"][1] + 14, turn, 3, sx=grown * 1.12, sy=grown * 1.12)
        strip(c, sx, sy, d)
        for k in range(4):
            grown = (0, 0.5, 1.18, 1.0)[int(clamp(d - GROW - 7 - k * 2, 0, 3))]
            if grown <= 0:
                continue
            x = mix(p["line"][0] + 30, p["line"][2] - 26, (0.02, 0.98, 0.36, 0.70)[k])
            y = p["line"][1] + (62, -6, 78, 70)[k]
            p["flower"][k].draw(c, x, y, k * 21, 8, sx=grown, sy=grown)
            p["heart"][k].draw(c, x, y, 0, 3, sx=grown, sy=grown)

    plane_x = mix(-320, 2300, clamp((d - PLANE) / 9))
    for item in p["letters"]:
        hx, hy, rest = item["home"]
        start = LETTERS + item["order"] * 1.12
        q = clamp((d - start) / 5)
        if q <= 0:
            continue
        a = item["side"]
        far = 1 - (1 - q) ** 2.2
        x, y = mix(hx + math.cos(a) * 1500, hx, far), mix(hy + math.sin(a) * 1000, hy, far)
        turn, lift = mix(item["spin"], rest, far), 90 * math.sin(math.pi * min(1, q)) * (1 - q * 0.4)
        flip = 1.0
        if d - start > 5 and d - start <= 6.2:
            lift = 7
        if not item["keep"]:
            blown = d - PLANE - 2 - (hx / 1920) * 6 - (item["order"] % 3) * 0.7
            if blown > 0:
                v = blown
                x += 46 * v + 13 * v * v
                y += -34 * v + (item["order"] % 5 - 2.6) * 16 * v + 1.5 * v * v
                turn += (1 if item["order"] % 2 else -1) * 24 * v
                lift = 26 * v
                flip = math.cos(v * (0.62 + 0.07 * (item["order"] % 4)))
        else:  # holds on
            shaken = d - PLANE - 5
            if 0 < shaken < 8:
                turn += 7 * math.sin(shaken * 1.9 + item["order"]) * (1 - shaken / 8)
                y -= 9 * abs(math.sin(shaken * 1.5 + item["order"])) * (1 - shaken / 8)
                lift = 10 * (1 - shaken / 8)
        if x > 2700:
            continue
        item["piece"].draw(c, x, y, turn, lift, sx=flip if abs(flip) > 0.08 else 0.08, tone=1.0 if flip > 0 else 0.86)

    if d < 21:
        scissors(c, d, False)
    if PLANE - 1 <= d <= PLANE + 9:
        y = 560 - 260 * math.sin(clamp((d - PLANE) / 9) * math.pi) * 0.5
        for wing in p["plane"]:
            wing.draw(c, plane_x, y, -10 + 16 * clamp((d - PLANE) / 9), 150, sx=1.5, sy=1.5, still=True)
    c.restore()


_surface = None
_lamp = None


def frame(f):
    global _surface, _lamp
    if _surface is None:
        _surface = fm.Surface(W, H)
        yy, xx = np.mgrid[0:H, 0:W].astype("f4")
        r = np.hypot((xx - 640) / W, (yy - 250) / W)
        _lamp = np.clip(1.10 - 0.62 * r ** 1.5, 0.5, 1.2)[:, :, None] * np.array([1.02, 1.0, 0.965], "f4")
    d = f // 2
    x = _surface.draw(lambda c: draw(c, d))[:, :, :3]
    flicker = 1 + np.random.default_rng(d).normal(0, 0.006)
    x = x * _lamp * flicker
    return fm.grain(np.clip(x, 0, 1), d, 0.006, 17)


# Sound --------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.45, 5200, 1701, 0.006)})
    at = lambda n: n * 2  # noqa: E731  drawing to frame

    def paper(seconds, low, high, seed, sharp=30):
        y = s.band(s.noise(seconds, seed), low, high)
        rng = np.random.default_rng(seed)
        crackle = np.interp(np.arange(len(y)), np.linspace(0, len(y), 40), rng.uniform(0.2, 1, 40) ** 2)
        return s.fade(y * crackle * np.exp(-s.time(seconds) * sharp), 0.002, 0.02)

    for k in range(0, 16, 4):  # paper gives way, then the blades are shut
        d.play(paper(0.16, 2500, 11000, 1710 + k, 14), at(k + 1), -13, 0.3 - k * 0.04, room=-14)
        d.play(s.add(s.tick(5200, 0.03, 1711 + k), 0.6 * s.tick(3100, 0.03, 1712 + k)), at(k + 2), -14, 0.3 - k * 0.04, room=-12)
    d.play(paper(0.5, 700, 7000, 1730, 5), at(SHEET_OFF), -12, (-0.2, 0.2), room=-12)
    for item in range(24):
        n = LETTERS + item * 1.12 + 4.6
        if n < CRAWL:
            pan = -0.6 + 1.2 * ((item * 0.13) % 1)
            d.play(s.add(paper(0.07, 500, 5200, 1740 + item, 55), 0.5 * s.kick(0.09, 120, 260, 0.1, 60)), at(n), -10, pan, room=-14)
            d.play(paper(0.14, 1800, 8000, 1770 + item, 16), at(n - 3), -25, pan)
    for k in range(3):
        d.play(s.boing(300 + 40 * k, 560 + 60 * k, 0.17), at(CRAWL + k * 6 + 1), -14, -0.5 + 0.25 * k, room=-10)
        d.play(s.boing(620 + 60 * k, 360 + 40 * k, 0.15), at(CRAWL + k * 6 + 4), -16, -0.4 + 0.25 * k, room=-10)
    d.play(s.paint(1.0, lambda p: 500 + 1800 * np.sin(np.pi * p), 1.0, lambda p: np.sin(np.pi * p) ** 2, 1790), at(PLANE - 1), -18, (-0.9, 0.9), room=-12)
    for k in range(16):
        d.play(paper(0.2, 1200, 9000, 1800 + k, 12), at(PLANE + 2 + k * 0.6), -21, -0.6 + k * 0.09, room=-14)
    for k in range(8):
        d.play(s.boing(500 + 50 * k, 900 + 70 * k, 0.09), at(GROW + k * 1.3 + 1), -19, 0.4 * (-1) ** k, room=-10)
    # Plucked tune in F: it stops for the plane, and what remains is one phrase.
    B = 12
    tune = [(0, "C5"), (0.5, "A4"), (1, "F4"), (1.5, "A4"), (2, "C5"), (3, "D5"), (3.5, "C5"), (4, "Bb4"), (4.5, "G4"), (5, "E4"), (5.5, "G4"), (6, "Bb4"), (7, "C5"), (7.5, "Bb4"),
            (8, "A4"), (8.5, "C5"), (9, "F5"), (10, "E5"), (10.5, "D5"), (11, "C5"), (11.5, "A4"), (12, "G4"), (12.5, "A4"), (13, "Bb4")]
    for beat, n in tune:
        d.play(s.pluck(n, 0.7, 0.35, 1820 + int(beat * 2)), beat * B, -12, 0.25, room=-12)
    chords = [("F2", "A3", "C4"), ("F2", "A3", "C4"), ("C2", "G3", "Bb3"), ("C2", "G3", "Bb3"), ("F2", "A3", "C4"), ("D2", "A3", "D4"), ("Bb1", "F3", "Bb3")]
    for k, chord in enumerate(chords):
        d.play(s.pluck(chord[0], 1.0, 0.2, 1850 + k), k * 2 * B, -8, -0.1, room=-16)
        for j, n in enumerate(chord[1:]):
            d.play(s.pluck(n, 0.4, 0.3, 1860 + k * 2 + j), (k * 2 + 1) * B, -15, -0.35, room=-14)
    for beat, n in ((16, "C5"), (16.5, "D5"), (17, "F5"), (17.5, "A5"), (18, "G5"), (18.5, "F5")):
        d.play(s.add(s.pluck(n, 1.4, 0.35, 1880 + int(beat * 2)), 0.35 * s.bell(n, 1.4, 0.4)), beat * B, -11, 0.2, room=-8)
    for beat, n in ((16, "F2"), (17, "C3"), (18, "Bb1"), (18.5, "C2"), (19, "F2"), (19, "A3"), (19, "C4"), (19, "F4")):
        d.play(s.pluck(n, 1.4, 0.25, 1890 + int(beat * 2)), beat * B, -10, -0.2, room=-12)
    return s.master(d.mix(), end=0.3)

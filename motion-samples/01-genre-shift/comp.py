"""Finish every shot and write the picture as PNG frames.

python comp.py --start 0 --stop 972 [--preview]
"""

import argparse
import math
import sys
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "common"), str(HERE)]

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import skia as sk  # noqa: E402

import grade  # noqa: E402
import paths  # noqa: E402
import swiss  # noqa: E402
import timeline as tl  # noqa: E402
from lettering_fix import lt  # noqa: E402

FRAMES = paths.CACHE / "work" / "01" / "frames"
CONDENSED = str(paths.FONTS / "BarlowCondensed-Bold.ttf")
SERIF = str(paths.FONTS / "InstrumentSerif-Italic.ttf")
CREAM = np.array([1.0, 0.955, 0.86], "f4")
PLUM = np.array([0.20, 0.045, 0.14], "f4")
BLUE = (0, 123, 255)
YY, XX = np.mgrid[0:1080, 0:1920].astype("f4")

_streams = {}


def plate(name, frame):
    """Scene-linear 3D frame. Streams stay open while frames are read in order."""
    stream = _streams.get(name)
    if stream is None or frame < stream.next - 1 or frame > stream.next + 12:
        if stream is not None:
            stream.pipe.kill()
        stream = _streams[name] = grade.Sequence(FRAMES / name, frame)
    x = stream.at(frame)[:, :, :3]
    if x.shape[1] != 1920:  # half-size tests
        x = cv2.resize(x, None, fx=1920 / x.shape[1], fy=1920 / x.shape[1], interpolation=cv2.INTER_CUBIC)
        x = np.maximum(x, 0)
    return x


def smooth(t, a, b):
    x = min(1.0, max(0.0, (t - a) / (b - a)))
    return x * x * x * (x * (x * 6 - 15) + 10)


def out(t, a, b, power=4):
    return 1 - (1 - min(1.0, max(0.0, (t - a) / (b - a)))) ** power


def mix(a, b, p):
    return a + (b - a) * p


def layer(draw, size=(1920, 1080)):
    """Run draw(canvas) on a clear canvas. Returns premultiplied float RGBA."""
    buffer = np.zeros((size[1], size[0], 4), "u1")
    surface = sk.Surface.MakeRasterDirect(
        sk.ImageInfo.Make(size[0], size[1], sk.kRGBA_8888_ColorType, sk.kPremul_AlphaType), buffer)
    draw(surface.getCanvas())
    del surface
    return buffer.astype("f4") / 255


def over(base, top):
    return base * (1 - top[:, :, 3:]) + top[:, :, :3]


def circle(x, y, r, feather=1.0):
    d = np.hypot(XX - x, YY - y)
    return np.clip((r - d) / feather + 0.5, 0, 1)[:, :, None]


def rays(light, center, amount, length=0.55, steps=5):
    """Light shafts: repeated zoom blur of bright pixels away from a point."""
    small = cv2.resize(light, (480, 270), interpolation=cv2.INTER_AREA)
    cx, cy = center[0] / 4, center[1] / 4
    s = length
    for _ in range(steps):
        k = 1 + s * 0.5
        m = np.array([[k, 0, (1 - k) * cx], [0, k, (1 - k) * cy]], "f4")
        small = 0.5 * small + 0.5 * cv2.warpAffine(small, m, (480, 270), flags=cv2.INTER_LINEAR) * 0.94
        s *= 0.5
    small = cv2.GaussianBlur(small, (0, 0), 1.2)
    return cv2.resize(small, (1920, 1080), interpolation=cv2.INTER_CUBIC).clip(0) * amount


# 1 ---------------------------------------------------------------------------------------------

def thriller(f):
    x = plate("thriller", f) * 1.12
    glare = 0.0
    if f >= 146:
        # The torch turns to face us: its lens becomes the circle for the cut.
        cx, cy, radius = tl.LINK["toy"]
        p = out(f + 0.5, 146, 158, 3)
        sx = mix(1500, cx, p)
        sy = mix(700, cy, p)
        r = mix(26, radius, smooth(f, 146, 160)) * (1 + 0.012 * math.sin(f * 1.9))
        glare = smooth(f, 145, 159)
        d = np.hypot(XX - sx, YY - sy)
        lens = np.clip((r - d) / 1.6 + 0.5, 0, 1)
        ring = 0.80 + 0.20 * np.cos(np.clip(d / r, 0, 1) * 9.0) ** 2
        halo = 0.55 * np.exp(-np.maximum(d - r, 0) / 58) + 0.10 * np.exp(-np.maximum(d - r, 0) / 330)
        streak = 0.85 * np.exp(-np.abs(YY - sy) / 5.0) * np.exp(-np.abs(XX - sx) / 520)
        streak += 0.16 * np.exp(-np.abs(YY - sy) / 26) * np.exp(-np.abs(XX - sx) / 800)
        tint = np.array([0.96, 1.0, 0.92], "f4")
        x = x + (lens * ring * 9.0)[:, :, None] * tint * glare ** 0.4
        x = x + (halo * glare)[:, :, None] * tint + (streak * glare)[:, :, None] * np.array([0.62, 0.92, 1.0], "f4")
        for k, (reach, size, power) in enumerate(((-0.55, 46, 0.055), (-0.95, 92, 0.030), (0.45, 24, 0.07))):
            gx, gy = 960 + (960 - sx + 210) * reach * 1.6, 540 + (540 - sy) * reach * 2.4
            ghost = np.clip((size - np.hypot(XX - gx, YY - gy)) / 5 + 0.5, 0, 1)
            x = x + (ghost * power * glare)[:, :, None] * np.array([0.55, 1.0, 0.8], "f4")
    x = grade.bloom(x, threshold=0.75, gain=0.30, radii=(8, 34, 110))
    x = grade.fringe(x, 0.0011)
    x = x * grade.vignette(x.shape, 0.45)
    x = grade.filmic(x, white=8, shoulder=0.62)
    y = grade.encode(x)
    luma = y.mean(2, keepdims=True)
    y = y * (1 - 0.0) + (1 - luma) ** 3 * np.array([-0.004, 0.010, 0.014], "f4")
    y = y + grade.grain(y.shape, f, 0.040, seed=1) * (0.45 + 0.9 * np.sqrt(np.clip(luma, 0, 1)) * (1 - 0.6 * luma))
    # Widescreen for this one only.
    bar = 138
    y[:bar] = 0
    y[-bar:] = 0
    return y


# 2 ---------------------------------------------------------------------------------------------

def toy(f):
    x = plate("toy", f) * 1.10
    x = grade.bloom(x, threshold=1.0, gain=0.20, radii=(6, 24, 60))
    x = grade.filmic(x, white=5, shoulder=0.80)
    y = grade.encode(x)
    gray = (y * np.array([0.30, 0.59, 0.11], "f4")).sum(2, keepdims=True)
    y = gray + (y - gray) * 1.16
    y = np.clip(y, 0, 1)
    if f < 4:  # the torch still dazzles
        w = (1 - f / 4) ** 2 * 0.55
        y = y + (1 - y) * w * np.exp(-np.hypot(XX - 960, YY - 440) / 620)[:, :, None]
    if f >= 155:  # gloss drains out of the ball until it is a flat printed disc
        p = smooth(f, 154, 162)
        paint = np.array([0xE5, 0x26, 0x1F], "f4") / 255
        red = np.clip((y[:, :, :1] - np.maximum(y[:, :, 1:2], y[:, :, 2:])) * 4 - 0.6, 0, 1)
        r = ball_radius(f)
        inside = circle(*r, 2.0)
        y = y + (paint - y) * inside * p
        del red
    return y


def ball_radius(f):
    """Screen circle of the toy ball, measured from the render's own path."""
    table = np.load(paths.work("01") / "toy_ball.npy")
    return tuple(table[f])


# 3 ---------------------------------------------------------------------------------------------

_paper = None


def poster(f):
    global _paper
    if _paper is None:
        rng = np.random.default_rng(3)
        fine = cv2.GaussianBlur(rng.standard_normal((1080, 1920), "f4"), (0, 0), 0.8)
        soft = cv2.GaussianBlur(rng.standard_normal((1080, 1920), "f4"), (0, 0), 5) * 4
        _paper = ((fine * 0.012 + soft * 0.006))[:, :, None]
    y = swiss.exposed(f)
    return y * (1 + _paper)


# 4 ---------------------------------------------------------------------------------------------

_serif = {}


def title(text, size, cx, baseline):
    key = (text, size, cx, baseline)
    if key not in _serif:
        _serif[key] = lt.shape(SERIF, text, tracking=0.012).place(size, cx, baseline, align=0.5)
    return _serif[key]


def romance_type(f):
    def draw(canvas):
        for run, start, drift in ((title("Same question.", 176, 960, 212), 8, -16), (title("Different answers.", 176, 960, 884), 58, 16)):
            for k, piece in enumerate(run.clusters):
                if piece.path.isEmpty():
                    continue
                p = smooth(f, start + k * 2.0, start + k * 2.0 + 34)
                if p <= 0:
                    continue
                ink = sk.Paint(AntiAlias=True, Color4f=sk.Color4f(*CREAM, 1.0))
                ink.setAlphaf(float(p))
                blur = (1 - p) * 16
                if blur > 0.25:
                    ink.setImageFilter(sk.ImageFilters.Blur(blur, blur))
                spread = (k - len(run.clusters) / 2) * (1 - out(f, start, start + 100, 3)) * 3.2
                canvas.save()
                canvas.translate(spread, (1 - p) * drift)
                canvas.drawPath(piece.path, ink)
                canvas.restore()
    return layer(draw)


def romance(f, clean=False):
    x = plate("ocean", f) * 1.05
    x = grade.bloom(x, threshold=0.95, gain=0.30, radii=(10, 40, 130), tint=(1.0, 0.72, 0.48))
    if not clean:
        t = romance_type(f)
        # The second line sits on the water, so it sways until it settles.
        sway = 7.0 * (1 - smooth(f, 62, 140))
        if f >= 58:
            row = np.arange(1080, dtype="f4")
            shift = np.where(row > 640, sway * np.sin(row * 0.085 + f * 0.16), 0).astype("f4")
            t = cv2.remap(t, XX + shift[:, None], YY, cv2.INTER_LINEAR)
        halo = cv2.GaussianBlur(cv2.resize(t[:, :, 3], (960, 540)), (0, 0), 11)
        halo = cv2.resize(halo, (1920, 1080))[:, :, None]
        shade = np.array([0.25, 0.08, 0.10], "f4")
        x = x * (1 - 0.22 * halo) + shade * halo * 0.05
        x = x * (1 - t[:, :, 3:]) + grade.decode(np.clip(t[:, :, :3] / np.maximum(t[:, :, 3:], 1e-4), 0, 1)) * t[:, :, 3:] * 1.12
        x = x + halo * np.array([1.0, 0.62, 0.40], "f4") * 0.16
    # A leak of warm light wanders in from the edge.
    lx = 1980 - 260 * math.sin(f / 162 * math.pi)
    leak = np.exp(-(((XX - lx) / 420) ** 2 + ((YY - 260 - f) / 620) ** 2))[:, :, None]
    x = x + leak * np.array([0.62, 0.16, 0.05], "f4") * (0.42 + 0.10 * math.sin(f * 0.13))
    x = x * grade.vignette(x.shape, 0.30)
    x = grade.filmic(x, white=6, shoulder=0.66)
    y = grade.encode(x)
    y = 0.022 + y * 0.978
    y = y + grade.grain(y.shape, f, 0.017, seed=4)
    if clean:
        return y
    if f < 18:  # the printed disc warms up into the sun
        p = smooth(f, 1, 18)
        cx, cy, r = tl.LINK["romance"]
        red = np.array([0xE5, 0x26, 0x1F], "f4") / 255
        y = y + (red - y) * circle(cx, cy, r, 1.5) * (1 - p)
    if f > 150:  # and the sun flares toward the floodlights
        w = smooth(f, 149, 163) ** 1.5
        d = np.hypot(XX - 960, YY - 470)
        y = y + (1 - y) * np.clip(w * (0.35 + 1.1 * np.exp(-d / 420)), 0, 1)[:, :, None]
    return y


# 5 ---------------------------------------------------------------------------------------------

def bug(canvas, f):
    """Score bug: one question, and this is the fifth answer."""
    p = out(f, 34, 48, 5)
    if p <= 0:
        return
    size = 40
    x, y, h = 64, 60, 64
    ink = lambda color: sk.Paint(AntiAlias=True, Color=color)  # noqa: E731
    cells = (("QUESTION", 206, 0xFFF4F7FC, 0xFF0B1a38), ("1", 60, 0xFF007BFF, 0xFFFFFFFF),
             ("ANSWERS", 190, 0xFFF4F7FC, 0xFF0B1a38), (None, 60, 0xFFFFE066, 0xFF0B1a38))
    total = sum(c[1] for c in cells)
    slant = sk.Matrix.MakeAll(1, -0.18, 0, 0, 1, 0, 0, 0, 1)
    canvas.save()
    canvas.translate(x + 14, y)
    canvas.concat(slant)
    canvas.clipRect(sk.Rect.MakeWH(total * p, h))
    at = 0
    for text, width, fill, color in cells:
        canvas.drawRect(sk.Rect.MakeXYWH(at, 0, width + 0.5, h), ink(fill))
        if text:
            run = lt.shape(CONDENSED, text, tracking=0.03).place(size, at + width / 2, h / 2, align=0.5, center_ink=True)
            canvas.drawPath(run.path, ink(color))
        else:
            turn = out(f, 81, 93, 4)
            canvas.save()
            canvas.clipRect(sk.Rect.MakeXYWH(at, 0, width, h))
            for digit, offset in (("4", -h * turn), ("5", h * (1 - turn))):
                run = lt.shape(CONDENSED, digit).place(size, at + width / 2, h / 2 + offset, align=0.5, center_ink=True)
                canvas.drawPath(run.path, ink(color))
            canvas.restore()
            pulse = (1 - out(f, 81, 105, 2)) if f >= 81 else 0
            if pulse > 0:
                glow = ink(0xFFFFFFFF)
                glow.setAlphaf(pulse * 0.75)
                canvas.drawRect(sk.Rect.MakeXYWH(at, 0, width, h), glow)
        at += width
    canvas.restore()


def stripes(canvas, t, way):
    """Broadcast wipe: five slanted bars cross in about ten frames."""
    for k, (color, width) in enumerate(((0xFF007BFF, 210), (0xFFFFFFFF, 34), (0xFFFFE066, 90), (0xFF0A2A66, 260), (0xFF007BFF, 60))):
        p = (t - k * 0.9) / 11
        if not 0 < p < 1:
            continue
        x = mix(-700, 2620, p) if way > 0 else mix(2620, -700, p)
        path = sk.Path()
        path.moveTo(x, 1080)
        path.lineTo(x + 250, 0)
        path.lineTo(x + 250 + width, 0)
        path.lineTo(x + width, 1080)
        path.close()
        canvas.drawPath(path, sk.Paint(AntiAlias=True, Color=color))


def wipe(f):
    if not (15 <= f <= 32 or 42 <= f <= 59):
        return None
    total = 0
    n = 10
    for j in range(n):
        s = f + 0.5 * ((j + 0.5) / n - 0.5)

        def draw(canvas, s=s):
            stripes(canvas, s - 16, 1)
            stripes(canvas, s - 43, -1)
        total = total + layer(draw)
    return total / n


def arena(f, clean=False):
    x = plate("arena", f) * 1.12
    light = np.maximum(x - 2.0, 0).clip(0, 18)
    x = x + rays(light, (960, 900), 0.060) * np.array([0.72, 0.87, 1.0], "f4")
    x = grade.bloom(x, threshold=1.1, gain=0.085, radii=(5, 26, 90), tint=(0.82, 0.92, 1.0))
    # Streaks: a thin horizontal smear of the brightest pixels.
    hot = cv2.resize(np.minimum(np.maximum(x - 1.6, 0), 6), (480, 270), interpolation=cv2.INTER_AREA)
    smear = cv2.GaussianBlur(hot, (0, 0), sigmaX=42, sigmaY=0.7)
    x = x + cv2.resize(smear, (1920, 1080)) * np.array([0.35, 0.65, 1.0], "f4") * 0.24
    shake = sum(math.exp(-(f - h) / 4) for h in (tl.BEAT, tl.BEAT * 2) if f >= h)
    x = grade.fringe(x, 0.0008 + 0.0042 * shake)
    x = x * grade.vignette(x.shape, 0.38)
    x = grade.filmic(x, white=9, shoulder=0.70)
    y = grade.encode(x)
    y = np.clip((y - 0.5) * 1.06 + 0.5, 0, 1) + grade.grain(y.shape, f, 0.008, seed=5)
    if clean:
        return y
    top = wipe(f)
    if top is not None:
        y = over(y, top)
    if f >= 34:
        y = over(y, layer(lambda c: bug(c, f)))
    if f < 12:
        w = (1 - f / 12) ** 2.2
        y = y + (1 - y) * w * (0.55 + 0.45 * np.exp(-np.hypot(XX - 960, YY - 470) / 500))[:, :, None]
    for h in (tl.BEAT, tl.BEAT * 2):
        if h <= f < h + 5:
            y = y + (1 - y) * 0.22 * (1 - (f - h) / 5)
    return y


# 6 ---------------------------------------------------------------------------------------------

_mark = None


def question_mark():
    global _mark
    if _mark is None:
        placed = lt.shape(str(paths.FONTS / "BarlowCondensed-Black.ttf"), "?").place(1240, 960, 975, align=0.5)
        parts, pen = [], None
        for verb, pts in placed.path:
            if verb == sk.Path.kMove_Verb:
                pen = sk.Path()
                parts.append(pen)
            points = [(q.x(), q.y()) for q in pts]
            if verb == sk.Path.kMove_Verb:
                pen.moveTo(*points[0])
            elif verb == sk.Path.kLine_Verb:
                pen.lineTo(*points[1])
            elif verb == sk.Path.kQuad_Verb:
                pen.quadTo(*points[1], *points[2])
            elif verb == sk.Path.kCubic_Verb:
                pen.cubicTo(*points[1], *points[2], *points[3])
            elif verb == sk.Path.kClose_Verb:
                pen.close()
        dot = max(parts, key=lambda p: p.computeTightBounds().bottom())
        b = dot.computeTightBounds()
        _mark = placed.path, ((b.left() + b.right()) / 2, (b.top() + b.bottom()) / 2, (b.right() - b.left()) / 2)
    return _mark


def strip(index, f):
    """One finished horizontal band of the finale, display-referred, full width."""
    a, b = tl.STRIPS[index], tl.STRIPS[index + 1]
    path, _ = question_mark()
    g = min(f, 161)
    if index in (0, 1, 4):
        name = ("q-thriller", "q-toy", None, None, "q-arena")[index]
        top = (0, 208, 0, 0, 733)[index]
        x = plate(name, g)
        x = x[a - top:b - top]
        full = np.zeros((1080, 1920, 3), "f4")
        full[a:b] = x
        if index == 0:
            y = grade.encode(grade.filmic(full * 1.12, white=8, shoulder=0.62))[a:b]
            return y + grade.grain((b - a, 1920), f, 0.030, seed=1)
        if index == 1:
            y = grade.encode(grade.filmic(full * 1.10, white=5, shoulder=0.80))[a:b]
            gray = (y * np.array([0.30, 0.59, 0.11], "f4")).sum(2, keepdims=True)
            return np.clip(gray + (y - gray) * 1.16, 0, 1)
        y = grade.encode(grade.filmic(full * 1.12, white=9, shoulder=0.70))[a:b]
        return np.clip((y - 0.5) * 1.06 + 0.5, 0, 1)
    if index == 2:
        def draw(canvas):
            canvas.clear(swiss.PAPER)
            swiss.grid(canvas, 60, swiss.INK, 0.20)
            canvas.drawPath(path, sk.Paint(AntiAlias=True, Color=swiss.RED))
        return layer(draw)[a:b, :, :3]
    sea = romance(g, clean=True)
    mask = layer(lambda c: c.drawPath(path, sk.Paint(AntiAlias=True, Color=0xFFFFFFFF)))[:, :, 3]
    halo = cv2.GaussianBlur(mask, (0, 0), 18)[:, :, None]
    # Slide the picture so the horizon and the sun sit inside this band.
    y = np.roll(sea, 92, axis=0)[a:b]
    m, h = mask[a:b, :, None], halo[a:b]
    y = y + (np.array([1.0, 0.86, 0.55], "f4") - y) * h * (1 - m) * 0.35
    return y * (1 - m) + PLUM * m  # a silhouette in front of the sun, like the boats


def finale(f):
    # The ball fills the lens: hold its dark last frame and shutter over it.
    base = np.zeros((1080, 1920, 3), "f4") + np.array([0.012, 0.02, 0.05], "f4")
    n = 1
    for i, lock in enumerate(tl.LOCKS):
        if f >= lock - 12:
            n = 40 if f <= lock + 1 else n
    total = np.zeros_like(base)
    bands = [strip(i, f) if f >= tl.LOCKS[i] - 13 else None for i in range(5)]
    for j in range(n):
        s = f + 0.5 * ((j + 0.5) / n - 0.5) if n > 1 else f
        y = base.copy()
        for i, lock in enumerate(tl.LOCKS):
            a, b = tl.STRIPS[i], tl.STRIPS[i + 1]
            p = min(1.0, max(0.0, (s - (lock - 12)) / 12))
            if bands[i] is None or p <= 0:
                continue
            q = 1 - (1 - p) ** 3.4
            way = 1 if i % 2 else -1
            settle = 0
            if s > lock:
                settle = 10 * math.exp(-(s - lock) / 3) * math.sin((s - lock) * 0.9)
            x = way * (1920 * (1 - q)) - way * settle
            k = int(math.floor(x))
            shifted = np.zeros_like(bands[i])
            shifted[:] = base[a:b]
            if abs(k) < 1920:
                if k >= 0:
                    shifted[:, k:] = bands[i][:, :1920 - k]
                    if k:
                        shifted[:, :k] = bands[i][:, :1] if s > lock else base[a:b, :k]
                else:
                    shifted[:, :k] = bands[i][:, -k:]
                    shifted[:, k:] = bands[i][:, -1:] if s > lock else base[a:b, k:]
            y[a:b] = shifted
        total += y
    y = total / n
    for i, lock in enumerate(tl.LOCKS):  # each lock lands with a small flash
        if lock <= f < lock + 6:
            a, b = tl.STRIPS[i], tl.STRIPS[i + 1]
            y[a:b] += (1 - y[a:b]) * 0.40 * (1 - (f - lock) / 6) ** 2
    # The dot answers last, and it is blue.
    start = tl.BEAT * 2
    if f >= start:
        _, (cx, cy, r) = question_mark()
        t = f - start
        grow = 1 + 0.30 * math.exp(-t / 7) * math.sin(min(t, 60) * 0.42 + 0.35) if t < 60 else 1
        fill = out(t + 1, 0, 9, 3)
        blue = np.array(BLUE, "f4") / 255
        wave = circle(cx, cy, r + 900 * out(t, 0, 34, 3), 3) - circle(cx, cy, r + 900 * out(t, 0, 34, 3) - 7, 3)
        y = y + (1 - y) * np.clip(wave, 0, 1) * 0.55 * (1 - out(t, 0, 34, 2))
        y = y + (blue - y) * circle(cx, cy, r * grow * 1.012, 1.6) * fill
    return y


SHOTS = [thriller, toy, poster, romance, arena, finale]


def picture(frame):
    index, f = tl.locate(frame)
    return grade.to8(SHOTS[index](f), frame)


def _measure_ball():
    """The toy ball's screen circle per frame, from the red pixels near its known path."""
    table = np.zeros((162, 3))
    cx, cy, r = tl.LINK["swiss"]
    for f in range(150, 162):
        x = plate("toy", f)
        red = (x[:, :, 0] > 0.10) & (x[:, :, 1] < x[:, :, 0] * 0.42) & (x[:, :, 2] < x[:, :, 0] * 0.42)
        n, _, stats, middle = cv2.connectedComponentsWithStats(red.astype("u1"))
        best = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        left, top, w, h, _ = stats[best]
        table[f] = left + w / 2, top + h / 2, max(w, h) / 2 - 1
    np.save(paths.work("01") / "toy_ball.npy", table)
    return table


def _run(job):
    cv2.setNumThreads(1)
    frames, folder = job
    for frame in frames:
        target = folder / f"{frame:04d}.png"
        cv2.imwrite(str(target), picture(frame)[:, :, ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1])
    return len(frames)


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("--start", type=int, default=0)
    arg.add_argument("--stop", type=int, default=tl.TOTAL)
    arg.add_argument("--step", type=int, default=1)
    arg.add_argument("--frames", default="")
    arg.add_argument("--jobs", type=int, default=5)
    arg.add_argument("--name", default="picture")
    a = arg.parse_args()
    folder = paths.work("01") / a.name
    folder.mkdir(exist_ok=True)
    todo = [int(v) for v in a.frames.split(",")] if a.frames else list(range(a.start, a.stop, a.step))
    if any(tl.SHOT + 155 <= f < tl.SHOT * 2 for f in todo):
        _measure_ball()
        for s in _streams.values():
            s.pipe.kill()
        _streams.clear()
    size = max(1, min(27, math.ceil(len(todo) / a.jobs)))
    jobs = [(todo[i:i + size], folder) for i in range(0, len(todo), size)]
    with Pool(a.jobs) as pool:
        done = sum(pool.imap_unordered(_run, jobs))
    print(done, "frames")

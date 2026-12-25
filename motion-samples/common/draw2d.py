"""Shared base for films drawn on the CPU.

A film is NN-name/movie.py with W, H, FPS, FRAMES, frame(f) -> RGB and sound() -> stereo mix.
frame may return float 0..1 or uint8. run.py renders, checks and delivers it.
"""

import math

import cv2
import numpy as np
import skia as sk

import grade
import paths
from lettering_fix import lt

F = paths.FONTS


def clamp(x, a=0.0, b=1.0):
    return min(b, max(a, x))


def phase(t, a, b):
    return clamp((t - a) / (b - a)) if b != a else float(t >= a)


def mix(a, b, p):
    return a + (b - a) * p


def smooth(t, a=0.0, b=1.0):
    x = phase(t, a, b)
    return x * x * x * (x * (x * 6 - 15) + 10)


def out(t, a=0.0, b=1.0, power=4):
    return 1 - (1 - phase(t, a, b)) ** power


def into(t, a=0.0, b=1.0, power=3):
    return phase(t, a, b) ** power


def spring(t, start, period=20, decay=9.0, lag=0.0):
    """0 to 1 with overshoot, in frames. decay is the time constant of the wobble."""
    t = t - start
    if t <= 0:
        return 0.0
    w = 2 * math.pi / period
    return 1 - math.exp(-t / decay) * (math.cos(w * t) + math.sin(w * t) / (w * decay) - lag)


class Track:
    """Keyframes: (frame, value, ease into this key). Eases: io, in, out, snap, line, hold."""

    EASE = {"io": lambda p: p * p * (3 - 2 * p), "in": lambda p: p * p, "out": lambda p: 1 - (1 - p) ** 2,
            "snap": lambda p: 1 - (1 - p) ** 4, "line": lambda p: p, "hold": lambda p: 0.0}

    def __init__(self, *keys):
        self.keys = keys

    def __call__(self, t):
        if t <= self.keys[0][0]:
            return self.keys[0][1]
        for (t0, a, *_), (t1, b, *ease) in zip(self.keys, self.keys[1:]):
            if t < t1:
                return a + (b - a) * self.EASE[ease[0] if ease else "io"]((t - t0) / (t1 - t0))
        return self.keys[-1][1]


def rgb(color):
    """'#RRGGBB' to a Skia integer."""
    return 0xFF000000 | int(color.lstrip("#"), 16)


def paint(color, alpha=1.0, stroke=None, cap=sk.Paint.kRound_Cap, join=sk.Paint.kRound_Join):
    p = sk.Paint(AntiAlias=True, Color=rgb(color) if isinstance(color, str) else color)
    if alpha != 1.0:
        p.setAlphaf(clamp(alpha))
    if stroke is not None:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(cap)
        p.setStrokeJoin(join)
    return p


def rect(x, y, w, h):
    return sk.Rect.MakeXYWH(x, y, w, h)


def rounded(canvas, x, y, w, h, r, p):
    canvas.drawRoundRect(rect(x, y, w, h), r, r, p)


_lines = {}


def text(font, words, size, x, y, *, align=0.0, tracking=0.0, center=False, axes=None):
    """Placed line of type. x, y is the baseline start, or the ink center with center=True."""
    key = (str(font), words, tracking, tuple(sorted((axes or {}).items())))
    if key not in _lines:
        _lines[key] = lt.shape(str(F / font) if "/" not in str(font) else str(font), words, tracking=tracking, axes=axes)
    return _lines[key].place(size, x, y, align=align, center_ink=center)


class Surface:
    """Reusable raster. draw(fn) returns premultiplied RGBA float32."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.data = np.zeros((h, w, 4), "u1")

    def draw(self, fn, clear=0):
        self.data[:] = 0
        info = sk.ImageInfo.Make(self.w, self.h, sk.kRGBA_8888_ColorType, sk.kPremul_AlphaType)
        surface = sk.Surface.MakeRasterDirect(info, self.data)
        canvas = surface.getCanvas()
        if clear:
            canvas.clear(clear)
        fn(canvas)
        del canvas, surface
        return self.data.astype("f4") / 255


def exposed(draw, f, samples, shutter=0.5):
    """Average draw(t) across a centered shutter."""
    if samples <= 1:
        return draw(f)
    total = 0
    for j in range(samples):
        total = total + draw(f + shutter * ((j + 0.5) / samples - 0.5))
    return total / samples


def over(base, top):
    return base * (1 - top[:, :, 3:]) + top[:, :, :3]


def blur(x, sigma):
    """Gaussian blur; wide ones run on a smaller copy."""
    if sigma <= 0:
        return x
    k = 1
    while sigma / k > 6:
        k *= 2
    h, w = x.shape[:2]
    if k > 1:
        small = cv2.resize(x, (max(1, w // k), max(1, h // k)), interpolation=cv2.INTER_AREA)
        return cv2.resize(cv2.GaussianBlur(small, (0, 0), sigma / k), (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(x, (0, 0), sigma)


def grain(y, f, amount, seed=0, size=1.4):
    return y + grade.grain(y.shape, f, amount, seed=seed, size=size)


def path_at(meter, distance):
    """Point on the current contour of a PathMeasure."""
    where = meter.getPosTan(distance)
    point = where[1] if isinstance(where[0], bool) else where[0]
    return point.x(), point.y()


def path_sample(path, step=2.0):
    """Points along a Skia path as (n, 2)."""
    points = []
    meter = sk.PathMeasure(path, False, 1.0)
    while True:
        length = meter.getLength()
        n = max(2, int(length / step))
        for i in range(n + 1):
            points.append(path_at(meter, length * i / n))
        if not meter.nextContour():
            break
    return np.array(points)

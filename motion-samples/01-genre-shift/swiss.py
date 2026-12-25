"""Scene 3, Swiss poster. Two inks, one grid, nothing drifts. Skia, frames 0-162."""

import math

import numpy as np
import skia as sk

import paths
from lettering_fix import lt

PAPER, RED, INK = 0xFFF3EFE6, 0xFFE5261F, 0xFF141312
BLACK = str(paths.FONTS / "Barlow-Black.ttf")
BEAT = 27
MARGIN = 64
SIZE = 430
LINE1, LINE2 = 500, 846


def phase(t, a, b):
    return min(1.0, max(0.0, (t - a) / (b - a)))


def snap(t, a, length=10):
    """A mechanical move: leaves at once, arrives dead still."""
    return 1 - (1 - phase(t, a, a + length)) ** 5


def mix(a, b, p):
    return a + (b - a) * p


def fit(text, width, tracking):
    line = lt.shape(BLACK, text, tracking=tracking)
    probe = line.place(100, 0, 0)
    l, _, r, _ = probe.ink
    return line, width * 100 / (r - l), l / 100


TRACK = -0.028
WIDTH = 1920 - MARGIN * 2
_q, Q_SIZE, Q_LEFT = fit("question.", WIDTH, TRACK)
_d, D_SIZE, D_LEFT = fit("different", WIDTH, TRACK)
_s = lt.shape(BLACK, "same", tracking=TRACK)
_a = lt.shape(BLACK, "answers.", tracking=TRACK)
SAME = _s.place(Q_SIZE, MARGIN - Q_LEFT * Q_SIZE * 0.6, LINE1)
QUESTION = _q.place(Q_SIZE, MARGIN - Q_LEFT * Q_SIZE, LINE2)
DIFFERENT = _d.place(D_SIZE, MARGIN - D_LEFT * D_SIZE, LINE1)
ANSWERS = _a.place(D_SIZE, MARGIN - D_LEFT * D_SIZE, LINE2)


def _dot(placed):
    x0, y0, x1, y1 = placed.clusters[-1].ink
    return (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2


STOP = _dot(QUESTION)


def paint(color, **kw):
    return sk.Paint(AntiAlias=True, Color=color, **kw)


def grid(canvas, t, color, strength):
    """Eight columns and four rows, drawn like a layout sheet."""
    pen = paint(color, Style=sk.Paint.kStroke_Style, StrokeWidth=1.5)
    pen.setAlphaf(strength)
    column = WIDTH / 8
    for i in range(9):
        p = snap(t, i * 1.2, 14)
        x = MARGIN + i * column
        canvas.drawLine(x, 0, x, 1080 * p, pen)
    for j, y in enumerate((LINE1 - 346, LINE1, LINE2)):
        p = snap(t, 3 + j * 2, 16)
        canvas.drawLine(0, y, 1920 * p, y, pen)


# Letters of "different" each enter their own cell from their own side.
SIDES = [(0, 1), (-1, 0), (0, -1), (1, 0), (0, 1), (0, -1), (-1, 0), (0, 1), (0, -1)]
# Five slices of "answers.": the grid column each one holds before they agree.
VISITS = [[1.0, 0], [-0.5, 0], [1.5, 0], [-1.0, 0], [0.5, 0]]


def ring(canvas, t):
    """Quarter rings step ninety degrees on the beat."""
    turn = sum(snap(t, BEAT * k, 12) for k in (2, 3, 4)) * 90
    grow = snap(t, 57, 14)
    if grow <= 0:
        return
    cx, cy = 1920 - MARGIN - WIDTH / 8 * 1.5, LINE1 - 40
    for radius, width, start, sweep, way in ((455, 118, 0, 90, 1), (298, 96, 150, 120, -1), (160, 82, 30, 210, 1)):
        pen = paint(INK, Style=sk.Paint.kStroke_Style, StrokeWidth=width)
        r = radius * grow
        canvas.drawArc(sk.Rect.MakeLTRB(cx - r, cy - r, cx + r, cy + r), start + turn * way, sweep * grow, False, pen)


def draw(canvas, t):
    """t is a float frame inside the shot."""
    canvas.clear(PAPER)
    tilt = snap(t, BEAT * 4, 16)
    canvas.save()
    canvas.translate(960, 540)
    canvas.rotate(-14 * tilt)
    canvas.scale(1 - 0.10 * tilt, 1 - 0.10 * tilt)
    canvas.translate(-960, -540)
    close = phase(t, 137, 157)
    close = close * close * close * (close * (close * 6 - 15) + 10)
    grid(canvas, t, INK, 0.20 * (1 - close))

    # Page one: same question.
    if t < 66:
        # The ball becomes the full stop.
        p = snap(t, BEAT, 13)
        x, y, r = mix(1240, STOP[0], p), mix(540, STOP[1], p), mix(330, STOP[2], p)
        canvas.drawCircle(x, y, r, paint(RED))
        for run, start in ((SAME, 2), (QUESTION, 12)):
            for k, piece in enumerate(run.clusters):
                if run is QUESTION and k == len(run.clusters) - 1:
                    continue
                p = snap(t, start + k * 1.3, 11)
                l, top, r, bottom = run.ink
                canvas.save()
                canvas.clipRect(sk.Rect.MakeLTRB(-400, run.baseline - 372, 2400, run.baseline + 118))
                canvas.translate(0, (1 - p) * 480)
                canvas.drawPath(piece.path, paint(INK))
                canvas.restore()
    canvas.restore()

    # Page two: the full stop floods the sheet. Its type is bare paper.
    flood = snap(t, BEAT * 2, 15)
    if flood <= 0:
        return
    if close > 0:
        x, y, r = mix(960, 960, close), mix(540, 430, close), mix(1180, 150, close)
    else:
        x, y, r = STOP[0], STOP[1], STOP[2] + (2200 - STOP[2]) * flood
    canvas.save()
    window = sk.Path()
    window.addCircle(x, y, r)
    canvas.clipPath(window, True)
    canvas.clear(RED)
    canvas.translate(960, 540)
    canvas.rotate(-14 * tilt)
    canvas.scale(1 - 0.10 * tilt, 1 - 0.10 * tilt)
    canvas.translate(-960, -540)
    canvas.translate(-2300 * phase(t, 136, 154) ** 2.6, 0)
    grid(canvas, 60, INK, 0.20)
    ring(canvas, t)
    sheet = paint(PAPER)
    for k, piece in enumerate(DIFFERENT.clusters):
        p = snap(t, 57 + k * 1.5, 11)
        if p <= 0:
            continue
        l, top, r_, bottom = piece.ink
        cell = sk.Rect.MakeLTRB(l - 6, LINE1 - 372, r_ + 6, LINE1 + 8)
        dx, dy = SIDES[k]
        canvas.save()
        canvas.clipRect(cell)
        canvas.translate(dx * cell.width() * (1 - p), dy * cell.height() * (1 - p))
        canvas.drawPath(piece.path, sheet)
        canvas.restore()
    if t >= BEAT * 3 - 1:
        l, top, r_, bottom = ANSWERS.ink
        height = (bottom + 4 - (top - 4)) / 5
        column = WIDTH / 8
        for i, visits in enumerate(VISITS):
            x = 9.0 * (-1 if i % 2 else 1)
            for k, target in enumerate(visits):
                x = mix(x, target, snap(t, BEAT * 3 - 3 + (BEAT / 2) * k + i * 0.8 * (k == 0), 9))
            canvas.save()
            y0 = top - 4 + i * height
            canvas.clipRect(sk.Rect.MakeLTRB(-900, y0, 2900, y0 + height + (0.6 if i < 4 else 0)))
            canvas.translate(x * column, 0)
            canvas.drawPath(ANSWERS.path, sheet)
            canvas.restore()
    canvas.restore()


_buffer = None


def frame(t):
    """Display-referred float RGB."""
    global _buffer
    if _buffer is None:
        _buffer = np.zeros((1080, 1920, 4), "u1")
    surface = sk.Surface.MakeRasterDirect(sk.ImageInfo.Make(1920, 1080, sk.kRGBA_8888_ColorType, sk.kPremul_AlphaType), _buffer)
    draw(surface.getCanvas(), t)
    surface.flushAndSubmit() if hasattr(surface, "flushAndSubmit") else None
    return _buffer[:, :, :3].astype("f4") / 255


def exposed(f, samples=None, shutter=0.5):
    """Average a half-open shutter so fast snaps smear instead of strobing."""
    if samples is None:
        fast = any(a <= f <= b for a, b in ((0, 5), (26, 33), (53, 63), (76, 88), (91, 101), (107, 114), (138, 156)))
        samples = 28 if fast else 6
    if samples == 1:
        return frame(f)
    total = np.zeros((1080, 1920, 3), "f4")
    first = 0.0 if f == 0 else -0.5
    for j in range(samples):
        total += frame(f + shutter * ((j + 0.5) / samples + first))
    return total / samples

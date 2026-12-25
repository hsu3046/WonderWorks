"""09 Endless zoom. Six drawings, each hidden inside the one before; the last holds the first.

Every scene is drawn in a 1920x1080 space with a doorway of exactly 1/ZOOM at its center.
Everything is vector, so each level stays sharp from one pixel to a full screen.
"""

import math

import numpy as np
import skia as sk

import draw2d as fm
import grade
import synth as s
from draw2d import mix, paint, rgb

W, H, FPS, FRAMES = 1920, 1080, 60, 840
ZOOM, STAY = 14.0, 140  # scale between levels, frames per level
CRF = 20  # printed dots and grain cost a lot; compared with the source, nothing visible is lost
MARKS = [k * STAY for k in range(6)]
TURN = 2 * math.pi / FRAMES
CX, CY = W / 2, H / 2

INK, CREAM, CORAL, AMBER, BLUE = "#0A0E2C", "#FBF5E9", "#FF6B57", "#FFC35B", "#007BFF"


def linear(x0, y0, x1, y1, *stops):
    return sk.GradientShader.MakeLinear([sk.Point(x0, y0), sk.Point(x1, y1)], [rgb(c) for c, _ in stops], [p for _, p in stops])


def radial(x, y, r, *stops):
    colors = [sk.ColorSetARGB(round(a * 255), *_split(c)) for c, a, _ in stops]
    return sk.GradientShader.MakeRadial(sk.Point(x, y), r, colors, [p for _, _, p in stops])


def _split(color):
    v = int(color.lstrip("#"), 16)
    return v >> 16, v >> 8 & 255, v & 255


def shaded(shader):
    return sk.Paint(AntiAlias=True, Shader=shader)


def glow(c, x, y, r, color, alpha):
    c.drawCircle(x, y, r, shaded(radial(x, y, r, (color, alpha, 0), (color, alpha * 0.35, 0.4), (color, 0, 1))))


def beat(t, turns, shift=0.0):
    """Wave that closes over the loop."""
    return 0.5 + 0.5 * math.sin(t * TURN * turns + shift)


def poly(points, closed=True):
    path = sk.Path()
    path.moveTo(*points[0])
    for p in points[1:]:
        path.lineTo(*p)
    if closed:
        path.close()
    return path


def blob(cx, cy, r, seed, rough=0.25, n=14, flat=1.0):
    rng = np.random.default_rng(seed)
    radii = r * (1 + rough * rng.uniform(-1, 1, n))
    pts = [(cx + math.cos(k / n * math.tau) * radii[k], cy + math.sin(k / n * math.tau) * radii[k] * flat) for k in range(n)]
    path = sk.Path()
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)  # noqa: E731
    path.moveTo(*mid(pts[-1], pts[0]))
    for k in range(n):
        path.quadTo(*pts[k], *mid(pts[k], pts[(k + 1) % n]))
    path.close()
    return path


# 0 Space ---------------------------------------------------------------------------------------

_stars = np.random.default_rng(11).uniform(0, 1, (520, 5))


def space(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-2600, -1900, 4500, 3000), paint("#060820"))
    c.drawCircle(500, 200, 1500, shaded(radial(500, 200, 1500, ("#3B2A8F", 0.75, 0), ("#1A1E63", 0.45, 0.5), ("#060820", 0, 1))))
    c.drawCircle(1700, 120, 900, shaded(radial(1700, 120, 900, ("#A53A7C", 0.42, 0), ("#A53A7C", 0, 1))))
    for k, (u, v, size, hue, seed) in enumerate(_stars):
        x, y = u * 3400 - 740, v * 2300 - 700
        r = 1.2 + 3.4 * size ** 5
        a = 0.35 + 0.65 * beat(t, 2 + int(seed * 7), seed * 40)
        c.drawCircle(x, y, r, paint("#FFE9CF" if hue > 0.7 else "#DCE6FF", a))
        if size > 0.95:
            p = paint("#FFFFFF", a * 0.8, 1.6)
            c.drawLine(x - r * 5, y, x + r * 5, y, p)
            c.drawLine(x, y - r * 5, x, y + r * 5, p)
    # Ringed neighbor.
    c.save()
    c.translate(330, 262)
    c.rotate(-18)
    ring = lambda a, b: c.drawArc(sk.Rect.MakeLTRB(-245, -62, 245, 62), a, b, False, paint("#FFC9A3", 0.9, 15))  # noqa: E731
    ring(180, 180)
    c.drawCircle(0, 0, 122, shaded(linear(-120, -120, 110, 110, ("#FF8E6B", 0), ("#D6457C", 0.55), ("#4A2069", 1))))
    c.save()
    disc = sk.Path()
    disc.addCircle(0, 0, 122)
    c.clipPath(disc, True)
    for y, h, a in ((-58, 16, 0.25), (-14, 26, 0.2), (40, 14, 0.22)):
        c.drawRect(fm.rect(-130, y, 260, h), paint("#FFF1DA", a))
    c.restore()
    ring(0, 180)
    c.restore()
    # Home. The center of the frame is its night side.
    px, py, r = 1040, 800, 640
    c.drawCircle(px, py, r + 130, shaded(radial(px, py, r + 130, ("#4FA8FF", 0.0, 0), ("#4FA8FF", 0.0, (r - 8) / (r + 130)), ("#4FA8FF", 0.55, (r + 2) / (r + 130)), ("#4FA8FF", 0, 1))))
    c.save()
    globe = sk.Path()
    globe.addCircle(px, py, r)
    c.clipPath(globe, True)
    c.drawPaint(shaded(linear(px - 600, py - 500, px + 560, py + 400, ("#0C1F6B", 0), ("#0F3CA8", 0.5), ("#38A8F5", 1))))
    for x, y, size, seed, flat in ((930, 560, 330, 3, 0.62), (1430, 830, 240, 5, 1.25), (640, 960, 170, 8, 0.8), (1130, 1010, 150, 9, 0.7), (1270, 410, 110, 12, 0.5)):
        c.drawPath(blob(x, y, size, seed, 0.28, 16, flat), shaded(linear(px - 600, py - 500, px + 560, py + 400, ("#123C66", 0), ("#1B7A6E", 0.55), ("#8FE0A0", 1))))
    for k in range(7):  # clouds
        y = 380 + k * 118
        x = 620 + (k * 271 % 760) + 60 * math.sin(t * TURN + k)
        w = 220 + k * 37 % 160
        c.drawRoundRect(fm.rect(x, y, w, 20), 10, 10, paint("#FFFFFF", 0.20 + 0.1 * (k % 2)))
        c.drawRoundRect(fm.rect(x + 70, y + 26, w * 0.6, 16), 8, 8, paint("#FFFFFF", 0.14))
    night = sk.Paint(AntiAlias=True, Shader=sk.GradientShader.MakeLinear(
        [sk.Point(px - 520, py - 520), sk.Point(px + 330, py + 260)],
        [sk.ColorSetARGB(225, 5, 7, 32), sk.ColorSetARGB(150, 5, 9, 44), sk.ColorSetARGB(0, 5, 9, 44)], [0, 0.5, 1]))
    c.drawPaint(night)
    rng = np.random.default_rng(21)
    for k in range(230):  # city lights thicken toward the center
        a, d = rng.uniform(0, math.tau), abs(rng.normal(0, 1)) ** 1.4 * 150
        x, y = CX + math.cos(a) * d * 1.35, CY + math.sin(a) * d * 0.72
        if math.hypot(x - 930, (y - 560) / 0.62) < 290:
            c.drawCircle(x, y, 1.4 + 1.6 * rng.uniform(), paint("#FFD27A", 0.35 + 0.6 * beat(t, 3 + k % 4, k)))
    c.restore()
    glow(c, CX, CY, 190, "#FFB45B", 0.55)


# 1 City ----------------------------------------------------------------------------------------

def _towers(seed, base, low, high, wide, gap=0):
    rng = np.random.default_rng(seed)
    x, made = -1500, []
    while x < 3450:
        w = rng.uniform(*wide)
        made.append((x, w - gap, base - rng.uniform(low, high), int(rng.integers(0, 4)), int(rng.integers(0, 1 << 30))))
        x += w
    return made


_far, _mid = _towers(31, 1500, 720, 1130, (90, 190)), _towers(32, 1600, 700, 1080, (130, 260), 14)
PORT_W, PORT_H = W / ZOOM, H / ZOOM


def city(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-2600, -1900, 4500, 3000), shaded(linear(0, -500, 0, 1100, ("#0B0F38", 0), ("#33257F", 0.45), ("#B4457F", 0.75), ("#FF8A66", 1))))
    for k, (u, v, size, hue, seed) in enumerate(_stars[:260]):
        c.drawCircle(u * 4400 - 1240, v * 1000 - 760, 1.4 + 2 * size ** 4, paint("#FFFFFF", (0.25 + 0.6 * beat(t, 3, seed * 30)) * (1 - v * 0.7)))
    c.drawCircle(1500, 205, 330, shaded(radial(1500, 205, 330, ("#FFE2B8", 0.35, 0), ("#FFE2B8", 0, 1))))
    c.drawCircle(1500, 205, 104, paint("#FFE9CC"))
    c.drawCircle(1470, 180, 18, paint("#F5CFA8", 0.7))
    c.drawCircle(1532, 236, 27, paint("#F5CFA8", 0.6))
    for x, w, y, roof, seed in _far:
        c.drawRect(sk.Rect.MakeLTRB(x, y, x + w + 1, 2400), paint("#4A2D86"))
        rng = np.random.default_rng(seed)
        for _ in range(9):
            wx, wy = x + 12 + rng.uniform() * (w - 30), y + 20 + rng.uniform() * 600
            c.drawRect(fm.rect(wx, wy, 9, 13), paint("#FFB37A", 0.55))
    for x, w, y, roof, seed in _mid:
        if x + w > 640 and x < 1280:
            continue
        body = paint("#20205E")
        c.drawRect(sk.Rect.MakeLTRB(x, y, x + w, 2400), body)
        if roof == 1:
            c.drawPath(poly([(x, y), (x + w / 2, y - 70), (x + w, y)]), body)
        elif roof == 2:
            c.drawRect(fm.rect(x + w * 0.3, y - 46, w * 0.4, 50), body)
            c.drawLine(x + w / 2, y - 46, x + w / 2, y - 150, paint("#20205E", 1, 6))
            c.drawCircle(x + w / 2, y - 152, 7, paint(CORAL, 0.25 + 0.75 * (beat(t, 14, seed % 7) > 0.5)))
        rng = np.random.default_rng(seed)
        columns = max(2, int(w // 40))
        step = (w - 20) / columns
        for row in range(24):
            for col in range(columns):
                lit = rng.uniform()
                on = lit > 0.55
                color = "#FFC977" if lit > 0.62 else "#7D6BE0"
                if on:
                    flick = 1.0 if lit < 0.93 else 0.35 + 0.65 * (beat(t, 5, lit * 90) > 0.35)
                    c.drawRect(fm.rect(x + 12 + col * step, y + 26 + row * 50, step - 13, 29), paint(color, 0.92 * flick))
                else:
                    c.drawRect(fm.rect(x + 12 + col * step, y + 26 + row * 50, step - 13, 29), paint("#14143F"))
    # Elevated train.
    tx = mix(-900, 2900, (t * 3 / FRAMES) % 1)
    c.drawRect(fm.rect(-1600, 962, 5200, 16), paint("#0D0F33"))
    for x in range(-1500, 3500, 260):
        c.drawRect(fm.rect(x, 970, 22, 900), paint("#0D0F33"))
    c.drawRoundRect(fm.rect(tx, 900, 620, 60), 18, 18, paint("#F4F0FF"))
    for k in range(9):
        c.drawRoundRect(fm.rect(tx + 24 + k * 65, 914, 46, 24), 5, 5, paint("#FFC977"))
    glow(c, tx + 620, 930, 150, "#FFE9CC", 0.7)
    # Our house. Its middle window is the way in.
    left, top = CX - PORT_W * 1.5 - 72, CY - PORT_H * 2.5 - 118
    width = PORT_W * 3 + 144
    c.drawRect(fm.rect(left, top, width, 2200), shaded(linear(left, 0, left + width, 0, ("#1A2A6C", 0), ("#24388A", 0.5), ("#141F55", 1))))
    c.drawRect(fm.rect(left - 18, top - 24, width + 36, 34), paint("#2F47A8"))
    c.drawRect(fm.rect(left + 70, top - 110, 84, 90), paint("#141F55"))
    for k in range(3):  # smoke
        p = ((t * 4 / FRAMES) + k / 3) % 1
        c.drawCircle(left + 112 + 60 * p + 14 * math.sin(p * 9), top - 124 - 190 * p, 14 + 40 * p, paint("#B8B4F0", 0.30 * (1 - p)))
    kinds = {(-2, -1): "plant", (-2, 1): "lamp", (-1, 0): "dark", (1, -1): "people", (1, 1): "blind", (2, 0): "tv", (-1, -1): "blind", (0, 1): "plant", (0, -1): "lamp", (-1, 1): "people"}
    for row in range(-2, 9):
        for col in (-1, 0, 1):
            x, y = CX + col * (PORT_W + 36) - PORT_W / 2, CY + row * (PORT_H + 42) - PORT_H / 2
            c.drawRect(fm.rect(x - 7, y - 7, PORT_W + 14, PORT_H + 14), paint("#101848"))
            c.drawRect(fm.rect(x - 12, y + PORT_H + 5, PORT_W + 24, 9), paint("#3C57BE"))
            if row == 0 and col == 0:
                continue
            kind = kinds.get((row, col), ("dark", "lamp", "blind")[(row * 3 + col) % 3])
            wall = {"plant": "#FFC977", "lamp": "#FF9E6B", "people": "#FFD79A", "blind": "#6A5BD0", "tv": "#5BC8E8", "dark": "#1B2766"}[kind]
            level = 0.75 + 0.25 * beat(t, 23, 2) * beat(t, 17, 1) if kind == "tv" else 1
            c.save()
            c.clipRect(fm.rect(x, y, PORT_W, PORT_H), True)
            c.drawRect(fm.rect(x, y, PORT_W, PORT_H), paint(wall, level))
            if kind == "plant":
                c.drawRect(fm.rect(x + 90, y + 52, 22, 26), paint("#B4457F"))
                for a in (-50, -20, 12, 45):
                    r = math.radians(a - 90)
                    c.drawLine(x + 101, y + 54, x + 101 + 34 * math.cos(r), y + 54 + 34 * math.sin(r), paint("#1B6B58", 1, 7))
            if kind == "lamp":
                c.drawPath(poly([(x + 30, y + 34), (x + 58, y + 34), (x + 66, y + 56), (x + 22, y + 56)]), paint("#FFE9CC"))
                c.drawLine(x + 44, y + 56, x + 44, y + 80, paint("#7A2F55", 1, 4))
            if kind == "people":
                sway = 3 * math.sin(t * TURN * 14)
                for dx, h in ((46, 0), (84, 8)):
                    c.drawCircle(x + dx + sway * (1 if dx < 60 else -1), y + 34 + h, 11, paint("#5A2358"))
                    c.drawRoundRect(fm.rect(x + dx - 16 + sway * (1 if dx < 60 else -1), y + 46 + h, 32, 50), 14, 14, paint("#5A2358"))
            if kind == "blind":
                for k in range(6):
                    c.drawRect(fm.rect(x, y + 6 + k * 13, PORT_W, 4), paint("#2B2E86", 0.8))
            c.restore()
            c.drawLine(x + PORT_W / 2, y, x + PORT_W / 2, y + PORT_H, paint("#101848", 1, 3)) if kind in ("dark", "lamp") else None
    glow(c, CX, CY, 260, "#FFC977", 0.30)


# 2 Room ----------------------------------------------------------------------------------------

def room(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-60, -60, W + 60, H + 60), shaded(linear(0, 0, 0, 860, ("#0E4C55", 0), ("#177068", 1))))
    for x in range(-40, 2000, 120):  # wallpaper
        for y in range(-40, 800, 120):
            c.drawCircle(x + (y // 120 % 2) * 60, y, 7, paint("#2A8C7E", 0.55))
    c.drawRect(fm.rect(-60, 836, W + 120, 400), paint("#5B2B52"))
    c.drawRect(fm.rect(-60, 822, W + 120, 18), paint("#F3D9B8"))
    # Shelf with books.
    c.drawRect(fm.rect(120, 330, 520, 18), paint("#F3D9B8"))
    rng = np.random.default_rng(41)
    x = 140
    colors = ["#FF6B57", "#FFC35B", "#F3D9B8", "#3E7BE0", "#B4457F", "#0B3238"]
    for k in range(13):
        w, h = rng.uniform(20, 40), rng.uniform(110, 178)
        c.save()
        if k == 9:
            c.translate(x + w, 330)
            c.rotate(-13)
            c.translate(-x - w, -330)
        c.drawRect(fm.rect(x, 330 - h, w, h), paint(colors[k % 6]))
        c.drawRect(fm.rect(x, 330 - h + 18, w, 7), paint("#FFFFFF", 0.35))
        c.restore()
        x += w + (16 if k == 8 else 2)
    # Pictures: an A and a B, the same frame.
    for k, (word, color) in enumerate((("A", CORAL), ("B", AMBER))):
        px = 1240 + k * 250
        c.drawRect(fm.rect(px, 130, 200, 250), paint("#0B3238"))
        c.drawRect(fm.rect(px + 12, 142, 176, 226), paint(CREAM))
        run = fm.text("Barlow-Black.ttf", word, 190, px + 100, 255, align=0.5, center=True)
        c.drawPath(run.path, paint(color))
    # Clock: one turn per loop.
    c.drawCircle(960, 200, 74, paint(CREAM))
    c.drawCircle(960, 200, 74, paint("#0B3238", 1, 9))
    for turns, length, width in ((1, 34, 9), (12, 52, 6)):
        a = t * TURN * turns - 0.8
        c.drawLine(960, 200, 960 + math.sin(a) * length, 200 - math.cos(a) * length, paint("#0B3238", 1, width))
    # Desk.
    c.drawRect(fm.rect(60, 700, 1800, 40), paint("#F0A56B"))
    c.drawRect(fm.rect(60, 738, 1800, 12), paint("#B8653F"))
    for x in (140, 1720):
        c.drawPath(poly([(x, 750), (x + 44, 750), (x + 34, 1200), (x + 10, 1200)]), paint("#B8653F"))
    # Lamp.
    c.drawPath(poly([(330, 470), (90, 700), (740, 700)]), shaded(sk.GradientShader.MakeLinear([sk.Point(0, 470), sk.Point(0, 700)], [sk.ColorSetARGB(120, 255, 222, 150), sk.ColorSetARGB(20, 255, 222, 150)])))
    c.drawLine(480, 700, 520, 560, paint("#0B3238", 1, 12))
    c.drawLine(520, 560, 400, 440, paint("#0B3238", 1, 12))
    c.drawOval(fm.rect(430, 684, 110, 22), paint("#0B3238"))
    c.save()
    c.translate(372, 448)
    c.rotate(35)
    c.drawPath(poly([(-34, -46), (34, -46), (78, 40), (-78, 40)]), paint(CORAL))
    c.restore()
    # Mug with steam.
    c.drawRoundRect(fm.rect(640, 632, 70, 70), 10, 10, paint(AMBER))
    c.drawArc(fm.rect(690, 644, 44, 44), -90, 180, False, paint(AMBER, 1, 10))
    for k in range(2):
        path = sk.Path()
        for j in range(16):
            q = j / 15
            x, y = 662 + k * 24 + 9 * math.sin(q * 6 + t * TURN * 10 + k * 2) * q, 624 - 74 * q
            path.moveTo(x, y) if j == 0 else path.lineTo(x, y)
        c.drawPath(path, paint("#FFFFFF", 0.45, 6))
    # Cat, asleep; only its tail keeps time.
    c.drawPath(blob(1500, 664, 118, 51, 0.05, 12, 0.42), paint("#1C1236"))
    c.drawCircle(1404, 650, 48, paint("#1C1236"))
    c.drawPath(poly([(1366, 628), (1368, 578), (1400, 608)]), paint("#1C1236"))
    c.drawPath(poly([(1408, 606), (1440, 578), (1444, 626)]), paint("#1C1236"))
    for ex in (1388, 1420):
        c.drawArc(fm.rect(ex - 10, 642, 20, 14), 10, 160, False, paint("#FFC977", 1, 4))
    wag = math.sin(t * TURN * 12)
    tail = sk.Path()
    tail.moveTo(1600, 676)
    tail.cubicTo(1690, 690, 1730, 640, 1700 + 26 * wag, 566 + 12 * wag)
    c.drawPath(tail, paint("#1C1236", 1, 26))
    for k in range(3):
        p = ((t * 5 / FRAMES) + k / 3) % 1
        z = fm.text("Barlow-Bold.ttf", "z", 26 + 34 * p, 1360 - 40 * p, 566 - 150 * p, align=0.5)
        c.drawPath(z.path, paint(CREAM, 0.85 * math.sin(math.pi * p)))
    # Plant.
    for k in range(7):
        a = math.radians(-160 + k * 23 + 2.5 * math.sin(t * TURN * 3 + k))
        x1, y1 = 170 + math.cos(a) * 200, 960 + math.sin(a) * 250
        leaf = sk.Path()
        leaf.moveTo(170, 990)
        leaf.quadTo(170 + math.cos(a - 0.35) * 170, 960 + math.sin(a - 0.35) * 190, x1, y1)
        leaf.quadTo(170 + math.cos(a + 0.35) * 170, 960 + math.sin(a + 0.35) * 190, 170, 990)
        c.drawPath(leaf, paint("#2FA38B" if k % 2 else "#49C2A0"))
    c.drawPath(poly([(90, 980), (250, 980), (232, 1140), (108, 1140)]), paint(AMBER))
    # Laptop. The screen is the way in.
    w, h = PORT_W, PORT_H
    c.drawRoundRect(fm.rect(CX - w * 1.02 / 2 - 13, CY - h / 2 - 14, w * 1.02 + 26, h + 32), 9, 9, paint("#0B1230"))
    c.drawPath(poly([(CX - 92, 700), (CX + 92, 700), (CX + 66, 684), (CX - 66, 684)]), paint("#C9D3F0"))
    c.drawRect(fm.rect(CX - 8, CY + h / 2 + 16, 16, 86), paint("#C9D3F0"))
    c.drawRoundRect(fm.rect(CX - 120, 694, 240, 9), 4, 4, paint("#0B1230"))
    glow(c, CX, CY, 330, "#DDE9FF", 0.30)


# 3 Screen --------------------------------------------------------------------------------------

_line = None
_hole = None


def headline():
    """The line is placed so the open middle of the o in 'closer' sits on the exact center."""
    global _line, _hole
    if _line is None:
        size = 239  # puts the L on the text margin
        trial = fm.text("Barlow-Bold.ttf", "Look closer.", size, 0, 0, tracking=-0.012)
        l, top, r, b = trial.clusters[6].ink
        _line = fm.text("Barlow-Bold.ttf", "Look closer.", size, CX - (l + r) / 2, CY - (top + b) / 2, tracking=-0.012)
        rings, pen = [], None
        for verb, pts in _line.clusters[6].path:
            q = [(p.x(), p.y()) for p in pts]
            if verb == sk.Path.kMove_Verb:
                pen = sk.Path()
                rings.append(pen)
                pen.moveTo(*q[0])
            elif verb == sk.Path.kLine_Verb:
                pen.lineTo(*q[1])
            elif verb == sk.Path.kQuad_Verb:
                pen.quadTo(*q[1], *q[2])
            elif verb == sk.Path.kCubic_Verb:
                pen.cubicTo(*q[1], *q[2], *q[3])
            elif verb == sk.Path.kClose_Verb:
                pen.close()
        _hole = min(rings, key=lambda p: p.computeTightBounds().width())
    return _line, _hole


def screen(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-40, -40, W + 40, H + 40), paint(CREAM))
    c.drawRect(fm.rect(-40, -40, W + 80, 116), paint("#EFE6D6"))
    for k, color in enumerate((CORAL, AMBER, "#49C2A0")):
        c.drawCircle(56 + k * 44, 38, 13, paint(color))
    c.drawRoundRect(fm.rect(640, 16, 640, 44), 22, 22, paint(CREAM))
    c.drawRoundRect(fm.rect(700, 33, 250, 10), 5, 5, paint("#CFC4B2"))
    for y, w in ((190, 620), (232, 480)):
        c.drawRoundRect(fm.rect(150, y, w, 16), 8, 8, paint("#D9CFBF"))
    for k, w in enumerate((1560, 1610, 1490, 1580, 960)):
        c.drawRoundRect(fm.rect(150, 792 + k * 46, w, 16), 8, 8, paint("#D9CFBF"))
    c.drawRoundRect(fm.rect(560, 785, 420, 30), 8, 8, paint("#FFE08A"))
    c.drawRoundRect(fm.rect(560, 792, 420, 16), 8, 8, paint("#B99F63"))
    run, _ = headline()
    c.drawPath(run.path, paint(INK))
    if beat(t, 14) > 0.5:  # caret
        c.drawRoundRect(fm.rect(150 + 975, 966, 6, 40), 3, 3, paint(BLUE))


# 4 The one who looks ---------------------------------------------------------------------------

SKIN, SHADE, HAIR = "#F2A98C", "#DB866F", "#1B1B5C"


def looker(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-2600, -1900, 4500, 3000), paint(CREAM))
    c.drawCircle(960, 620, 760, paint("#FFDCA8"))
    bob = 5 * math.sin(t * TURN * 6)
    c.save()
    # Shoulders.
    body = sk.Path()
    body.moveTo(300, 1300)
    body.cubicTo(330, 1010, 560, 930, 770, 910)
    body.lineTo(1080, 910)
    body.cubicTo(1300, 930, 1560, 1010, 1600, 1300)
    body.close()
    c.drawPath(body, paint(CORAL))
    # Hair behind.
    c.drawPath(blob(900, 470, 372, 61, 0.03, 16, 1.02), paint(HAIR))
    c.drawRoundRect(fm.rect(560, 470, 690, 400), 150, 150, paint(HAIR))
    # Neck, head.
    c.drawRoundRect(fm.rect(810, 760, 210, 230), 90, 90, paint(SHADE))
    c.drawRoundRect(fm.rect(640, 210, 540, 640), 250, 270, paint(SKIN))
    c.drawCircle(660, 560, 52, paint(SHADE))
    c.drawCircle(660, 640, 17, paint(BLUE))
    # Fringe.
    fringe = sk.Path()
    fringe.moveTo(612, 470)
    fringe.cubicTo(590, 120, 1240, 60, 1230, 470)
    fringe.cubicTo(1200, 380, 1130, 340, 1040, 330)
    fringe.cubicTo(930, 420, 760, 420, 612, 470)
    c.drawPath(fringe, paint(HAIR))
    # The free eye.
    blink = max(0.05, 1 - max(0.0, 1 - abs(((t * 6 / FRAMES) % 1) - 0.5) / 0.03))
    c.save()
    c.translate(752, 548)
    c.scale(1, blink)
    c.drawOval(sk.Rect.MakeLTRB(-46, -31, 46, 31), paint("#FFFFFF"))
    c.drawCircle(9, 2, 23, paint(BLUE))
    c.drawCircle(9, 2, 11, paint("#060820"))
    c.drawCircle(3, -6, 5, paint("#FFFFFF"))
    c.restore()
    brow = sk.Path()
    brow.moveTo(700, 478)
    brow.quadTo(752, 448, 806, 480)
    c.drawPath(brow, paint(HAIR, 1, 14))
    nose = sk.Path()
    nose.moveTo(842, 560)
    nose.cubicTo(812, 640, 812, 676, 862, 672)
    c.drawPath(nose, paint(SHADE, 1, 11))
    mouth = sk.Path()
    mouth.moveTo(810, 748)
    mouth.quadTo(872, 790, 936, 744)
    c.drawPath(mouth, paint("#A83A4E", 1, 13))
    c.drawCircle(716, 676, 44, paint(CORAL, 0.30))
    c.restore()
    # The lens. Its content is the next drawing, larger than life.
    c.save()
    c.drawLine(CX + 142, CY + 150, CX + 300, CY + 318, paint("#0A0E2C", 1, 30))
    c.drawLine(CX + 230, CY + 244, CX + 420, CY + 446, paint(AMBER, 1, 56))
    c.drawLine(CX + 230, CY + 244, CX + 420, CY + 446, paint("#E09A35", 0.6, 14))
    c.restore()
    # Hand on the handle.
    arm = sk.Path()
    arm.moveTo(1640, 1320)
    arm.cubicTo(1620, 1180, 1500, 1080, 1370, 960)
    c.drawPath(arm, paint(CORAL, 1, 190))
    for k in range(4):
        c.save()
        c.translate(1232 + k * 33, 852 + k * 37 + bob * 0.2)
        c.rotate(-44)
        c.drawRoundRect(fm.rect(-30, -56, 56, 134), 28, 28, paint(SKIN if k % 2 == 0 else "#EC9E82"))
        c.restore()


def rim(c, t):
    """Lens frame, drawn after the content of the lens."""
    c.drawCircle(CX, CY, LENS + 8, paint(INK, 1, 24))
    c.drawCircle(CX, CY, LENS + 8, paint(AMBER, 1, 8))
    c.drawArc(sk.Rect.MakeLTRB(CX - LENS + 22, CY - LENS + 22, CX + LENS - 22, CY + LENS - 22), 200, 50, False, paint("#FFFFFF", 0.75, 9))


LENS = 176


# 5 Eye -----------------------------------------------------------------------------------------

_fibers = np.random.default_rng(71).uniform(0, 1, (420, 5))
PUPIL = 172


def eye(c, t):
    c.drawRect(sk.Rect.MakeLTRB(-2900, -2700, 4900, 3800), paint(SKIN))
    c.drawCircle(960, 1100, 1500, shaded(radial(960, 1100, 1500, (SHADE, 0.55, 0), (SHADE, 0, 1))))
    white = sk.Path()
    white.moveTo(-160, 600)
    white.cubicTo(260, -40, 1420, -180, 2110, 520)
    white.cubicTo(1580, 1190, 420, 1240, -160, 600)
    white.close()
    c.save()
    c.clipPath(white, True)
    c.drawPaint(paint("#FFFFFF"))
    c.drawPaint(shaded(radial(960, 540, 1180, ("#C98AA0", 0, 0), ("#C98AA0", 0.0, 0.55), ("#C98AA0", 0.55, 1))))
    R = 470
    c.drawCircle(CX, CY, R + 14, paint("#06245C"))
    c.drawCircle(CX, CY, R, shaded(radial(CX, CY, R, ("#8FE9FF", 1, 0.30), ("#1F9BFF", 1, 0.52), (BLUE, 1, 0.72), ("#0436A8", 1, 1))))
    breathe = 1 + 0.02 * math.sin(t * TURN * 6)
    for k, (a, near, far, w, tone) in enumerate(_fibers):
        ang = a * math.tau
        r0, r1 = PUPIL * (1.02 + 0.25 * near), R * (0.62 + 0.36 * far)
        bend = 0.07 * math.sin(k + t * TURN * 2)
        path = sk.Path()
        path.moveTo(CX + math.cos(ang) * r0, CY + math.sin(ang) * r0)
        path.quadTo(CX + math.cos(ang + bend) * (r0 + r1) / 2, CY + math.sin(ang + bend) * (r0 + r1) / 2, CX + math.cos(ang) * r1, CY + math.sin(ang) * r1)
        color = ("#C9F6FF", "#0B4BD0", "#FFD98A", "#042C86")[int(tone * 3.99)] if tone > 0.1 else "#FFFFFF"
        c.drawPath(path, paint(color, 0.5, 1.5 + 5 * w ** 2))
    c.drawCircle(CX, CY, R - 8, paint("#042A7C", 0.8, 26))
    for k in range(60):
        a = k / 60 * math.tau
        c.drawCircle(CX + math.cos(a) * PUPIL * 1.22 * breathe, CY + math.sin(a) * PUPIL * 1.22 * breathe, 5, paint("#FFE7AE", 0.75))
    shade = sk.Path()
    shade.moveTo(-160, 600)
    shade.cubicTo(260, -40, 1420, -180, 2110, 520)
    c.drawPath(shade, paint("#3B1D50", 0.32, 130))
    c.restore()
    lid = sk.Path()
    lid.moveTo(-200, 630)
    lid.cubicTo(250, -70, 1430, -215, 2150, 535)
    c.drawPath(lid, paint("#1B1B5C", 1, 46))
    for k in range(17):  # lashes
        q = 0.05 + k / 16 * 0.9
        x = (1 - q) ** 3 * -200 + 3 * (1 - q) ** 2 * q * 250 + 3 * (1 - q) * q * q * 1430 + q ** 3 * 2150
        y = (1 - q) ** 3 * 630 + 3 * (1 - q) ** 2 * q * -70 + 3 * (1 - q) * q * q * -215 + q ** 3 * 535
        a = math.radians(-150 + 120 * q)
        n = 190 + 60 * math.sin(k * 2.1)
        lash = sk.Path()
        lash.moveTo(x, y)
        lash.quadTo(x + math.cos(a) * n * 0.4, y + math.sin(a) * n * 0.9, x + math.cos(a) * n, y + math.sin(a) * n)
        c.drawPath(lash, paint("#1B1B5C", 1, 24))
    crease = sk.Path()
    crease.moveTo(-160, 330)
    crease.cubicTo(420, -330, 1440, -420, 2080, 260)
    c.drawPath(crease, paint(SHADE, 1, 26))
    lower = sk.Path()
    lower.moveTo(-160, 610)
    lower.cubicTo(420, 1250, 1580, 1200, 2110, 530)
    c.drawPath(lower, paint(SHADE, 1, 22))


def catch(c, t):
    """Window light on the cornea, over the pupil."""
    c.save()
    c.translate(CX - 190, CY - 215)
    c.skew(-0.12, 0.05)
    for x, y in ((0, 0), (72, 0), (0, 82), (72, 82)):
        c.drawRoundRect(fm.rect(x, y, 62, 72), 10, 10, paint("#FFFFFF", 0.92))
    c.restore()
    c.drawCircle(CX + 200, CY + 190, 26, paint("#FFFFFF", 0.7))


# Nesting ---------------------------------------------------------------------------------------

def doorway(k):
    """Clip for the content of scene k, in scene k's own space."""
    path = sk.Path()
    if k == 0:
        path.addCircle(CX, CY, 118)
    elif k in (1, 2):
        path.addRect(fm.rect(CX - PORT_W / 2, CY - PORT_H / 2, PORT_W, PORT_H))
    elif k == 3:
        return headline()[1]
    elif k == 4:
        path.addCircle(CX, CY, LENS)
    else:
        path.addCircle(CX, CY, PUPIL)
    return path


SCENES = [space, city, room, screen, looker, eye]
AFTER = {4: rim, 5: catch}


def nest(c, k, t, scale, depth):
    """Draw scene k at the current matrix, then its content inside the doorway."""
    k %= 6
    SCENES[k](c, t)
    if depth > 0 and scale * W / ZOOM > 1.5:
        c.save()
        door = doorway(k)
        soft = k == 0
        if soft:
            c.clipRect(sk.Rect.MakeLTRB(CX - 130, CY - 130, CX + 130, CY + 130), True)
            c.saveLayer(sk.Rect.MakeLTRB(CX - 130, CY - 130, CX + 130, CY + 130), None)
        else:
            c.clipPath(door, True)
        c.save()
        c.translate(CX, CY)
        c.scale(1 / ZOOM, 1 / ZOOM)
        c.translate(-CX, -CY)
        nest(c, k + 1, t, scale / ZOOM, depth - 1)
        c.restore()
        if soft:
            fade = sk.Paint(AntiAlias=True, BlendMode=sk.BlendMode.kDstIn, Shader=radial(CX, CY, 130, ("#FFFFFF", 1, 0), ("#FFFFFF", 1, 0.62), ("#FFFFFF", 0, 0.95), ("#FFFFFF", 0, 1)))
            c.drawRect(sk.Rect.MakeLTRB(CX - 131, CY - 131, CX + 131, CY + 131), fade)
            c.restore()
        c.restore()
    if k in AFTER:
        AFTER[k](c, t)


def depth_at(t):
    """Levels traveled. Slows down whenever a drawing fills the frame."""
    u = t / STAY
    return u - 0.62 * math.sin(2 * math.pi * u) / (2 * math.pi)


def draw(c, t):
    u = depth_at(t)
    level = math.floor(u + 1e-9)
    p = u - level
    roll = 5.0 * math.sin(t * TURN * 2 + 0.6)
    c.save()
    c.translate(CX, CY)
    c.rotate(roll)
    # The previous drawing still frames the picture while its doorway is wider than the screen.
    scale = ZOOM ** (p + 1)
    c.scale(scale, scale)
    c.translate(-CX, -CY)
    nest(c, level - 1, t % FRAMES, scale, 3)
    c.restore()


_surface = None


def frame(f):
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, H)
    x = fm.exposed(lambda t: _surface.draw(lambda c: draw(c, t))[:, :, :3], f, 3, 0.5)
    light = grade.decode(x)
    x = grade.encode(np.clip(light + fm.blur(np.maximum(light - 0.62, 0), 26) * 0.42, 0, 1))
    x = x * (1 - 0.16 * (1 - grade.vignette(x.shape, 1.0)))
    return fm.grain(x, f, 0.012, 9)


# Sound -----------------------------------------------------------------------------------------

def sound():
    """A rising tone that never arrives, and one small room of sound for every drawing."""
    seconds, tail = FRAMES / FPS, 4.0
    d = s.Desk(FRAMES, FPS, {"hall": s.room(3.6, 5200, 901, 0.02)}, tail=tail)
    t = s.time(seconds)
    voice = np.zeros((len(t), 2))
    for side in range(2):
        for k in range(9):  # endless glissando: every partial climbs one octave per level and a half
            u = (np.arange(len(t)) / len(t) * 4 + k) % 9
            f = 27.5 * 2 ** u
            level = np.exp(-0.5 * ((u - 4.0) / 1.55) ** 2)
            phase = s.TAU * np.cumsum(f * (1 + 0.0016 * (side * 2 - 1))) / s.SR
            voice[:, side] += np.sin(phase + k * 1.7 + side) * level * (0.75 + 0.25 * np.sin(s.TAU * 6 * t / seconds + k))
    speed = np.interp(np.arange(len(t)) / s.SR * FPS % STAY, [0, STAY / 2, STAY], [0.0, 1.0, 0.0])
    chords = [("A2", "E3", "B3", "C#4"), ("F#2", "C#3", "A3", "E4"), ("D2", "A2", "F#3", "C#4"), ("E2", "B2", "G#3", "D4"), ("C#3", "G#3", "E4", "B4"), ("D2", "A2", "F#3", "E4")]
    for k, chord in enumerate(chords):
        at = k * STAY
        for j, n in enumerate(chord):
            pad = s.strings(n, 3.4, 1.0, 1.3, 0.32, 0.25, 4, 910 + k * 4 + j)
            d.play(pad, at - 40, -19, (-0.6, 0.6, -0.2, 0.3)[j], hall=-5)
        for j, n in enumerate((chord[1], chord[2], chord[3])):
            up = f"{n[:-1]}{int(n[-1]) + 1}"
            d.play(s.bell(up, 2.0, 0.5), at + j * 17.5 - 4, -20, 0.5 * (-1) ** j, hall=-4)
        d.play(s.boom(1.4, 42, 90, 0.08, 930 + k), at, -11, 0)
        d.play(s.paint(1.9, lambda p: 420 * 2 ** (2.8 * np.sin(np.pi * p) ** 2), 0.9, lambda p: np.sin(np.pi * p) ** 2.6, 940 + k), at + 14, -29, (-0.5, 0.5) if k % 2 else (0.5, -0.5), hall=-12)
    # Details that belong to the drawings.
    for k in range(10):
        d.play(s.bell(("E6", "B6", "A6", "C#7")[k % 4], 1.2, 0.3), 6 + k * 11, -33, math.sin(k * 2.1), hall=-3)
    for k in range(14):
        d.play(s.band(s.noise(0.09, 950 + k), 200, 1400) * np.exp(-s.time(0.09) * 50), STAY + 10 + k * 9.6, -23, -0.8 + k * 0.12, hall=-14)
    for k in range(7):
        d.play(s.tick(2100 - 500 * (k % 2), 0.03, 960), STAY * 2 - 20 + k * 30, -21, 0.05, hall=-12)
    purr = s.band(s.noise(1.8, 961), 60, 260) * (0.5 + 0.5 * np.sin(s.TAU * 24 * s.time(1.8))) * np.sin(np.pi * s.time(1.8) / 1.8)
    d.play(purr, STAY * 2, -20, 0.5)
    rng = np.random.default_rng(962)
    for k in range(11):
        d.play(s.tick(1500 + rng.uniform(0, 900), 0.02, 963 + k), STAY * 3 - 42 + k * 6.2 + rng.uniform(-1, 1), -18, -0.2 + 0.05 * k, hall=-16)
    d.play(s.bell("E5", 1.6, 0.9), STAY * 4 - 2, -17, 0.2, hall=-4)
    beat_ = s.kick(0.35, 44, 80, 0.0, 24)
    for k in range(4):
        d.play(beat_, STAY * 5 - 24 + k * 36, -8, 0)
        d.play(beat_, STAY * 5 - 14 + k * 36, -13, 0)
    whole = d.dry.copy()
    for name, impulse in d.spaces.items():
        for side in range(2):
            whole[:, side] += s.signal.fftconvolve(d.sends[name][:, side], impulse[:, side])[: d.size]
    loop = whole[: d.length].copy()
    extra = whole[d.length:]
    loop[: len(extra)] += extra  # what rings past the end is heard at the start
    loop += voice[: d.length] * (0.030 + 0.035 * speed[: d.length, None])
    return s.master(loop, -17.0, end=0)

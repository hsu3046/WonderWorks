"""20 A fighting game that never existed: 288x216 pixels, no anti-aliasing, seen on a curved tube.

Everything is built from vector parts that are rasterised without smoothing and shaded like sprites:
one light edge, one dark edge, one outline.
"""

import functools
import math

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import Track, clamp, mix, out, phase

W, H, FPS, FRAMES = 1440, 1080, 60, 600
PW, PH, K = 288, 216, 5
MARKS = [0, 96, 192, 288, 384, 480, 552]
GROUND = 190
INK = (20, 11, 36)
BLUE = ((126, 205, 255), (38, 120, 240), (24, 62, 160))
RED = ((255, 150, 104), (232, 52, 54), (140, 22, 66))
STEEL = ((220, 226, 240), (134, 142, 172), (74, 78, 112))
CREAM = ((255, 255, 255), (244, 232, 206), (184, 160, 160))
GOLD = ((255, 246, 160), (255, 192, 40), (200, 108, 24))
DARK = ((74, 70, 120), (40, 34, 74), (28, 22, 52))


# Pixel tools ----------------------------------------------------------------------------------------

def mask(path, w, h):
    y = np.zeros((h, w, 4), "u1")
    with sk.Surface(y) as c:
        c.drawPath(path, sk.Paint(AntiAlias=False, Color=sk.ColorWHITE))
    return y[:, :, 3] > 127


def shift(m, dx, dy):
    r = np.zeros_like(m)
    h, w = m.shape
    r[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return r


def swell(m, n=1):
    for _ in range(n):
        m = m | shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)
    return m


def stamp(buf, path, ramp, depth=2, line=1):
    """Paint one shaded part with its outline into an RGBA buffer."""
    h, w = buf.shape[:2]
    m = mask(path, w, h)
    if line:
        buf[swell(m, line)] = (*INK, 255)
    light, mid, dark = ramp
    buf[m] = (*mid, 255)
    buf[m & ~shift(m, -depth, -depth)] = (*dark, 255)
    buf[m & ~shift(m, 1, 1) & shift(m, -depth, -depth)] = (*light, 255)


def blit(img, spr, x, y, flat=None, checker=False):
    """Copy the opaque pixels of a sprite; flat paints it in one color."""
    x, y = int(round(x)), int(round(y))
    h, w = spr.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(PW, x + w), min(PH, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    part = spr[y0 - y:y1 - y, x0 - x:x1 - x]
    m = part[:, :, 3] > 0
    if checker:
        yy, xx = np.mgrid[y0:y1, x0:x1]
        m = m & ((xx + yy) % 2 == 0)
    img[y0:y1, x0:x1][m] = flat if flat is not None else part[:, :, :3][m]


def poly(*points):
    p = sk.Path()
    p.moveTo(*points[0])
    for q in points[1:]:
        p.lineTo(*q)
    p.close()
    return p


def rr(x, y, w, h, r):
    p = sk.Path()
    p.addRoundRect(sk.Rect.MakeXYWH(x, y, w, h), r, r)
    return p


def disc(x, y, r):
    p = sk.Path()
    p.addCircle(x, y, r)
    return p


def bar(a, b, width):
    """A straight limb."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    ox, oy = -dy / n * width / 2, dx / n * width / 2
    return poly((a[0] + ox, a[1] + oy), (b[0] + ox, b[1] + oy), (b[0] - ox, b[1] - oy), (a[0] - ox, a[1] - oy))


@functools.lru_cache(None)
def small(words, size=8):
    run = fm.text("Silkscreen-Regular.ttf", words, size, 2, size + 2)
    w = int(run.clusters[-1].ink[2]) + 5
    return mask(run.path, w, size + 6)


def write(img, words, x, y, color=(255, 255, 255), align="left", size=8):
    m = small(words, size)
    x = int(x - (m.shape[1] if align == "right" else m.shape[1] // 2 if align == "center" else 0))
    for grow, tint in ((swell(m), INK), (m, color)):
        blit(img, np.dstack([np.zeros(m.shape + (3,), "u1"), grow.astype("u1") * 255]), x, y, flat=tint)


@functools.lru_cache(None)
def big(words, size, tones, scale=1.0):
    """Arcade lettering: leaning, banded, outlined twice."""
    run = fm.text("BarlowCondensed-Black.ttf", words, size * scale, 0, 0)
    p = sk.Path(run.path)
    m = sk.Matrix()
    m.setSkew(-0.2, 0)
    p.transform(m)
    b = p.computeTightBounds()
    pad = 5
    p.offset(pad - b.left(), pad - b.top())
    w, h = int(b.width()) + pad * 2 + 1, int(b.height()) + pad * 2 + 1
    face = mask(p, w, h)
    buf = np.zeros((h, w, 4), "u1")
    buf[swell(shift(face, 1, 2), 3)] = (*INK, 255)
    buf[swell(face, 2)] = (*INK, 255)
    buf[swell(face, 1)] = (255, 255, 255, 255)
    rows = np.clip(((np.arange(h) - pad) / max(1, h - 2 * pad) * len(tones)).astype(int), 0, len(tones) - 1)
    fill = np.array(tones, "u1")[rows][:, None].repeat(w, 1)
    buf[face] = np.dstack([fill, np.full((h, w), 255, "u1")])[face]
    buf[face & ~shift(face, -1, -1)] = (*[int(c * 0.62) for c in tones[-1]], 255)
    return buf


FIRE = ((255, 255, 214), (255, 238, 120), (255, 206, 50), (255, 160, 30), (244, 100, 30), (214, 50, 40))
ICE = ((255, 255, 255), (206, 246, 255), (140, 220, 255), (80, 176, 255), (46, 124, 240), (40, 80, 200))


# Robots ----------------------------------------------------------------------------------------------

def move(path, x, y, k=1.0):
    q = sk.Path(path)
    q.transform(sk.Matrix.Scale(k, k))
    q.offset(x, y)
    return q


def head(buf, who, x, y, k=1.0, face="ready", flutter=0):
    d = max(2, int(2 * k))
    put = lambda path, ramp, line=1: stamp(buf, move(path, x, y, k), ramp, d, line)  # noqa: E731
    if who == "A":
        wave = (0, 2, 3, 1)[flutter % 4]
        put(poly((-10, -5), (-24, -7 + wave), (-26, -2 + wave), (-11, -1)), GOLD)
        put(poly((-10, -2), (-21, 3 - wave), (-20, 7 - wave), (-10, 1)), GOLD)
        put(rr(-1.5, -17, 3, 6, 0), STEEL)
        put(disc(0, -18, 3), GOLD)
        put(rr(-12, -12, 24, 22, 10), BLUE)
        put(rr(-12.5, -7, 25, 4, 1), GOLD, 0)
        put(rr(-5, -3, 17, 10, 4), DARK)
        eye = (150, 250, 255)
        marks = {"ready": [rr(0, 0, 3, 5, 1), rr(6, 0, 3, 5, 1)], "hurt": [rr(-1, 2, 5, 2, 0), rr(6, 2, 5, 2, 0)], "tired": [rr(-1, 3, 4, 2, 0), rr(6, 3, 4, 2, 0)]}[face]
        put(disc(-11, 2, 4), STEEL)
    else:
        put(poly((-9, -10), (-14, -19), (-10, -19), (-5, -10)), GOLD)
        put(poly((5, -10), (10, -19), (14, -19), (9, -10)), GOLD)
        put(rr(-13, -11, 26, 21, 3), RED)
        put(rr(-6, -7, 17, 13, 2), DARK)
        eye = (255, 226, 90)
        marks = {"ready": [poly((-3, -3), (3, 0), (3, 3), (-3, 2)), poly((10, -3), (5, 0), (5, 3), (10, 2))], "hurt": [rr(-4, -1, 5, 2, 0), rr(5, -1, 5, 2, 0)], "tired": [rr(-3, 1, 5, 2, 0), rr(5, 1, 5, 2, 0)]}[face]
        for j in range(3):
            put(rr(-11, -6 + j * 4, 3, 2, 0), (RED[2], RED[2], RED[2]), 0)
    h, w = buf.shape[:2]
    for m in marks:
        buf[mask(move(m, x, y, k), w, h)] = (*eye, 255)


def rig(h, t, hf, hb, ff, fb, face="ready"):
    return h, t, hf, hb, ff, fb, face


POSES = {
    "idle0": rig((3, -62), (0, -39), (18, -43), (8, -36), (11, -4), (-11, -4)),
    "idle1": rig((3, -61), (0, -38), (19, -41), (9, -34), (11, -4), (-11, -4)),
    "idle2": rig((4, -60), (0, -37), (19, -40), (9, -33), (11, -4), (-11, -4)),
    "dash0": rig((11, -58), (5, -36), (17, -34), (-12, -36), (17, -4), (-19, -9)),
    "dash1": rig((11, -59), (5, -37), (8, -30), (2, -34), (-3, -10), (6, -4)),
    "back0": rig((-2, -61), (-3, -38), (13, -45), (6, -38), (13, -4), (-14, -4)),
    "guard": rig((-4, -59), (-4, -37), (12, -55), (10, -43), (10, -4), (-14, -4)),
    "wind": rig((-2, -61), (-3, -38), (2, -42), (7, -38), (11, -4), (-13, -4)),
    "jab": rig((9, -60), (5, -38), (40, -47), (1, -36), (17, -4), (-14, -4)),
    "cross": rig((12, -58), (8, -37), (8, -40), (43, -50), (18, -4), (-15, -4)),
    "knee": rig((-3, -61), (-2, -39), (10, -46), (-10, -40), (9, -20), (-4, -4)),
    "kick": rig((-9, -57), (-3, -37), (3, -46), (-16, -40), (42, -44), (-3, -4)),
    "hurt": rig((-10, -57), (-4, -37), (5, -28), (-17, -34), (10, -4), (-11, -4), "hurt"),
    "crouch": rig((5, -46), (2, -27), (4, -16), (-6, -26), (13, -4), (-13, -4)),
    "upper": rig((1, -64), (2, -41), (15, -88), (-9, -34), (8, -15), (-6, -4)),
    "jump": rig((5, -60), (1, -40), (15, -46), (-12, -46), (9, -18), (-7, -14)),
    "gather": rig((-3, -58), (-2, -36), (-8, -36), (-13, -32), (15, -4), (-15, -4)),
    "shoot": rig((6, -57), (2, -36), (33, -42), (30, -34), (17, -4), (-16, -4)),
    "tired0": rig((9, -52), (2, -34), (13, -20), (-7, -21), (12, -4), (-12, -4), "tired"),
    "tired1": rig((9, -50), (2, -33), (13, -19), (-7, -20), (12, -4), (-12, -4), "tired"),
}
BOX, OX, OY = (150, 170), 75, 130


@functools.lru_cache(None)
def robot(who, pose, flutter=0, turn=0):
    """Sprite facing right, feet at (OX, OY)."""
    h, t, hf, hb, ff, fb, face = POSES[pose]
    buf = np.zeros((BOX[1], BOX[0], 4), "u1")
    at = lambda p: (OX + p[0], OY + p[1])  # noqa: E731
    body = BLUE if who == "A" else RED
    far = tuple(tuple(int(c * 0.72) for c in tone) for tone in body)
    glove = CREAM if who == "A" else GOLD
    faint = tuple(tuple(int(c * 0.80) for c in tone) for tone in glove)
    tx, ty = at(t)

    def leg(foot, ramp):
        x, y = at(foot)
        hip = (tx + (4 if foot is ff else -4), ty + 9)
        knee = ((hip[0] + x) / 2 + 3, (hip[1] + y) / 2 - 1)
        stamp(buf, bar(hip, knee, 6), STEEL)
        stamp(buf, bar(knee, (x - 1, y - 2), 6), STEEL)
        stamp(buf, rr(x - 7, y - 5, 18, 9, 4 if who == "A" else 2), ramp)

    def arm(hand, ramp, side):
        x, y = at(hand)
        start = (tx + side, ty - 6)
        elbow = ((start[0] + x) / 2 - 2, (start[1] + y) / 2 + (5 if abs(x - start[0]) < 26 else 0))
        stamp(buf, bar(start, elbow, 5), STEEL)
        stamp(buf, bar(elbow, (x, y), 5), STEEL)
        stamp(buf, disc(x, y, 7) if who == "A" else rr(x - 6, y - 6, 13, 12, 2), ramp)

    arm(hb, faint, -6)
    leg(fb, far)
    leg(ff, body)
    if who == "A":
        stamp(buf, poly((tx - 11, ty - 11), (tx + 11, ty - 11), (tx + 8, ty + 10), (tx - 8, ty + 10)), body)
        stamp(buf, disc(tx + 3, ty - 3, 5), CREAM)
    else:
        stamp(buf, rr(tx - 13, ty - 12, 26, 22, 3), body)
        stamp(buf, rr(tx - 4, ty - 8, 13, 9, 1), DARK)
        for j in range(3):
            buf[int(ty) - 5 + j * 2, int(tx) - 2:int(tx) + 3 + j * 2] = (*GOLD[1], 255)
    stamp(buf, rr(tx - 9, ty + 6, 18, 4, 0), DARK)
    head(buf, who, *at(h), 1.0, face, flutter)
    arm(hf, glove, 7)
    if turn:
        m = cv2.getRotationMatrix2D((OX, OY - 38), turn, 1)
        buf = cv2.warpAffine(buf, m, BOX, flags=cv2.INTER_NEAREST)
    return buf


# The match --------------------------------------------------------------------------------------------

VS, STAGE, FIGHT, START, SHOT, UPPER, SUPER, BEAM, BURST, LAST = 24, 96, 144, 192, 280, 326, 390, 408, 452, 480
A_X = Track((START, -64), (START + 6, -70), (214, -6, "line"), (250, 0), (276, -20), (292, -20), (UPPER, 50, "line"), (362, -58, "line"), (376, -70, "out"), (BURST, -70),
            (BURST + 9, -104, "out"), (LAST - 11, -104), (LAST, -22, "in"), (LAST + 22, -22), (LAST + 44, -84))
B_X = Track((START, 64), (214, 46), (248, 48), (268, 92, "out"), (BURST, 92), (BURST + 9, 124, "out"), (LAST - 11, 124), (LAST, 24, "in"), (LAST + 22, 24), (LAST + 44, 84))
A_Y = Track((292, 0), (308, 56, "out"), (UPPER, 34, "in"), (342, 66, "out"), (362, 0, "in"), (368, 9, "out"), (374, 0, "in"))
B_Y = Track((UPPER - 3, 0), (UPPER + 8, 20, "out"), (UPPER + 20, 0, "in"))
A_HP = [(UPPER, 60), (BURST, 26), (LAST, 12)]
B_HP = [(222, 96), (234, 84), (248, 64), (BURST, 30), (LAST, 12)]


def acting(who, t):
    """Name of the pose, body rotation."""
    k = t // 4
    idle = ("idle0", "idle1", "idle2", "idle1")[int(k // 2) % 4]
    if t >= LAST + 22:
        return ("tired0", "tired1")[int(t // 14) % 2], 0
    if t >= LAST:
        return "cross", 0
    if who == "A":
        table = ((START, idle), (START + 6, "dash"), (214, "wind"), (220, "jab"), (228, "wind"), (232, "cross"), (240, "knee"), (246, "kick"), (258, "knee"), (264, idle), (286, "crouch"), (292, "jump"),
                 (UPPER, "fly"), (362, "flat"), (380, "crouch"), (386, idle), (SUPER, "gather"), (BEAM, "shoot"), (BURST, "hurt"), (BURST + 12, "dash"), (LAST - 5, "wind"))
    else:
        table = ((START + 4, "back0"), (212, "guard"), (232, "hurt"), (242, "hurt"), (266, idle), (SHOT - 6, "gather"), (SHOT + 2, "shoot"), (300, idle), (UPPER - 10, "crouch"), (UPPER - 2, "upper"), (UPPER + 20, "crouch"),
                 (UPPER + 26, idle), (SUPER, "gather"), (BEAM, "shoot"), (BURST, "hurt"), (BURST + 12, "dash"), (LAST - 5, "wind"))
    name = idle
    for start, pose in table:
        if t >= start:
            name = pose
    if name == "dash":
        return ("dash0", "dash1")[int(t // 4) % 2], 0
    if name == "fly":
        return "hurt", 15 * int(phase(t, UPPER, 356) * 6)
    if name == "flat":
        return "hurt", 90
    return name, 0


def hp(table, t):
    now = back = 100
    for at, v in table:
        if t >= at:
            back = mix(now, v, clamp((t - at - 14) / 16))
            now = v
    return now, back


# Stage ---------------------------------------------------------------------------------------------------

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
SKY = np.array([(34, 26, 84), (62, 36, 112), (108, 48, 130), (168, 62, 132), (226, 92, 116), (252, 142, 100), (255, 194, 116), (255, 230, 158)], "f4")
WIDE = 520


def dither(level, colors):
    """Choose between neighboring palette entries with an ordered pattern."""
    h, w = level.shape
    pat = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    k = np.clip(np.floor(level + pat), 0, len(colors) - 1).astype(int)
    return colors[k].astype("u1")


@functools.lru_cache(None)
def scenery():
    rng = np.random.default_rng(20)
    yy, xx = np.mgrid[0:PH, 0:WIDE].astype("f4")
    sky = dither((yy / 146) ** 1.15 * 7.2, SKY)
    # Clouds: flat bottoms, lit from below by the sun.
    for cx, cy, size in ((60, 58, 34), (150, 42, 26), (262, 66, 40), (390, 48, 32), (470, 76, 28)):
        p = sk.Path()
        for _ in range(9):
            a = rng.uniform(-1, 1)
            r = size * (0.42 - 0.22 * abs(a)) * rng.uniform(0.8, 1.2)
            p.addCircle(cx + a * size, cy - r * 0.35, r)
        m = mask(p, WIDE, PH) & (yy < cy + 2)
        sky[m] = (150, 66, 140)
        sky[m & ~shift(m, 0, -3)] = (250, 150, 128)
        sky[m & ~shift(m, 0, 2)] = (112, 50, 130)
    sun = (xx - 262) ** 2 + (yy - 122) ** 2 < 30 ** 2
    halo = ((xx - 262) ** 2 + (yy - 122) ** 2 < 36 ** 2) & ((xx + yy) % 2 == 0)
    sky[halo] = (255, 230, 158)
    sky[sun] = (255, 250, 214)
    # Two rows of towers.
    city = np.zeros((PH, WIDE, 4), "u1")
    for tone, lit, base, low, high in (((142, 58, 122), (252, 142, 100), 150, 26, 62), ((74, 34, 96), (255, 206, 110), 152, 14, 46)):
        x = -4
        while x < WIDE:
            w, h = int(rng.integers(12, 30)), int(rng.integers(low, high))
            city[base - h:base, max(0, x):x + w] = (*tone, 255)
            if rng.random() < 0.4:
                city[base - h - 8:base - h, max(0, x + w // 2)] = (*tone, 255)
            for j in range(base - h + 3, base - 3, 4):
                for i in range(x + 2, x + w - 2, 4):
                    if 0 <= i < WIDE - 1 and rng.random() < 0.34:
                        city[j:j + 2, i:i + 2] = (*lit, 255)
            x += w + int(rng.integers(0, 5))
    return sky, city


@functools.lru_cache(None)
def crowd():
    """Rows of heads: position, tones, sign."""
    rng = np.random.default_rng(21)
    people = []
    for row, y, step in ((0, 146, 11), (1, 154, 13)):
        for i in range(-2, WIDE // step + 2):
            people.append((i * step + rng.integers(-2, 3) + row * 6, y + rng.integers(-2, 3), row, int(rng.integers(0, 4)), "AB"[int(rng.integers(0, 2))] if rng.random() < 0.16 else "", int(rng.integers(0, 24))))
    return people


COATS = [((96, 44, 116), (58, 26, 82)), ((122, 50, 116), (72, 30, 86)), ((70, 40, 122), (44, 26, 84)), ((146, 62, 108), (86, 36, 84))]
CHEERS = (222, 234, 248, UPPER, BEAM, BURST, LAST)


def stage(img, cam, t):
    sky, city = scenery()
    ox = int(116 + cam * 0.10)
    img[:] = sky[:, ox:ox + PW]
    blit(img, city, -int(116 + cam * 0.28), 0)
    # Water-dark wall behind the crowd.
    img[148:172] = (44, 24, 72)
    cheer = max([math.exp(-(t - c) / 16) for c in CHEERS if t >= c] or [0])
    for x, y, row, coat, sign, beat in crowd():
        px = int(x - 116 - cam * (0.62 + 0.12 * row))
        if not -12 < px < PW + 12:
            continue
        up = int(((t + beat) // 12) % 2 + round(4 * cheer * abs(math.sin(t * 0.35 + beat))))
        light, dark = COATS[coat]
        py = int(y - up)
        a, b = max(0, px - 4), min(PW, px + 5)
        if a < b:
            img[py + 6:172, a:b] = dark
            img[py:py + 7, max(0, px - 2):min(PW, px + 4)] = light
            img[py:py + 1, max(0, px - 2):min(PW, px + 4)] = (252, 142, 100)
        if sign and 3 < px < PW - 12:
            img[py - 9:py + 4, px + 5:px + 6] = STEEL[2]
            face = (38, 120, 240) if sign == "A" else (232, 52, 54)
            img[py - 20:py - 9, px - 1:px + 12] = INK
            img[py - 19:py - 10, px:px + 11] = face
            blit(img, np.dstack([np.zeros(small(sign).shape + (3,), "u1"), small(sign).astype("u1") * 255]), px + 1, py - 22, flat=(255, 255, 255))
    # Rope and floor: rows move at their own speed, as consoles did it.
    img[166:169] = GOLD[2]
    img[166:167] = GOLD[0]
    for x in range(-600, 700, 72):
        px = int(x - cam * 0.86) + PW // 2
        if -4 < px < PW:
            img[160:172, max(0, px):px + 4] = GOLD[1]
            img[160:172, max(0, px + 3):px + 4] = GOLD[2]
    for y in range(172, PH):
        depth = (y - 160) / (PH - 160)
        u = ((np.arange(PW) - PW / 2) / (0.42 + depth * 0.80) + cam) / 34
        band_ = int(math.log(depth + 0.05) * 5.2 + 40)
        tile = (np.floor(u).astype(int) + band_) % 2
        near = 0.62 + 0.38 * depth
        img[y] = (np.where(tile[:, None], np.array((196, 92, 108)), np.array((150, 62, 104))) * near).astype("u1")
    img[172:173] = (252, 142, 100)


def spark(img, x, y, k, size, tones=((255, 255, 255), (255, 238, 120), (255, 140, 40))):
    """Four drawings of a hit star."""
    if not 0 <= k < 14:
        return
    step = int(k // 3)
    r = size * (0.55, 1.0, 1.15, 1.2, 1.2)[step]
    inner = r * (0.42, 0.34, 0.20, 0.10, 0.05)[step]
    for j, tone in enumerate(reversed(tones)):
        q = 1 - j * 0.26
        pts = []
        for i in range(16):
            a = i / 16 * math.tau + 0.2 + step * 0.13
            rad = (r * (1.0 if i % 4 == 0 else 0.66) if i % 2 == 0 else inner * 1.4) * q
            pts.append((x + math.cos(a) * rad, y + math.sin(a) * rad))
        if step >= 3 and j == 0:
            continue
        img[mask(poly(*pts), PW, PH)] = tone
    for i in range(8):
        a = i / 8 * math.tau + 0.5
        rad = size * (0.7 + k * 0.10)
        px, py = int(x + math.cos(a) * rad), int(y + math.sin(a) * rad)
        if 0 <= px < PW - 1 and 0 <= py < PH - 1:
            img[py:py + 2, px:px + 2] = tones[0]


def dust(img, x, y, k):
    if 0 <= k < 16:
        for i in range(5):
            side = (i - 2) * (4 + k * 1.1)
            r = max(0, 4.5 - k * 0.27 - abs(i - 2) * 0.5)
            if r > 0.6:
                img[mask(disc(x + side, y - r - k * 0.3, r), PW, PH)] = (240, 214, 190) if i % 2 else (214, 170, 160)


def beam(img, x0, x1, y, t, tones):
    a, b = sorted((int(x0), int(x1)))
    a, b = max(0, a), min(PW, b)
    if a >= b:
        return
    xs = np.arange(a, b)
    for width, tone in zip((13, 9.5, 5), tones):
        half = width + 1.8 * np.sin(xs * 0.33 - t * 1.4 * (1 if x1 > x0 else -1)) + ((t // 2) % 2)
        yy = np.arange(PH)[:, None]
        m = np.abs(yy - y) < half[None] / 1.0 * 0.8
        img[:, a:b][m] = tone


def fight(t):
    """One picture of the match, 288 by 216."""
    img = np.zeros((PH, PW, 3), "u1")
    ax, bx = A_X(t), B_X(t)
    cam = clamp((ax + bx) / 2, -60, 60)
    shake = 0
    for at, power in ((234, 2), (248, 4), (UPPER, 5), (363, 3), (BURST, 7), (LAST, 8)):
        if 0 <= t - at < 16:
            shake = max(shake, power * (1 - (t - at) / 16))
    if BEAM <= t < BURST:
        shake = max(shake, 1.6)
    sx, sy = int(round(shake * math.sin(t * 2.7))), int(round(shake * math.cos(t * 3.9)))
    stage(img, cam + sx, t)
    dim = SUPER <= t < BURST or t >= LAST + 24
    if dim:
        depth = clamp((t - SUPER) / 6) if t < BURST else clamp((t - LAST - 24) / 8)
        level = (1, 0.72, 0.5, 0.34)[int(depth * 3)]
        img[:] = (img * np.array((level * 0.8, level * 0.85, min(1, level * 1.25)))).astype("u1")
    px = lambda x: x - cam - sx + PW // 2  # noqa: E731
    ay, by = A_Y(t), B_Y(t)
    for x, y in ((ax, ay), (bx, by)):  # contact shadows
        w = 24 - y * 0.16
        m = mask(rr(px(x) - w, GROUND - 3, w * 2, 7, 3.5), PW, PH)
        yy, xx = np.mgrid[0:PH, 0:PW]
        m &= (xx + yy) % 2 == 0
        img[m] = (52, 20, 58)
    order = ("B", "A") if t < UPPER - 12 or t > 380 else ("A", "B")
    for who in order:
        x, y, side = (ax, ay, 1) if who == "A" else (bx, by, -1)
        pose, turn = acting(who, t)
        spr = robot(who, pose, int(t // 6) % 4 if who == "A" else 0, turn)
        if side < 0:
            spr = spr[:, ::-1]
        left = px(x) - (OX if side > 0 else BOX[0] - 1 - OX)
        fast = (START + 6 <= t < 214 and who == "A") or LAST - 11 <= t < LAST
        track, height = (A_X, A_Y) if who == "A" else (B_X, B_Y)
        if fast:
            for back in (8, 4):
                blit(img, spr, px(track(t - back)) - (OX if side > 0 else BOX[0] - 1 - OX), GROUND - OY - height(t - back), flat=(BLUE if who == "A" else RED)[1 if back == 8 else 0], checker=True)
        flat = None
        struck = {"A": (UPPER, BURST, LAST), "B": (234, 248, BURST, LAST)}[who]
        for at in struck:
            if 0 <= t - at < 9 and (t - at) // 3 % 2 == 0:
                flat = (255, 255, 255)
        if SUPER <= t < BEAM and t // 3 % 3 == 0:
            flat = ICE[2] if who == "A" else FIRE[2]
        blit(img, spr, left, GROUND - OY - y, flat=flat)
    # Charging: light is pulled into the hands.
    if SUPER <= t < BEAM or SHOT - 6 <= t < SHOT + 2:
        for who, x, side, tones in (("A", ax, 1, ICE), ("B", bx, -1, FIRE)):
            if who == "A" and t < SUPER:
                continue
            hx, hy = px(x) - side * 11, GROUND - 36
            rng = np.random.default_rng(int(t // 2) + (7 if who == "A" else 0))
            for _ in range(16):
                a, r = rng.uniform(0, math.tau), rng.uniform(8, 34)
                qx, qy = int(hx + math.cos(a) * r), int(hy + math.sin(a) * r)
                if 1 <= qx < PW - 2 and 0 <= qy < PH - 2:
                    img[qy:qy + 2, qx:qx + 2] = tones[int(rng.integers(0, 4))]
            r = 3 + (t % 6) * 0.8
            img[mask(disc(hx, hy, r + 3), PW, PH)] = tones[3]
            img[mask(disc(hx, hy, r), PW, PH)] = tones[0]
    # B answers first, with a ball.
    if SHOT + 4 <= t < 340:
        x = px(B_X(SHOT + 4) - 38 - (t - SHOT - 4) * 5.4)
        if x > -20:
            for r, tone in ((12 + t // 2 % 2, FIRE[4]), (9, FIRE[2]), (5.5, FIRE[0])):
                img[mask(disc(x, GROUND - 38, r), PW, PH)] = tone
            for j in range(1, 5):
                qx = int(x + 9 + j * 6)
                img[mask(disc(qx, GROUND - 38 + (-1) ** (j + t // 3) * 3, 5 - j), PW, PH)] = FIRE[min(5, 1 + j)]
    # Super against super.
    if BEAM <= t < BURST:
        reach = clamp((t - BEAM) / 8)
        meet = Track((BEAM + 8, 11), (428, -26), (440, 44), (BURST, 11))(t)
        ya = GROUND - 38
        beam(img, px(ax + 40), px(mix(ax + 40, meet, reach)), ya, t, (ICE[4], ICE[2], ICE[0]))
        beam(img, px(bx - 40), px(mix(bx - 40, meet, reach)), ya, t, (FIRE[4], FIRE[2], FIRE[0]))
        for x, tones in ((ax + 40, ICE), (bx - 40, FIRE)):
            img[mask(disc(px(x), ya, 13 + t // 2 % 2 * 2), PW, PH)] = tones[3]
            img[mask(disc(px(x), ya, 9), PW, PH)] = tones[0]
        if reach >= 1:
            spark(img, px(meet), ya, (t * 2) % 9, 30 + (t % 5))
            rng = np.random.default_rng(int(t))
            for _ in range(22):
                a, r = rng.uniform(0, math.tau), rng.uniform(16, 50)
                qx, qy = int(px(meet) + math.cos(a) * r), int(ya + math.sin(a) * r)
                if 0 <= qx < PW - 2 and 0 <= qy < PH - 2:
                    img[qy:qy + 2, qx:qx + 2] = (ICE if math.cos(a) < 0 else FIRE)[int(rng.integers(0, 3))]
    for at, x, y, size in ((222, 34, 58, 15), (234, 38, 52, 20), (248, 36, 46, 27), (UPPER, 62, 84, 28), (LAST, 1, 56, 44)):
        cool = ((255, 255, 255), (170, 230, 255), (80, 150, 250)) if at == 222 else ((255, 255, 255), (255, 238, 120), (255, 140, 40))
        spark(img, px(x), GROUND - y, t - at, size, cool)
    dust(img, px(-58), GROUND, t - 362)
    dust(img, px(-70), GROUND, t - 374)
    dust(img, px(-64), GROUND, t - START - 6)
    dust(img, px(92), GROUND, t - 262)
    k = t - BURST
    if 0 <= k < 22:  # the beams break
        for r, tone in ((20 + k * 7.5, FIRE[4]), (16 + k * 6.6, FIRE[2]), (10 + k * 5.4, (255, 255, 255))):
            hole = max(0, (k - 5) * 9)
            ring = disc(px(11), GROUND - 38, r)
            m = mask(ring, PW, PH) & ~mask(disc(px(11), GROUND - 38, hole), PW, PH)
            if k > 9:
                yy, xx = np.mgrid[0:PH, 0:PW]
                m &= (xx + yy) % 2 == 0
            img[m] = tone
    for at in (BURST, LAST):
        if 0 <= t - at < 5:  # one flash, never a strobe
            keep = (t - at) / 5
            img[:] = (img * keep + 236 * (1 - keep)).astype("u1")
    return img


def hud(img, t):
    p = out(t, STAGE + 4, STAGE + 22, 3)
    y = int(mix(-30, 12, p))
    for side, table, name, ramp in ((-1, A_HP, "MODEL A", BLUE), (1, B_HP, "MODEL B", RED)):
        x0 = 12 if side < 0 else PW - 12 - 112
        top = max(0, y)
        if y + 11 <= 0:
            continue
        img[top:y + 11, x0:x0 + 112] = (255, 255, 255)
        img[max(0, y + 1):y + 10, x0 + 1:x0 + 111] = INK
        now, back = hp(table, t)
        shown = min(100, phase(t, STAGE + 16, STAGE + 44) * 100)
        for value, tones in ((min(back, shown), ((255, 255, 255),) * 7), (min(now, shown), ((255, 250, 170), (255, 232, 90), (255, 214, 50), (255, 196, 40), (250, 170, 36), (236, 140, 34), (210, 110, 34)))):
            n = int(round(value / 100 * 108))
            if now <= 30 and value == now and t // 8 % 2:
                tones = ((255, 120, 90), (255, 90, 70), (244, 60, 60), (232, 52, 54), (214, 40, 56), (190, 30, 60), (160, 24, 64))
            for j, tone in enumerate(tones):
                yy = y + 2 + j
                if yy >= 0 and n > 0:
                    if side < 0:
                        img[yy, x0 + 110 - n:x0 + 110] = tone
                    else:
                        img[yy, x0 + 2:x0 + 2 + n] = tone
        write(img, name, x0 - 2 if side < 0 else x0 + 114, y + 12, ramp[0], "left" if side < 0 else "right")
    left = 99 if t < START else max(0, 99 - int((t - START) / (LAST - START) * 99))
    m = big(f"{left:02d}", 25, ((255, 255, 255), (255, 246, 160), (255, 214, 60), (255, 170, 40)))
    blit(img, m, PW // 2 - m.shape[1] // 2, y - 7)


def words(img, t):
    if STAGE + 4 <= t < FIGHT - 2:
        k = t - STAGE - 4
        size = (2.6, 1.9, 1.4, 1.12, 1.0)[min(4, k // 2)]
        spr = big("ROUND 1", 50, FIRE, size)
        blit(img, spr, PW / 2 - spr.shape[1] / 2, 92 - spr.shape[0] / 2)
    if FIGHT <= t < START - 4:
        k = t - FIGHT
        size = (3.0, 2.0, 1.3, 0.94, 1.04, 1.0)[min(5, k // 2)]
        spr = big("FIGHT!", 76, ICE if t // 4 % 2 and k > 20 else FIRE, size)
        blit(img, spr, PW / 2 - spr.shape[1] / 2 + (k % 3 - 1 if k < 14 else 0), 94 - spr.shape[0] / 2)
        if k < 3:
            img[:] = 255 - (255 - img.astype(int)) // 3
    if 234 <= t < 290:
        n = 2 if t < 248 else 3
        slide = int(mix(-60, 12, out(t, 234, 240, 3)))
        spr = big(str(n), 34, FIRE)
        blit(img, spr, slide, 44)
        spr2 = big("HITS", 17, ((255, 255, 255), (206, 246, 255)))
        blit(img, spr2, slide + spr.shape[1] - 2, 55)
    if t >= LAST + 24:
        for word, at, y in (("YOU", LAST + 24, 58), ("DECIDE", LAST + 48, 99)):
            if t >= at:
                size = (2.2, 1.5, 1.14, 0.96, 1.0)[min(4, (t - at) // 2)]
                spr = big(word, 52, FIRE, size)
                blit(img, spr, PW / 2 - spr.shape[1] / 2, y - spr.shape[0] / 2)
    if t >= LAST + 72:
        pick = t // 12 % 2
        for j, (n, letter, x) in enumerate((("A", 104, 60), ("B", 184, 228))):
            on = j == pick
            spr = big(n, 38, ICE if j == 0 else FIRE)
            blit(img, spr, letter - spr.shape[1] / 2, 166 - (4 if on else 0) - spr.shape[0] / 2)
            if on:  # the cursor hangs over a head
                m = mask(poly((x - 8, 98), (x + 8, 98), (x, 109)), PW, PH)
                img[swell(m, 2)] = INK
                img[m] = (255, 255, 255)
                img[m & ~shift(m, -1, -2)] = (ICE if j == 0 else FIRE)[3]


@functools.lru_cache(None)
def portrait(who):
    buf = np.zeros((170, 190, 4), "u1")
    head(buf, who, 104 if who == "A" else 92, 96, 4.4, "ready", 1)
    return buf if who == "A" else buf[:, ::-1].copy()


def versus(t):
    img = np.zeros((PH, PW, 3), "u1")
    yy, xx = np.mgrid[0:PH, 0:PW]
    edge = 144 + (108 - yy) * 0.36
    left = xx < edge
    flow = ((xx * 0.5 + yy + t * 2) // 13).astype(int) % 2
    flow2 = ((xx * 0.5 + yy - t * 2) // 13).astype(int) % 2
    img[:] = np.where(left[:, :, None], np.where(flow[:, :, None], np.array((36, 78, 190)), np.array((26, 54, 150))), np.where(flow2[:, :, None], np.array((206, 44, 60)), np.array((168, 28, 62))))
    seam = np.abs(xx - edge) < 3
    img[seam] = (255, 255, 255)
    img[(np.abs(xx - edge) >= 3) & (np.abs(xx - edge) < 5)] = INK
    inn = out(t, -5, 13, 3)
    a, b = portrait("A"), portrait("B")
    blit(img, a, mix(-190, -48, inn) + 3, 14 + 4)
    blit(img, a, mix(-190, -48, inn), 14)
    blit(img, b, mix(PW, 136, inn), 32)
    for words_, x, y, at, tones, right in (("MODEL A", 10, 178, 14, ICE, False), ("MODEL B", PW - 10, 14, 18, FIRE, True)):
        if t >= at:
            spr = big(words_, 32, tones)
            p = out(t, at, at + 8, 3)
            w = spr.shape[1]
            blit(img, spr, mix(-w, x, p) if not right else mix(PW, x - w, p), y)
    if t >= VS:
        k = t - VS
        spr = big("VS", 78, FIRE, (2.6, 1.8, 1.2, 0.92, 1.0)[min(4, k // 2)])
        blit(img, spr, PW / 2 - spr.shape[1] / 2 + (int(3 * math.sin(k * 2.4)) if k < 12 else 0), 108 - spr.shape[0] / 2)
        if k < 3:
            img[:] = 255
    return img


def pixels(t):
    if t < STAGE - 6:
        img = versus(t)
    else:
        img = fight(t)
        hud(img, t)
        words(img, t)
    # Block wipe between the two.
    q = (t - (STAGE - 14)) / 8 if t < STAGE - 6 else 1 - (t - (STAGE - 6)) / 9
    if q > 0:
        yy, xx = np.mgrid[0:PH, 0:PW]
        order = ((xx // 16) + (yy // 16)) / 31
        img[order < q * 1.05 if t < STAGE - 6 else order > 1 - q * 1.05] = INK
    return img


# Tube --------------------------------------------------------------------------------------------------------

_tube = None


def tube(img, f):
    global _tube
    if _tube is None:
        yy, xx = np.mgrid[0:H, 0:W].astype("f4")
        u, v = (xx + 0.5) / W * 2 - 1, (yy + 0.5) / H * 2 - 1
        k = 0.030
        us, vs = u * (1 + k * v * v) * 1.012, v * (1 + k * 1.3 * u * u) * 1.012
        maps = ((us + 1) / 2 * W - 0.5).astype("f4"), ((vs + 1) / 2 * H - 0.5).astype("f4")
        d = np.minimum((1 - np.abs(us)) * W / 2, (1 - np.abs(vs)) * H / 2)
        edge = np.clip(d / 7 + 0.5, 0, 1)
        shade = (1 - 0.30 * (us * us * 0.6 + vs * vs * 0.6) ** 1.6) * edge
        beam_ = np.tile(np.array([0.66, 0.95, 1.0, 0.95, 0.66], "f4"), PH)[:, None, None]
        _tube = maps, shade[:, :, None].astype("f4"), beam_ / beam_.mean() * 0.98
    maps, shade, lines = _tube
    x = (img.astype("f4") / 255) ** 2.2
    x = np.repeat(np.repeat(x, K, 0), K, 1)
    x = cv2.GaussianBlur(x, (9, 1), 1.5, sigmaY=0.01) * lines
    r, g, b = [cv2.remap(x[:, :, c], maps[0] + o, maps[1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT) for c, o in ((0, -0.8), (1, 0), (2, 0.8))]
    x = np.dstack([r, g, b])
    small_ = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    glow = cv2.resize(cv2.GaussianBlur(small_, (0, 0), 5) * 0.6 + cv2.GaussianBlur(small_, (0, 0), 20) * 0.4, (W, H), interpolation=cv2.INTER_LINEAR)
    x = (x * 0.93 + glow * 0.20) * shade * (1 + 0.012 * math.sin(f * 2.1))
    return np.clip(x, 0, 1) ** (1 / 2.2)


def frame(f):
    return tube(pixels(f), f)


# Sound: two pulses, a triangle, noise ---------------------------------------------------------------------------

def pulse(note, seconds, duty=0.25, slope=6.0, slide=1.0, vibrato=0.0):
    n = int(seconds * s.SR) * 4
    t = np.arange(n) / (s.SR * 4)
    f = (s.hz(note) if isinstance(note, str) else note) * slide ** (t / seconds) * (1 + vibrato * np.sin(s.TAU * 6 * t) * np.clip(t * 6 - 0.6, 0, 1))
    y = np.where(np.cumsum(f) / (s.SR * 4) % 1 < duty, 1.0, -1.0) - (2 * duty - 1)
    level = np.ceil(np.exp(-t * slope) * 15) / 15
    y = (y * level).reshape(-1, 4).mean(1)
    return s.fade(s.band(y, 40, 13000), 0.001, 0.004)


def triangle(note, seconds):
    t = s.time(seconds)
    y = 2 * np.abs(2 * ((s.hz(note) * t) % 1) - 1) - 1
    return s.fade(np.round(y * 7.5) / 7.5, 0.001, 0.012)


def static(seconds, rate, slope, seed):
    """Noise channel: random bits held at a clock."""
    n = int(seconds * s.SR)
    bits = np.random.default_rng(seed).choice([-1.0, 1.0], int(seconds * rate) + 2)
    t = np.arange(n) / s.SR
    return s.fade(bits[(t * rate).astype(int)] * np.ceil(np.exp(-t * slope) * 15) / 15, 0.0005, 0.004)


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.28, 7000, 2001, 0.004)})
    S16 = 6  # frames in a sixteenth, 150 beats a minute

    def tune(start, line, duty, db, pan, slope=5.0, step=S16, long=1.0):
        names = line.split()
        for i, n in enumerate(names):
            if n in (".", "-"):
                continue
            hold = 1
            while i + hold < len(names) and names[i + hold] == "-":
                hold += 1
            d.play(pulse(n, hold * step / FPS * long, duty, slope / hold, 1.0, 0.006 if hold > 2 else 0), start + i * step, db, pan, room=-20)

    def drums(start, kicks, snares, hats):
        for i in kicks:
            d.play(s.add(s.kick(0.16, 52, 260, 0.2, 40), 0.25 * static(0.03, 9000, 90, 2010)), start + i * S16, -5, 0)
        for i in snares:
            d.play(s.add(static(0.16, 14000, 22, 2020 + i), 0.5 * s.kick(0.08, 150, 330, 0, 50)), start + i * S16, -11, 0.05, room=-16)
        for i in hats:
            d.play(static(0.035, 32000, 90, 2040 + i), start + i * S16, -20, -0.2)

    # Versus.
    d.play(pulse("E2", 0.34, 0.25, 3, 2.0), 0, -13, (-0.8, -0.1), room=-14)
    d.play(pulse("B2", 0.34, 0.25, 3, 2.0), 4, -14, (0.8, 0.1), room=-14)
    d.play(static(0.6, 5200, 7, 2002), VS, -7, 0, room=-10)
    d.play(s.kick(0.5, 38, 300, 0.4, 22), VS, 0, 0)
    for j, n in enumerate(("E3", "B3", "E4", "G4")):
        d.play(pulse(n, 0.5, 0.25, 5), VS, -14, -0.4 + 0.27 * j, room=-14)
    tune(36, "E4 G4 B4 E5 D5 B4 G4 D4", 0.125, -15, 0.3)
    drums(48, (0, 2, 4), (6, 7), ())
    # Round one.
    for i in range(4):
        d.play(triangle(("E2", "E2", "G2", "A2")[i], 0.32), STAGE + i * 12, -6, 0)
    tune(STAGE, "E4 B4 E5 B4 G4 E5 G5 E5", 0.125, -16, -0.3)
    tune(STAGE + 4, "E5 - - - G5 - - -", 0.5, -18, 0.2, 3)
    d.play(static(0.7, 7000, 6, 2003), FIGHT, -8, 0, room=-10)
    d.play(s.kick(0.4, 44, 320, 0.4, 26), FIGHT, 0, 0)
    for j, n in enumerate(("E3", "B3", "E4", "B4", "E5")):
        d.play(pulse(n, 0.62, 0.25, 4, 1.0), FIGHT, -14, -0.5 + 0.25 * j, room=-12)
    drums(FIGHT, (0,), (4, 5, 6, 7), ())
    tune(FIGHT + 24, "B4 C#5 D#5 F#5", 0.25, -14, 0.1)
    # The match: E minor, C, D.
    lead = ("E5 . E5 G5 . B5 - A5 G5 . F#5 . E5 - D5 .",
            "C5 . E5 . G5 - A5 . G5 . E5 . C5 D5 E5 F#5",
            "D5 . F#5 . A5 - D6 - B5 . A5 . F#5 G5 A5 B5")
    chords = (("E4", "G4", "B4"), ("C4", "E4", "G4"), ("D4", "F#4", "A4"))
    bass = ("E2 E2 E3 E2 G2 E2 B2 D3", "C2 C2 C3 C2 E2 C2 G2 B2", "D2 D2 D3 D2 F#2 D2 B2 B2")
    for b in range(3):
        at = START + b * 96
        tune(at, lead[b], 0.25, -11, 0.12, 5)
        for i in range(32):
            d.play(pulse(chords[b][i % 3], 0.045, 0.125, 10), at + i * 3, -21, -0.35)
        for i, n in enumerate(bass[b].split()):
            d.play(triangle(n, 0.17), at + i * 12, -6, 0)
        drums(at, (0, 3, 8, 10), (4, 12) if b < 2 else (4, 12, 13, 14, 15), range(0, 16, 2))
    # Hits.
    for at, db, pan, low in ((222, -12, 0.1, 12000), (234, -7, 0.15, 5200), (248, -4, 0.2, 3400), (UPPER, -3, 0.2, 3000)):
        d.play(s.add(static(0.17, low, 17, 2100 + at), 0.9 * s.kick(0.18, 60, 420, 0.2, 34)), at, db, pan, room=-14)
    for at in (218, 231, 244, UPPER - 3, LAST - 4):
        d.play(static(0.07, 20000, 26, 2200 + at), at, -20, 0)
    d.play(pulse(300, 0.26, 0.5, 5, 3.4), 292, -17, -0.1)
    d.play(s.add(pulse(900, 0.4, 0.125, 5, 0.25), 0.7 * static(0.4, 9000, 7, 2301)), SHOT + 3, -13, (0.4, -0.7), room=-14)
    d.play(pulse(700, 0.6, 0.25, 4, 0.2), UPPER + 2, -19, (0.2, -0.4))
    for at, db in ((362, -6), (374, -11)):
        d.play(s.add(s.kick(0.22, 44, 140, 0.2, 30), 0.3 * static(0.12, 3000, 24, 2302)), at, db, -0.3)
    d.play(pulse(110, (BEAM - SUPER) / FPS, 0.5, 0.5, 6.0), SUPER, -15, 0, room=-14)
    n = (BURST - BEAM) / FPS
    t = s.time(n)
    d.play(s.add(0.6 * static(n, 6000, 0.2, 2303), 0.7 * pulse(82, n, 0.5, 0.1, 1.5), 0.5 * pulse(165, n, 0.25, 0.1, 1.5)) * (0.7 + 0.3 * np.sign(np.sin(s.TAU * 20 * t))), BEAM, -14, 0, room=-16)
    d.play(s.add(static(1.1, 2600, 4.4, 2304), 0.9 * s.boom(1.0, 36, 120, 0.5)), BURST, -3, 0, room=-10)
    d.play(s.add(static(1.2, 2200, 4.0, 2305), s.boom(1.3, 32, 140, 0.6)), LAST, -1, 0, room=-8)
    for j, note in enumerate(("E2", "E3", "B3")):
        d.play(pulse(note, 0.34, 0.25, 5), LAST, -15, -0.3 + 0.3 * j)
    # You decide.
    for at, notes in ((LAST + 24, ("E3", "G3", "B3", "E4")), (LAST + 48, ("C3", "G3", "C4", "E4"))):
        d.play(s.add(s.kick(0.4, 44, 300, 0.4, 26), 0.35 * static(0.4, 6000, 9, at)), at, -3, 0, room=-14)
        for j, note in enumerate(notes):
            d.play(pulse(note, 0.42, 0.25, 4), at, -14, -0.4 + 0.27 * j, room=-14)
    for j, note in enumerate(("D3", "A3", "E4", "A4")):
        d.play(pulse(note, 0.8, 0.25, 1.6, 1.0, 0.004), LAST + 72, -16, -0.4 + 0.27 * j, room=-12)
    d.play(triangle("D2", 0.75), LAST + 72, -9, 0)
    for j in range(4):
        d.play(pulse(("A5", "E5")[j % 2], 0.09, 0.5, 14), LAST + 72 + j * 12, -16, (-0.5, 0.5)[j % 2], room=-14)
    return s.master(d.mix(), -14.5, end=0.08)

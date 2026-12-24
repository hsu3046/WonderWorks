"""18 A silent short for two blue dots. No faces and no words: only weight, timing and distance.

Each dot is an ellipse standing on the floor with a height, a stretch and a lean. Both are drawn as
one distance field, so they can touch, press and melt into each other.
"""

import math

import cv2
import numpy as np

import draw2d as fm
import synth as s
from draw2d import clamp, mix, smooth

W, H, FPS, FRAMES = 1920, 1080, 60, 840
FLOOR, R = 800.0, 118.0
BLUE = np.array([0.0, 0.482, 1.0], "f4")
MARKS = [0, 120, 300, 440, 560, 690]


class Track:
    """Keyframes with a named ease between them: (frame, value, ease into this key)."""

    def __init__(self, *keys):
        self.keys = keys

    def __call__(self, t):
        keys = self.keys
        if t <= keys[0][0]:
            return keys[0][1]
        for (t0, a, *_), (t1, b, *ease) in zip(keys, keys[1:]):
            if t < t1:
                p = (t - t0) / (t1 - t0)
                kind = ease[0] if ease else "io"
                if kind == "io":
                    p = p * p * (3 - 2 * p)
                elif kind == "in":
                    p = p * p
                elif kind == "out":
                    p = 1 - (1 - p) ** 2
                elif kind == "snap":
                    p = 1 - (1 - p) ** 4
                elif kind == "hold":
                    p = 0.0
                return a + (b - a) * p
        return keys[-1][1]


def hop(t, start, length, height):
    """Ballistic height, plus the squash before and after."""
    q = (t - start) / length
    up = 4 * q * (1 - q) * height if 0 < q < 1 else 0.0
    power = min(1.0, height / 260)
    s_ = 0.0
    if start - 11 < t <= start:  # crouch
        s_ -= 0.30 * power * math.sin(math.pi / 2 * (t - start + 11) / 11)
    if 0 < q < 1:  # stretch with speed
        s_ += 0.26 * power * abs(1 - 2 * q) ** 1.5
    if t >= start + length:  # settle
        k = t - start - length
        s_ -= 0.36 * power * math.exp(-k / 6.5) * math.cos(k * 0.46)
    return up, s_


# The play ------------------------------------------------------------------------------------------
# x, height, stretch (volume is kept), lean and size of each dot.

A_X = Track((0, -180), (58, 800, "out"), (66, 826, "out"), (80, 812), (146, 812), (152, 748, "snap"), (196, 748), (214, 780), (300, 780), (330, 770), (430, 742, "in"), (446, 700),
            (470, 716), (486, 560, "snap"), (560, 545), (600, 742), (632, 838, "in"), (660, 846), (690, 840), (FRAMES, 840))
B_X = Track((0, 1130), (300, 1130), (330, 1150), (430, 1178, "in"), (446, 1220), (470, 1204), (486, 1360, "snap"), (560, 1375), (600, 1178), (632, 1082, "in"), (660, 1074), (690, 1080), (FRAMES, 1080))
A_HOPS = [(148, 18, 120), (206, 22, 150), (244, 18, 90), (264, 18, 90), (342, 22, 60)]
B_HOPS = [(222, 24, 190), (282, 17, 100), (301, 17, 100), (320, 17, 150)]
# Rivals: each swells a little more than the other.
A_SIZE = Track((0, 1), (352, 1), (362, 1.34, "snap"), (388, 1.34), (398, 1.86, "snap"), (436, 1.98), (470, 1.98), (476, 2.1), (488, 0.82, "snap"), (500, 1.06), (512, 1.0), (FRAMES, 1.0))
B_SIZE = Track((0, 1), (368, 1), (378, 1.60, "snap"), (404, 1.60), (414, 2.14, "snap"), (436, 2.2), (470, 2.2), (476, 2.3), (488, 0.82, "snap"), (500, 1.06), (512, 1.0), (FRAMES, 1.0))
A_LEAN = Track((0, 20), (52, 20), (66, -16, "out"), (80, 6), (92, 0), (144, 0), (152, -13, "snap"), (176, -8), (200, 0), (430, 0), (446, 12), (470, 14), (486, -24, "snap"), (510, 5), (522, 0),
               (536, -9), (560, -7), (574, 0), (628, 10), (648, 5), (664, 0))
B_LEAN = Track((0, 0), (430, 0), (446, -12), (470, -14), (486, 24, "snap"), (510, -5), (522, 0), (540, 10), (566, 8), (584, 0), (628, -10), (648, -5), (664, 0))
EYES = 692


def pose(t):
    """Two dicts: center x, bottom height, half width, half height, lean in degrees."""
    a_up = a_s = b_up = b_s = 0.0
    for h in A_HOPS:
        u, q = hop(t, *h)
        a_up, a_s = a_up + u, a_s + q
    for h in B_HOPS:
        u, q = hop(t, *h)
        b_up, b_s = b_up + u, b_s + q
    # A rolls in, brakes and looks around. B drops from far above.
    if t < 118:
        a_s += 0.03 * math.sin(t * 0.5) * math.exp(-max(0, t - 66) / 16)
    if 90 < t < 146:  # hears something: looks up slowly
        a_s += 0.16 * smooth(t, 96, 118) * (1 - smooth(t, 138, 147))
    fall = clamp((t - 112) / 34)
    if t < 146:
        b_up = 1300 * (1 - fall * fall)
        b_s += 0.34 * fall if fall > 0 else 0
    elif t < 200:
        k = t - 146
        b_s -= 0.52 * math.exp(-k / 7.5) * math.cos(k * 0.42)
    # Swelling holds its breath, pressing trembles.
    if 436 < t < 476:
        shake = 1.6 * smooth(t, 440, 474)
        a_s += 0.014 * shake * math.sin(t * 2.3)
        b_s += 0.014 * shake * math.sin(t * 2.3 + 2)
        a_up += 0
    if 476 <= t < 500:  # let go like two balloons
        k = (t - 476) / 24
        a_up += 180 * 4 * k * (1 - k)
        b_up += 210 * 4 * k * (1 - k)
        a_s += 0.10 * math.sin(k * 25)
        b_s += 0.10 * math.sin(k * 25 + 1)
    if 500 <= t < 540:
        k = t - 500
        a_s -= 0.30 * math.exp(-k / 6.5) * math.cos(k * 0.46)
        b_s -= 0.30 * math.exp(-k / 6.5) * math.cos(k * 0.46)
    # Sorry: small sag, then side by side.
    a_s -= 0.10 * (smooth(t, 526, 542) - smooth(t, 566, 580))
    b_s -= 0.10 * (smooth(t, 530, 546) - smooth(t, 572, 588))
    if 580 < t < 640:  # shuffle closer in little steps
        q = (t - 580) / 60
        a_up += 13 * abs(math.sin(q * math.pi * 5))
        b_up += 13 * abs(math.sin(q * math.pi * 5 + 0.7)) * (q < 0.95)
    if 632 <= t < 670:  # a soft bump
        k = t - 632
        both = 0.12 * math.exp(-k / 8) * math.sin(k * 0.5)
        a_s += both
        b_s += both
    out = []
    for x, up, st, size, lean in ((A_X(t), a_up, a_s, A_SIZE(t), A_LEAN(t)), (B_X(t), b_up, b_s, B_SIZE(t), B_LEAN(t))):
        st = clamp(st, -0.55, 0.5)
        hh = R * size * (1 + st)
        ww = R * size / math.sqrt(1 + st)
        out.append({"x": x, "up": up, "w": ww, "h": hh, "lean": lean})
    return out


def eyes(t):
    """The last act: the floor is gone, the dots are looking at us."""
    look_x = Track((EYES, 0), (706, 0), (714, -62, "snap"), (740, -62), (748, 62, "snap"), (772, 62), (782, 0, "snap"), (FRAMES, 0))(t)
    look_y = Track((EYES, 0), (782, 0), (790, -6), (FRAMES, -6))(t)
    lids = 1.0
    for at in (699, 727, 760, 806):
        lids = min(lids, abs(clamp((t - at) / 5.0, -1, 1)) ** 1.4)
    wide = 1 + 0.12 * (smooth(t, 782, 790) - smooth(t, 798, 806))
    smile = smooth(t, 806, 813)
    return look_x, look_y, max(0.035, mix(lids, 1.0, smile)), wide, smile


# Drawing -------------------------------------------------------------------------------------------

_grid = None


def ellipse(x, y, cx, cy, w, h, lean):
    a = math.radians(lean)
    dx, dy = x - cx, y - cy
    u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
    k = np.sqrt((u / w) ** 2 + (v / h) ** 2) + 1e-6
    g = np.sqrt((u / (w * w)) ** 2 + (v / (h * h)) ** 2) + 1e-9
    return k * (k - 1) / g, u / w, v / h


def picture(t):
    global _grid
    if _grid is None:
        yy, xx = np.mgrid[0:H, 0:W].astype("f4")
        _grid = xx, yy
    xx, yy = _grid
    turn = smooth(t, EYES - 22, EYES)
    # Background: cool paper with a horizon made only of light.
    top, low = np.array([0.965, 0.972, 0.985], "f4"), np.array([0.895, 0.915, 0.950], "f4")
    q = np.clip((yy - 250) / 700, 0, 1)[:, :, None]
    img = top * (1 - q) + low * q
    # The room blushes while they compete and turns sunny when they notice us.
    heat = 0.30 * smooth(t, 352, 364) + 0.25 * smooth(t, 388, 402) + 0.45 * smooth(t, 414, 474)
    heat *= 1 - smooth(t, 477, 494)
    if heat > 0:
        img = img * (1 - heat) + np.array([1.0, 0.47, 0.36], "f4") * (1.02 - 0.10 * q) * heat
    if turn > 0:
        img = img * (1 - turn) + np.array([1.0, 0.835, 0.28], "f4") * (1.02 - 0.07 * q) * turn
    glow = np.exp(-(((xx - 960) / 900) ** 2 + ((yy - FLOOR) / 230) ** 2))[:, :, None]
    img = img + glow * 0.045 * (1 - turn)
    a, b = pose(min(t, EYES))
    look_x, look_y, lids, wide, smile = eyes(t) if t >= EYES else (0, 0, 1.0, 1.0, 0.0)
    grow = 1 + 0.52 * smooth(t, EYES - 20, EYES + 12)
    mid = (a["x"] + b["x"]) / 2
    lift = mix(0, -96, smooth(t, EYES - 20, EYES + 12))
    fields = []
    for k, d in enumerate((a, b)):
        w, h = d["w"] * grow * wide, d["h"] * grow * lids * wide
        cx = 960 + (d["x"] - mid) * mix(1, 2.25, smooth(t, EYES - 20, EYES + 12)) + (mid - 960) * (1 - turn) + look_x
        base = FLOOR - d["up"]
        cy = mix(base - d["h"], FLOOR - R * 1.52 - 0, turn) + lift + look_y
        cx += math.sin(math.radians(d["lean"])) * d["h"] * 0.55
        if turn < 1:  # shadow on the floor, wide and faint when the dot is high
            high = d["up"] / 260
            sw = d["w"] * (1.02 + 0.55 * high)
            depth = 0.40 * (1 - turn) / (1 + 2.6 * high)
            sx = cx - math.sin(math.radians(d["lean"])) * d["h"] * 0.55
            e = ((xx - sx - 14) / sw) ** 2 + ((yy - FLOOR - 3) / (sw * 0.115 + 5)) ** 2
            img = img * (1 - (depth * np.exp(-e * 1.15))[:, :, None] * np.array([1.0, 0.82, 0.50], "f4"))
        side = -1 if k == 0 else 1
        w *= 1 - 0.13 * clamp(side * look_x / 62)  # the far eye narrows when they look aside
        e = ellipse(xx, yy, cx, cy, w, h, d["lean"] * (1 - turn))
        if smile > 0:  # cheeks come up
            cheek = ellipse(xx, yy, cx, cy + h * mix(2.4, 0.66, smile), w * 1.22, h * 1.12, 0)[0]
            e = (np.maximum(e[0], -cheek), e[1], e[2])
        fields.append(e)
    (da, ua, va), (db, ub, vb) = fields
    # Smooth union while they press and when they lean together.
    k = 1.0 + 34 * (smooth(t, 436, 470) - smooth(t, 474, 478)) + 26 * (smooth(t, 630, 660) - smooth(t, 672, 688))
    m = np.clip(0.5 + 0.5 * (db - da) / k, 0, 1)
    dist = db * (1 - m) + da * m - k * m * (1 - m)
    cover = np.clip(0.5 - dist, 0, 1)[:, :, None]
    u, v = ub * (1 - m) + ua * m, vb * (1 - m) + va * m
    # Almost flat: a breath of light from above, a little bounce from the floor.
    r2 = np.clip(u * u + v * v, 0, 1)
    light = 1.0 + 0.16 * np.exp(-((u + 0.30) ** 2 + (v + 0.46) ** 2) / 0.30) - 0.13 * np.clip(v, 0, 1) ** 2 * (1 - turn) - 0.05 * r2 * (1 - turn)
    body = BLUE * light[:, :, None] + np.array([0.10, 0.10, 0.02], "f4") * (0.55 * np.exp(-((u + 0.30) ** 2 + (v + 0.46) ** 2) / 0.22))[:, :, None] * (1 - 0.6 * turn)
    return img * (1 - cover) + body * cover


def frame(f):
    a0, b0 = pose(f - 0.5)
    a1, b1 = pose(f + 0.5)
    speed = max(abs(p[k] - q[k]) for p, q in ((a0, a1), (b0, b1)) for k in ("x", "up", "w", "h"))
    if f >= EYES - 24:
        speed = max(speed, 12)
    n = int(clamp(speed / 4, 1, 9))
    return fm.grain(np.clip(fm.exposed(picture, f, n, 0.5), 0, 1), f, 0.004, 18)


# Sound ----------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.8, 6000, 1801, 0.01), "hall": s.room(2.2, 5000, 1802, 0.02)})

    def voice(f0, f1, seconds, reed):
        """A dot speaks in glides. reed 0 is round, 1 is nasal."""
        t = s.time(seconds)
        p = t / seconds
        f = f0 * (f1 / f0) ** (p * p * (3 - 2 * p)) * (1 + 0.012 * np.sin(s.TAU * 6.5 * t))
        w = s.TAU * np.cumsum(f) / s.SR
        y = np.sin(w) + (0.10 + 0.35 * reed) * np.sin(2 * w) + (0.05 + 0.22 * reed) * np.sin(3 * w)
        return s.fade(y * np.sin(np.pi * np.clip(p, 0, 1)) ** 0.5, 0.012, 0.05)

    low, high = lambda a, b, n: voice(a, b, n, 0.15), lambda a, b, n: voice(a, b, n, 0.8)
    left, right = -0.4, 0.4
    # Rolls in.
    d.play(s.paint(1.0, lambda p: 220 + 160 * (1 - p), 0.7, lambda p: np.sin(np.pi * p ** 0.6) ** 1.3, 1803), 2, -15, (-0.9, -0.2), room=-12)
    d.play(low(240, 330, 0.16), 74, -14, left, room=-10)
    d.play(low(280, 520, 0.42), 98, -14, left, room=-10)
    # Falls in, scares.
    fall = s.time(0.58)
    d.play(s.fade(np.sin(s.TAU * np.cumsum(1500 * 2 ** (-fall * 3.0)) / s.SR), 0.05, 0.02) * np.linspace(0.2, 1, len(fall)), 112, -19, right, room=-10)
    d.play(s.kick(0.4, 46, 200, 0.5, 26), 146, -1, right, room=-12)
    d.play(s.boing(140, 260, 0.45), 148, -10, right, room=-10)
    d.play(low(420, 1100, 0.20), 147, -9, left, room=-8)
    steps = [(h, "a") for h in A_HOPS] + [(h, "b") for h in B_HOPS]
    scale = {206: ("C4", "C4"), 222: ("E4", "E4"), 244: ("G4", "G4"), 264: ("A4", "A4"), 282: ("G5", "G5"), 301: ("A5", "A5"), 320: ("C6", "C6"), 148: ("C4", "C4"), 342: ("E4", "E4")}
    for (start, length, height), who in steps:
        pan = left if who == "a" else right
        n = scale[start][0]
        f0 = s.hz(n)
        if start != 148:
            d.play((low if who == "a" else high)(f0 * 0.8, f0 * 1.0, 0.20), start, -13, pan, room=-9)
            d.play(s.marimba(n, 0.6, 0.6), start, -13, pan, room=-10)
        d.play(s.kick(0.16, 70, 190, 0.2, 45), start + length, -9 + height / 60, pan, room=-14)
    # Swelling: each breath higher.
    for at, who, f0 in ((352, "a", 160), (368, "b", 210), (388, "a", 230), (404, "b", 300)):
        pan = left if who == "a" else right
        d.play(s.paint(0.22, lambda p: 500 + 1500 * p, 0.9, lambda p: np.sin(np.pi * p) ** 1.2, 1810 + at), at - 2, -16, pan, room=-12)
        d.play((low if who == "a" else high)(f0, f0 * 1.9, 0.26), at, -11, pan, room=-10)
    t = s.time(0.72)
    squeak = np.sin(s.TAU * np.cumsum(520 + 460 * (t / 0.72) ** 2 + 26 * np.sin(s.TAU * 21 * t)) / s.SR) * (0.55 + 0.45 * np.sin(s.TAU * 21 * t)) * (t / 0.72) ** 0.8
    d.play(s.fade(squeak, 0.05, 0.01), 434, -15, 0, room=-10)
    d.play(s.kick(0.3, 90, 700, 0.9, 40), 476, -1, 0, room=-8)
    for who, f0, pan in ((0, 900, (-0.2, -0.8)), (1, 1150, (0.2, 0.8))):  # balloons
        t = s.time(0.42)
        raspberry = np.sign(np.sin(s.TAU * np.cumsum((f0 / 7) * 2 ** (-t * 1.3) * (1 + 0.1 * np.sin(s.TAU * 9 * t))) / s.SR)) * 0.4
        d.play(s.fade(s.band(raspberry, 200, 3200) * np.exp(-t * 3), 0.005, 0.05), 478, -16, pan, room=-12)
    for at, pan in ((500, left), (500, right)):
        d.play(s.kick(0.2, 60, 200, 0.3, 40), at, -6, pan, room=-12)
    # Sorry.
    d.play(low(300, 225, 0.36), 528, -16, -0.5, room=-8)
    d.play(high(340, 262, 0.36), 550, -18, 0.5, room=-8)
    for k in range(5):
        d.play(s.marimba(("C4", "D4", "E4", "G4", "A4")[k], 0.4, 0.5), 584 + k * 11, -17, -0.35 + 0.05 * k, room=-10)
        d.play(s.marimba(("G4", "A4", "C5", "D5", "E5")[k], 0.4, 0.5), 589 + k * 11, -19, 0.35 - 0.05 * k, room=-10)
    d.play(s.kick(0.14, 90, 200, 0.1, 50), 632, -10, 0, room=-12)
    for k, n in enumerate(("F3", "C4", "E4", "A4")):
        d.play(s.strings(n, 1.5, 0.25, 0.7, 0.3, 0.25, 3, 1830 + k), 630, -19, -0.4 + 0.27 * k, hall=-6)
    # They turn to us.
    d.play(s.paint(0.5, lambda p: 500 + 2200 * p, 0.8, lambda p: np.sin(np.pi * p) ** 2, 1840), 670, -20, 0, hall=-10)
    for at in (699, 727, 760, 806):
        d.play(s.add(s.tick(1900, 0.03, 1841 + at), 0.5 * s.tick(900, 0.04, 1842 + at)), at, -12, 0, room=-12)
    d.play(s.boing(420, 300, 0.12), 708, -17, -0.5, room=-10)
    d.play(s.boing(300, 560, 0.14), 742, -17, 0.5, room=-10)
    d.play(s.add(low(330, 440, 0.26), 0.8 * high(415, 554, 0.26)), 783, -12, 0, room=-8)
    for k, n in enumerate(("F2", "C4", "E4", "G4", "C5")):
        d.play(s.add(s.marimba(n, 1.4, 0.6), 0.3 * s.bell(n, 1.4, 0.3)), 806, -14, -0.4 + 0.2 * k, hall=-8)
    return s.master(d.mix(), -16.0, end=0.12)

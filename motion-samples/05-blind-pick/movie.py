"""05 Explainer in three-ink risograph. Two answers, one famous name, one fair choice.

The artwork is drawn in ink space: red is the coral plate, green the teal plate, blue the yellow
plate. Each plate is shifted, screened and multiplied onto paper like a real print.
"""

import math

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import mix, out, phase, smooth, spring

W, H, FPS, FRAMES = 1920, 1080, 60, 840
B = 30  # one beat, 120 BPM
SLAP, SWAPS, TAP, RIP = B * 7, [B * 9, B * 10, B * 11, B * 12], B * 17, B * 22
CRF = 20  # printed dots and grain cost a lot; compared with the source, nothing visible is lost
MARKS = [0, B * 5, B * 9, B * 13, B * 19]
CARD_W, CARD_H = 450, 520
HEAVY = {"wght": 800, "wdth": 100, "opsz": 96}
FONT = "BricolageGrotesque.ttf"

PAPER = np.array([0.965, 0.945, 0.900], "f4")
INKS = np.array([[1.00, 0.36, 0.30], [0.00, 0.52, 0.56], [1.00, 0.80, 0.16]], "f4")


def ink(coral=0.0, teal=0.0, yellow=0.0, stroke=None):
    p = sk.Paint(AntiAlias=True, Color4f=sk.Color4f(coral, teal, yellow, 1))
    if stroke:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeJoin(sk.Paint.kRound_Join)
    return p


DARK = (0.92, 1.0, 0.55)
LINE = 9
_surface = None


# Characters ------------------------------------------------------------------------------------

def eyes(c, x, y, look, blink, mood, gap=74):
    """mood -1 worried, 0 calm, 1 happy"""
    for side in (-1, 1):
        ex = x + side * gap
        if mood > 0.6:
            arc = sk.Path()
            arc.moveTo(ex - 24, y + 8)
            arc.quadTo(ex, y - 26, ex + 24, y + 8)
            c.drawPath(arc, ink(*DARK, stroke=10))
            continue
        c.save()
        c.translate(ex, y)
        c.scale(1, max(0.08, 1 - blink))
        c.drawOval(sk.Rect.MakeLTRB(-27, -34, 27, 34), ink())
        c.drawOval(sk.Rect.MakeLTRB(-27, -34, 27, 34), ink(*DARK, stroke=8))
        c.drawCircle(look[0] * 11, look[1] * 15, 13, ink(*DARK))
        c.restore()
        if mood < 0:
            c.save()
            c.translate(ex, y - 56)
            c.rotate(side * 22 * -mood)
            c.drawLine(-22, 0, 22, 0, ink(*DARK, stroke=9))
            c.restore()


def content(c, kind, reveal):
    """What each answer says, without words: the famous one is loud, the other is thorough."""
    if kind == "famous":
        for k, (w, y) in enumerate(((330, 18), (270, 66), (300, 114))):
            p = phase(reveal, k * 0.2, k * 0.2 + 0.4)
            if p > 0:
                c.drawLine(-165, y, -165 + w * p, y, ink(1, 0, 0, stroke=26))
    else:
        for k, (w, y) in enumerate(((250, 6), (285, 46), (220, 86), (265, 126))):
            p = phase(reveal, k * 0.15, k * 0.15 + 0.4)
            if p > 0:
                c.drawCircle(-152, y, 11, ink(0, 1, 0.9))
                c.drawLine(-118, y, -118 + w * p, y, ink(0, 0.9, 0, stroke=15))


def tag(c, kind, patch, peel):
    """Name tag on the card's lower edge. patch 0..1 covers it, peel 0..1 rolls the patch away."""
    w, h = 344, 104
    c.save()
    c.translate(0, CARD_H / 2 - 26)
    fm.rounded(c, -w / 2, -h / 2, w, h, 22, ink(0, 0, 1) if kind == "famous" else ink())
    fm.rounded(c, -w / 2, -h / 2, w, h, 22, ink(*DARK, stroke=LINE))
    name = fm.text(FONT, "FAMOUS" if kind == "famous" else "UNKNOWN", 60, 0, 1, align=0.5, center=True, axes=HEAVY, tracking=0.02)
    c.drawPath(name.path, ink(*DARK))
    if patch > 0:
        c.save()
        z = mix(2.4, 1, patch)
        c.scale(z, z)
        c.rotate(mix(-24, -3 if kind == "famous" else 3, patch))
        pw, ph = 384, 134
        if peel <= 0:
            fm.rounded(c, -pw / 2, -ph / 2, pw, ph, 14, ink(1, 0.0, 0.0))
            fm.rounded(c, -pw / 2, -ph / 2, pw, ph, 14, ink(*DARK, stroke=LINE))
            for k in range(3):
                mark = fm.text(FONT, "?", 92, (k - 1) * 104, 2, align=0.5, center=True, axes=HEAVY)
                c.drawPath(mark.path, ink(*DARK) if k == 1 else ink(1, 0.45, 0.3))
        else:
            edge = mix(pw / 2, -pw / 2 - 90, peel)  # everything right of the edge has rolled over
            c.save()
            c.clipRect(sk.Rect.MakeLTRB(-pw, -ph, edge, ph))
            fm.rounded(c, -pw / 2, -ph / 2, pw, ph, 14, ink(1, 0, 0))
            fm.rounded(c, -pw / 2, -ph / 2, pw, ph, 14, ink(*DARK, stroke=LINE))
            for k in range(3):
                mark = fm.text(FONT, "?", 92, (k - 1) * 104, 2, align=0.5, center=True, axes=HEAVY)
                c.drawPath(mark.path, ink(*DARK) if k == 1 else ink(1, 0.45, 0.3))
            c.restore()
            roll = min(74, (pw / 2 - edge) * 0.5 + 14)
            c.drawRect(sk.Rect.MakeLTRB(edge, -ph / 2 + 10, edge + 26 + roll * 0.4, ph / 2 + 12), ink(0.5, 0.6, 0.4))
            fm.rounded(c, edge - 4, -ph / 2 - 5, roll, ph + 10, roll / 2.2, ink(0.38, 0, 0))
            fm.rounded(c, edge - 4, -ph / 2 - 5, roll, ph + 10, roll / 2.2, ink(*DARK, stroke=LINE))
        c.restore()
    c.restore()


def card(c, x, y, *, kind, scale=1.0, tilt=0.0, squash=0.0, look=(0, 0), blink=0.0, mood=0.0,
         reveal=1.0, tagged=0.0, patch=0.0, peel=0.0, legs=0.0, ground=930, check=0.0):
    c.save()
    c.translate(x, y + CARD_H / 2 * scale)
    c.rotate(tilt)
    c.scale(scale * (1 + squash * 0.5), scale * (1 - squash))
    c.translate(0, -CARD_H / 2)
    for side in (-1, 1):  # feet
        step = math.sin(legs + (0 if side < 0 else math.pi)) * 16 if legs else 0
        c.drawLine(side * 92, CARD_H / 2 - 10, side * 92 + step, CARD_H / 2 + 74 - abs(step) * 0.4, ink(*DARK, stroke=14))
        c.drawLine(side * 92 + step, CARD_H / 2 + 74 - abs(step) * 0.4, side * 92 + step + 34 * side, CARD_H / 2 + 74 - abs(step) * 0.4, ink(*DARK, stroke=14))
    fm.rounded(c, -CARD_W / 2 + 18, -CARD_H / 2 + 20, CARD_W, CARD_H, 46, ink(*DARK))
    fm.rounded(c, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 46, ink())
    fm.rounded(c, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 46, ink(*DARK, stroke=LINE + 1))
    eyes(c, 0, -148, look, blink, mood)
    c.save()
    c.translate(0, -44)
    content(c, kind, reveal)
    c.restore()
    if tagged > 0:
        c.save()
        c.translate(0, CARD_H / 2 - 26)
        c.scale(tagged, tagged)
        c.translate(0, -CARD_H / 2 + 26)
        tag(c, kind, patch, peel)
        c.restore()
    if check > 0:
        c.save()
        c.translate(CARD_W / 2 - 14, -CARD_H / 2 + 16)
        c.scale(check, check)
        c.rotate(-10)
        c.drawCircle(0, 0, 76, ink(0, 1, 0.9))
        c.drawCircle(0, 0, 76, ink(*DARK, stroke=LINE))
        tick = sk.Path()
        tick.moveTo(-34, 2)
        tick.lineTo(-8, 28)
        tick.lineTo(38, -28)
        c.drawPath(tick, ink(stroke=20))
        c.restore()
    c.restore()


def heart(c, x, y, r, p):
    path = sk.Path()
    path.moveTo(x, y + r * 0.95)
    path.cubicTo(x - r * 1.75, y - r * 0.15, x - r * 0.85, y - r * 1.25, x, y - r * 0.42)
    path.cubicTo(x + r * 0.85, y - r * 1.25, x + r * 1.75, y - r * 0.15, x, y + r * 0.95)
    c.drawPath(path, p)


def hand(c, x, y, press=0.0, tilt=0.0):
    """A pointing hand. (x, y) is the fingertip."""
    c.save()
    c.translate(x, y)
    c.rotate(tilt)
    z = 1 - 0.05 * press
    c.scale(z, z)
    skin, line = ink(0, 0, 0.30), ink(*DARK, stroke=LINE)
    fm.rounded(c, -128, 420, 250, 420, 30, ink(0, 1, 0))
    fm.rounded(c, -128, 420, 250, 420, 30, line)
    fm.rounded(c, -146, 392, 286, 78, 26, ink())
    fm.rounded(c, -146, 392, 286, 78, 26, line)
    palm = sk.Path()
    palm.addRoundRect(fm.rect(-104, 176, 212, 230), 62, 62)
    finger = sk.Path()
    finger.addRoundRect(fm.rect(-44, 0, 80, 300 - 26 * press), 40, 40)
    thumb = sk.Path()
    thumb.addRoundRect(fm.rect(-40, -94, 78, 190), 39, 39)
    m = sk.Matrix()
    m.setRotate(-38)
    m.postTranslate(-112, 268)
    thumb.transform(m)
    whole = sk.Op(sk.Op(palm, finger, sk.kUnion_PathOp), thumb, sk.kUnion_PathOp)
    c.drawPath(whole, skin)
    c.drawPath(whole, line)
    for k in range(3):  # curled fingers
        fm.rounded(c, 26 + k * 0, 178 + k * 62, 92, 66, 33, skin)
        fm.rounded(c, 26 + k * 0, 178 + k * 62, 92, 66, 33, line)
    nail = fm.rect(-20, 18, 34, 44)
    c.drawRoundRect(nail, 17, 20, ink())
    c.restore()


# Staging ---------------------------------------------------------------------------------------

LEFT, RIGHT = 600.0, 1320.0
FLOOR = 640.0


def places(t):
    """x, y-lift and walking phase of (famous, unknown) through the shuffle."""
    x = [LEFT, RIGHT]
    lift = [0.0, 0.0]
    front = 0
    for k, start in enumerate(SWAPS):
        p = smooth(t, start, start + 26)
        if t < start:
            break
        x = [mix(x[0], x[1], p), mix(x[1], x[0], p)]
        if p < 1:
            wave = math.sin(p * math.pi)
            up = k % 2
            lift[up] = 150 * wave
            lift[1 - up] = -46 * wave
            front = 1 - up
            break
    return x, lift, front


def words(c, line, start, stop, y=176, size=170, color=DARK):
    if not start - 2 <= t_now[0] <= stop + 14:
        return
    t = t_now[0]
    run = fm.text(FONT, line, size, W / 2, y, align=0.5, axes=HEAVY, tracking=-0.02)
    groups = [line[:piece.start].count(" ") for piece in run.clusters]
    for piece, group in zip(run.clusters, groups):
        if piece.path.isEmpty():
            continue
        p = spring(t, start + group * B / 2, 17, 6.5)
        leave = phase(t, stop, stop + 10) ** 2
        if p <= 0:
            continue
        l, top, r, b = piece.ink
        cx = (l + r) / 2
        c.save()
        c.translate(cx, y - leave * 420)
        c.rotate((1 - p) * -14)
        c.scale(max(0.001, p), max(0.001, p) * (1 + 0.6 * leave))
        c.translate(-cx, -y)
        c.drawPath(piece.path, ink(*color))
        c.restore()


t_now = [0.0]


def iris(c, t, start, x, y, color):
    """A new sheet of colour opens from a point."""
    p = phase(t, start, start + 20)
    if p <= 0:
        return
    c.drawCircle(x, y, 2300 * p ** 2.2, ink(*color))


def burst(c, x, y, turn, color, spokes=18, reach=1700):
    path = sk.Path()
    for k in range(spokes):
        a, b = turn + k / spokes * 2 * math.pi, turn + (k + 0.5) / spokes * 2 * math.pi
        path.moveTo(x, y)
        path.lineTo(x + math.cos(a) * reach, y + math.sin(a) * reach)
        path.lineTo(x + math.cos(b) * reach, y + math.sin(b) * reach)
        path.close()
    c.drawPath(path, ink(*color))


def shadow(c, x, w, strength=0.35, y=932):
    c.drawOval(sk.Rect.MakeLTRB(x - w / 2, y - 22, x + w / 2, y + 22), ink(0, strength, 0.9))


def draw(c, t):
    t_now[0] = t
    c.drawColor(sk.Color4f(0, 0, 0.92, 1))
    iris(c, t, B * 5 - 14, 960, 1200, (0, 0.55, 0.0))
    iris(c, t, B * 13 - 14, 960, -100, (0.72, 0, 0.0))
    iris(c, t, B * 19 - 14, 960, 640, (0, 0, 0.92))
    if t > B * 19:
        p = out(t, RIP, RIP + 40)
        burst(c, 960, 600, t * 0.0022, (mix(0.12, 0.42, p), 0, 0.92))
    floor = (0, 0.20, 0.92) if t < B * 5 or t > B * 19 else ((0, 0.85, 0) if t < B * 13 else (0.95, 0.0, 0.25))
    rise = 1.0
    for change in (B * 5, B * 13, B * 19):  # each sheet brings its own floor
        if t >= change - 14:
            rise = out(t, change + 2, change + 14)
    if rise > 0:
        c.drawRect(sk.Rect.MakeLTRB(0, mix(H + 10, 906, rise), W, H + 10), ink(*floor))

    (fx, ux), (fl, ul), front = places(t)
    walk = t * 0.55 if any(a - 2 < t < a + 26 for a in SWAPS) else 0.0
    blink = max((1 - abs(t - at) / 5 for at in (52, 190, 262, 430, 560, 742)), default=0)
    blink = max(0.0, blink)

    if t < B * 19:
        order = ("famous", "unknown") if front else ("unknown", "famous")
        for kind in order:
            famous = kind == "famous"
            x, lift = (fx, fl) if famous else (ux, ul)
            land = 24 if famous else 42
            drop = phase(t, land - 20, land)
            y = FLOOR - 1100 * (1 - drop ** 2) - lift * 1.0
            hit = max(0.0, t - land)
            squash = 0.22 * math.exp(-hit / 6) * math.cos(hit * 0.42) if t >= land else -0.10 * (drop > 0)
            look, mood, tilt, scale, check = (0.3 if famous else -0.3, 0.1), 0.0, 0.0, 1.0, 0.0
            if B * 3 < t < B * 6 + 6:  # the crowd already decided
                p = smooth(t, B * 3, B * 4) * (1 - smooth(t, B * 5 + 4, B * 6 + 4))
                mood = p if famous else -p
                look = (0, -0.6) if famous else (-0.9, 0.5 * p)
                tilt = 0 if famous else 3.5 * p
                scale = 1 + (0.06 if famous else -0.09) * p
            if B * 6 + 6 <= t < B * 9:
                jolt = 0.26 * math.exp(-max(0, t - SLAP) / 5) * math.sin((t - SLAP) * 0.6) if t >= SLAP else 0
                squash += jolt
                look = (0, 0.9 * smooth(t, SLAP - 14, SLAP - 4))
            if B * 9 <= t < B * 13:
                look = (0.8 * math.sin((t - B * 9) * 0.21) * (1 if famous else -1), 0.9 * (1 - smooth(t, B * 9, B * 9 + 10)))
                tilt = (fl - ul) * 0.03 * (1 if famous else -1)
            if B * 13 <= t < TAP:  # both hope
                hx = hand_at(t)[0]
                d = (hx - x) / 700
                look = (max(-1, min(1, d)), 0.8)
                near = math.exp(-((hx - x) / 190) ** 2)
                scale = 1 + 0.05 * near
                squash = 0.02 * math.sin(t * 0.3) * near
            if t >= TAP:
                hit = t - TAP
                if famous:
                    tilt = -6 * out(t, TAP + 6, TAP + 24)
                    mood, look = -out(t, TAP + 6, TAP + 20), (-0.9, 0)
                    y += 900 * phase(t, B * 18 + 6, B * 19) ** 2
                else:
                    squash += 0.32 * math.exp(-hit / 6) * math.sin(hit * 0.55)
                    check = spring(t, TAP + 6, 16, 6)
                    mood = 1.0 * (t > TAP + 10)
                    scale = 1 + 0.07 * out(t, TAP + 4, TAP + 20)
            gone = phase(t, B * 18 + 6, B * 18 + 20) if famous else 0
            if t > 6 and gone < 1:
                shadow(c, x, (430 - abs(lift) * 0.7) * min(1, drop + 0.2) * (1 - gone))
            card(c, x, y, kind=kind, scale=scale, tilt=tilt, squash=squash, look=look, blink=blink, mood=mood,
                 reveal=phase(t, land + 6, land + 40), tagged=spring(t, B * 2 + (0 if famous else 8), 18, 6),
                 patch=phase(t, SLAP - 7, SLAP) ** 2, legs=walk, check=check)
            if t >= SLAP - 1 and t < SLAP + 16:
                p = phase(t, SLAP - 1, SLAP + 13)
                for k in range(12):
                    a = k / 12 * 2 * math.pi
                    r0, r1 = mix(210, 330, out(p)), mix(240, 390, out(p))
                    c.drawLine(x + math.cos(a) * r0, 875 + math.sin(a) * r0 * 0.55, x + math.cos(a) * r1, 875 + math.sin(a) * r1 * 0.55, ink(*DARK, stroke=12 * (1 - p) + 0.1))
        # Hearts for the famous name, before anyone has read a line.
        for k in range(9):
            start = B * 3 + k * 6
            p = phase(t, start, start + 44)
            if 0 < p < 1:
                x = LEFT - 330 + (k * 137 % 660)
                y = mix(820, 260 - (k * 53 % 90), out(p, power=2))
                heart(c, x + 20 * math.sin(p * 7 + k), y, 34 * math.sin(math.pi * min(1, p * 1.15 + 0.05)) ** 0.5, ink(1, 0, 0))
    else:
        # The reveal: only the chosen answer, larger.
        enter = spring(t, B * 19 - 1, 26, 9)
        peel = 0.24 * smooth(t, B * 20 + 6, B * 21) + 0.02 * math.sin(t * 0.8) * (B * 21 < t < RIP) if t < RIP else mix(0.24, 1, phase(t, RIP, RIP + 11) ** 1.4)
        hit = t - RIP - 8
        squash = -0.03 * smooth(t, B * 21, RIP) * (1 - phase(t, RIP, RIP + 8)) + (0.24 * math.exp(-hit / 7) * math.sin(hit * 0.5) if hit > 0 else 0)
        happy = t > RIP + 12
        hop = 0.0
        for k in range(3):
            q = phase(t, RIP + 40 + k * B, RIP + 40 + k * B + 22)
            if 0 < q < 1:
                hop = 90 * 4 * q * (1 - q)
        shadow(c, mix(RIGHT, 960, enter), 560 - hop, 0.35, mix(932, 1010, min(1, enter)))
        # The famous one looks in from the side.
        peek = smooth(t, RIP + 44, RIP + 74)
        if peek > 0:
            card(c, mix(2220, 1740, peek), 720, kind="famous", scale=0.92, tilt=-9, look=(-1, 0), mood=0, tagged=1, patch=0,
                 blink=max(0, 1 - abs(t - (RIP + 104)) / 5))
        lead = -7 * math.sin(math.pi * phase(t, B * 19, B * 19 + 16))
        card(c, mix(RIGHT, 960, enter), mix(FLOOR, 660, enter) - hop, kind="unknown", scale=mix(1.07, 1.18, enter), squash=squash, tilt=lead,
             check=1 - phase(t, B * 19, B * 19 + 6), look=(0, 0.9 if t < RIP + 12 else 0), mood=1.0 if happy else 0.0,
             blink=blink, tagged=1, patch=1 if peel < 1 else 0, peel=peel)
        if t > RIP + 6:  # the patch flies off
            q = phase(t, RIP + 6, RIP + 40)
            if q < 1:
                c.save()
                c.translate(700 - 900 * q, 930 - 900 * q + 1500 * q * q)
                c.rotate(-400 * q)
                c.scale(1 - 0.2 * q, math.cos(q * 9) * 0.7 + 0.3)
                fm.rounded(c, -190, -60, 380, 120, 30, ink(0.38, 0, 0))
                fm.rounded(c, -190, -60, 380, 120, 30, ink(*DARK, stroke=LINE))
                c.restore()
            for k in range(26):
                start = RIP + 10 + (k * 7 % 34)
                p = phase(t, start, start + 62)
                if 0 < p < 1:
                    side = 1 if k % 2 else -1
                    x = 960 + side * (300 + (k * 97 % 520)) + 24 * math.sin(p * 6 + k)
                    y = mix(1010, 190 + (k * 61 % 240), out(p, power=2))
                    heart(c, x, y, (30 + k % 3 * 9) * math.sin(math.pi * min(1, p * 1.1 + 0.05)) ** 0.5, ink(1, 0, 0))

    words(c, "Hide the names.", B * 5, B * 8 + 10)
    words(c, "Pick one.", B * 13, B * 18, color=DARK)
    words(c, "Now look.", B * 19, FRAMES + 60)
    if B * 13 - 10 < t < B * 19 + 10:
        x, y, press = hand_at(t)
        hand(c, x, y, press, tilt=(x - 960) * 0.012)


def hand_at(t):
    """Hover left, right, left again, then commit."""
    stops = [(B * 13, 960, 1240), (B * 14, 640, 640), (B * 15, 1340, 640), (B * 16 - 4, 690, 650), (B * 16 + 18, RIGHT, 560), (TAP, RIGHT, 690)]
    # An even number of swaps brings both back to where they began: unknown stands on the right.
    x, y = stops[0][1:]
    for (t0, x0, y0), (t1, x1, y1) in zip(stops, stops[1:]):
        if t >= t0:
            p = smooth(t, t0, t1 - (3 if t1 != TAP else 0)) if t1 != TAP else phase(t, t0, t1) ** 3
            x, y = mix(x0, x1, p), mix(y0, y1, p) - 40 * math.sin(p * math.pi)
    press = phase(t, TAP - 3, TAP) * (1 - phase(t, TAP + 6, TAP + 12))
    y += 6 * math.sin(t * 0.14)
    if t > TAP + 14:
        y += 1000 * phase(t, TAP + 14, TAP + 40) ** 2
    return x, y, press


# Press -----------------------------------------------------------------------------------------

_screens = None


def prepare():
    global _screens, _surface, _fleck
    _surface = fm.Surface(W, H)
    yy, xx = np.mgrid[0:H, 0:W].astype("f4")
    screens = []
    for angle, cell in ((15, 7.6), (75, 7.6), (0, 7.2)):
        a = math.radians(angle)
        u, v = (xx * math.cos(a) + yy * math.sin(a)) / cell, (yy * math.cos(a) - xx * math.sin(a)) / cell
        screens.append(0.5 + 0.25 * (np.cos(2 * np.pi * u) + np.cos(2 * np.pi * v)))
    _screens = np.stack(screens, 2)
    rng = np.random.default_rng(5)
    _fleck = []
    for _ in range(6):  # uneven ink, changed on eights like a new sheet
        plates = []
        for p in range(3):
            fine = cv2.GaussianBlur(rng.standard_normal((H, W), "f4"), (0, 0), 0.9)
            wide = cv2.GaussianBlur(rng.standard_normal((H // 8, W // 8), "f4"), (0, 0), 3)
            wide = cv2.resize(wide / wide.std(), (W, H))
            plates.append(np.clip(1.02 - 0.05 * (1 + 0.5 * wide) - np.maximum(0, fine / fine.std() - 2.15) * 0.75, 0, 1))
        _fleck.append(np.stack(plates, 2))


def press(art, f):
    sheet = f // 8
    rng = np.random.default_rng(900 + sheet)
    shifts = np.array([[2.6, -1.4], [-1.9, 1.7], [0.6, 2.4]]) + rng.normal(0, 0.45, (3, 2))
    y = np.empty_like(art)
    for p in range(3):
        m = np.array([[1, 0, shifts[p, 0]], [0, 1, shifts[p, 1]]], "f4")
        y[:, :, p] = cv2.warpAffine(art[:, :, p], m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    # Tints become dots. Solids and bare paper stay clean.
    dots = np.clip((y - _screens) * 3.4 + 0.5, 0, 1)
    middle = np.clip(np.minimum(y, 1 - y) * 14 - 0.3, 0, 1)
    cover = (y * (1 - middle) + dots * middle) * _fleck[sheet % 6]
    x = np.broadcast_to(PAPER, (H, W, 3)).copy()
    for p in range(3):
        x *= 1 - cover[:, :, p:p + 1] * (1 - INKS[p])
    return x


def frame(f):
    if _screens is None:
        prepare()
    fast = f < 60 or SLAP - 8 < f < SLAP + 4 or B * 9 <= f < B * 13 or TAP - 14 < f < TAP + 6 or RIP - 2 < f < RIP + 40 or f % B < 14
    art = fm.exposed(lambda t: _surface.draw(lambda c: draw(c, t))[:, :, :3], f, 6 if fast else 2)
    return press(art, f)


# Sound -----------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.6, 6500, 501, 0.008)})
    bars = [("C", "E", "G"), ("A", "C", "E"), ("F", "A", "C"), ("G", "B", "D"), ("C", "E", "G"), ("F", "A", "C"), ("G", "B", "D")]
    for bar, chord in enumerate(bars):
        at = bar * 4 * B
        for beat in range(4):
            root = chord[0] if beat % 2 == 0 else chord[2]
            octave = 2 if root in "CDEFG" else 1
            if at + beat * B < B * 26:
                y = s.marimba(f"{root}{octave}", 0.45, 0.3) + 0.5 * s.saw_bass(f"{root}{octave}", 0.45, 260, 12) * np.exp(-s.time(0.45) * 8)
                d.play(y, at + beat * B, -10, 0, room=-20)
                d.play(s.hat(0.04, 510 + beat), at + (beat + 0.5) * B, -19, 0.3)
                if beat % 2:
                    d.play(s.clap(0.16, 511), at + beat * B, -15, 0.1, room=-10)
            if beat % 2 == 1:  # ukulele-like chops
                for k, n in enumerate(chord):
                    pluck = s.piano(f"{n}4", 0.35, 0.9) * np.exp(-s.time(0.35) * 9)
                    d.play(pluck, at + beat * B + k * 0.8, -8, -0.35, room=-12)
    tune = [(0, "E5"), (0.75, "G5"), (1.5, "E5"), (2, "C5"), (3, "D5")]
    for bar in (0, 1, 4, 5):
        for beat, n in tune:
            if bar * 4 + beat < 26:
                shift = {0: 0, 1: -3, 4: 0, 5: -2}[bar]
                f0 = s.hz(n) * 2 ** (shift / 12)
                t = s.time(0.24)
                whistle = np.sin(s.TAU * np.cumsum(f0 * (1 + 0.006 * np.sin(s.TAU * 6 * t))) / s.SR) * np.sin(np.pi * np.clip(t / 0.24, 0, 1)) ** 0.7
                d.play(s.fade(whistle, 0.02, 0.05), (bar * 4 + beat) * B, -13, 0.25, room=-8)
    for land, pan in ((24, -0.4), (42, 0.4)):
        d.play(s.paint(0.3, lambda p: 1500 * 2 ** (-p * 1.6), 0.8, lambda p: p ** 2, 520), land - 18, -20, pan)
        d.play(s.kick(0.22, 62, 190, 0.6, 40), land, -4, pan, room=-14)
    for k in range(9):
        d.play(s.boing(500 + 60 * k, 900 + 90 * k, 0.12), B * 3 + k * 6, -21, -0.5, room=-10)
    sad = s.time(0.7)
    d.play(s.fade(np.sin(s.TAU * np.cumsum(330 * 2 ** (-sad * 0.9)) / s.SR) * np.exp(-sad * 3), 0.02, 0.1), B * 3 + 20, -18, 0.5, room=-8)
    slap = s.band(s.noise(0.12, 530), 500, 6000) * np.exp(-s.time(0.12) * 60)
    d.play(slap, SLAP, 1, 0, room=-6)
    d.play(s.kick(0.2, 80, 260, 0.6, 50), SLAP, -5, 0)
    for k, at in enumerate(SWAPS):
        d.play(s.paint(0.36, lambda p: 700 + 1900 * np.sin(np.pi * p), 0.7, lambda p: np.sin(np.pi * p) ** 2, 540 + k), at, -21, (-0.6, 0.6) if k % 2 else (0.6, -0.6), room=-16)
        for j in range(3):
            d.play(s.tick(700 + 90 * j, 0.04, 545 + j), at + j * 8, -17, 0.3 * (-1) ** j)
    for k, at in enumerate((B * 14, B * 15, B * 16 - 4)):
        d.play(s.marimba(("G4", "A4", "G4")[k], 0.4), at, -12, (-0.4, 0.4, -0.4)[k], room=-10)
    d.play(s.boing(260, 780, 0.3), TAP, -4, 0.3, room=-10)
    d.play(s.kick(0.22, 60, 240, 0.7, 40), TAP, -4, 0.2)
    d.play(s.bell("G5", 0.8), TAP + 8, -14, 0.4, room=-6)
    d.play(s.bell("C6", 1.0), TAP + 14, -14, 0.4, room=-6)
    drum = [s.band(s.noise(0.05, 560 + k), 300, 5000) * np.exp(-s.time(0.05) * 70) for k in range(24)]
    for k, y in enumerate(drum):
        d.play(y, B * 20 + 6 + k * 2.2, -26 + k * 0.5, 0)
    rip = s.noise(0.34, 570) * (0.4 + 0.6 * np.abs(np.sin(s.TAU * 33 * s.time(0.34) ** 1.2)))
    d.play(s.fade(s.band(rip, 900, 7500), 0.005, 0.05), RIP - 2, -14, (0.4, -0.5), room=-14)
    for k, n in enumerate(("C5", "E5", "G5", "C6")):
        d.play(s.add(s.marimba(n, 1.0), 0.5 * s.bell(n, 1.2)), RIP + 10 + k * 3.5, -8, -0.3 + 0.2 * k, room=-6)
    for k in range(3):
        d.play(s.boing(300 + 40 * k, 640 + 60 * k, 0.16), RIP + 40 + k * B, -13, 0, room=-10)
    d.play(s.boing(520, 260, 0.3), RIP + 66, -16, 0.7, room=-10)
    for n, g in (("C3", -8), ("E4", -11), ("G4", -11), ("C5", -10)):
        d.play(s.marimba(n, 1.6) + 0.4 * s.piano(n, 1.6, 0.6), B * 26, g, 0, room=-6)
    out_mix = d.mix()
    return s.master(out_mix, end=0.3)

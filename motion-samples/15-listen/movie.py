"""15 Music made visible, without a word. The score itself is the picture.

Time runs around a disc once in sixteen seconds, pitch runs outwards. The same list of notes drives
the synthesiser and the drawing, so nothing here is guessed from a waveform. Kick, snare and hat own
the rings in the middle.
"""

import functools
import math

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import clamp, mix

W, H, FPS, FRAMES = 1920, 1080, 60, 960
MARKS = [0, 240, 480, 720]
BEAT = 30  # frames: 120 beats a minute, eight bars
CRF = 18
SIZE = 2304  # the disc is drawn flat, then seen by a camera
TOP, LOW = 1000.0, 300.0  # radius of the highest and lowest note
VOICES = {"pad": (0.16, 0.34, 1.00), "bass": (0.62, 0.14, 1.00), "keys": (0.06, 0.92, 0.80), "lead": (1.00, 0.42, 0.08), "bell": (1.00, 0.86, 0.46)}
WIDTH = {"pad": 20, "bass": 40, "keys": 19, "lead": 32, "bell": 18}


# Score -----------------------------------------------------------------------------------------------

NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(n):
    return NAMES[n[0]] + (n[1] == "#") - (n[1] == "b") + 12 * (int(n[-1]) + 1)


@functools.lru_cache(None)
def score():
    """(voice, start beat, beats, note, force)"""
    out = []
    chords = [("D2", "F3 A3 C4 E4"), ("Bb1", "F3 A3 Bb3 D4"), ("F2", "E3 A3 C4 G4"), ("C2", "E3 G3 D4 E4")] * 2
    for bar, (root, notes) in enumerate(chords):
        for n in notes.split():
            out.append(("pad", bar * 4, 3.9, n, 0.5 + 0.06 * bar))
        if bar >= 1:
            for b in ((0, 1.4), (1.5, 0.45), (2.5, 0.9), (3.5, 0.45)) if bar >= 2 else ((0, 1.9), (2, 1.9)):
                high = b[0] == 3.5
                n = root[:-1] + str(int(root[-1]) + 1) if high else root
                out.append(("bass", bar * 4 + b[0], b[1], n, 0.9))
        # Sixteenths climb through the chord; the pattern is five long, so it never lands twice the same.
        tones = notes.split()
        up = tones + [t[:-1] + str(int(t[-1]) + 1) for t in tones[:3]]
        for i in range(16):
            if bar == 0 and i < 8:
                continue
            k = (i * 3) % 7 if bar % 2 == 0 else (i * 2 + 1) % 7
            if bar < 2 and i % 2:
                continue
            out.append(("keys", bar * 4 + i / 4, 0.22, up[k], 0.45 + 0.35 * (i % 5 == 0) + 0.1 * (i % 4 == 0)))
    lead = [(8, 1.5, "A4"), (9.5, 0.5, "C5"), (10, 1, "D5"), (11, 1, "C5"), (12, 1.5, "G4"), (13.5, 0.5, "A4"), (14, 2, "E4"),
            (16, 0.75, "F5"), (16.75, 0.75, "E5"), (17.5, 0.5, "C5"), (18, 1.5, "D5"), (19.5, 0.5, "E5"), (20, 0.75, "F5"), (20.75, 0.75, "G5"), (21.5, 0.5, "F5"), (22, 1, "D5"), (23, 1, "Bb4"),
            (24, 1.5, "C5"), (25.5, 0.5, "D5"), (26, 1, "E5"), (27, 1, "G5"), (28, 3.4, "D5")]
    out += [("lead", a, b, n, 0.9) for a, b, n in lead]
    for a, n in ((3, "D6"), (7, "A5"), (11.5, "C6"), (15, "G5"), (15.5, "C6"), (19, "A5"), (19.5, "D6"), (23, "F6"), (23.5, "D6"), (27, "C6"), (27.5, "G6"), (30, "D6"), (30.5, "A6"), (31, "D7")):
        out.append(("bell", a, 0.9, n, 0.8))
    return tuple(out)


@functools.lru_cache(None)
def beats():
    kick, snare, hat = [], [], []
    for bar in range(8):
        if bar >= 2:
            kick += [bar * 4 + b for b in (0, 1.5, 2.5)] + ([bar * 4 + 3.75] if bar % 2 else [])
            snare += [bar * 4 + b for b in (1, 3)] + ([bar * 4 + 3.5, bar * 4 + 3.75] if bar == 3 else [])
        elif bar == 1:
            kick += [4, 6]
        if bar >= 1:
            hat += [bar * 4 + i / 4 for i in range(16) if bar >= 4 or i % 2 == 0]
    return kick, snare, hat


# Drawing ------------------------------------------------------------------------------------------------

LOWEST, HIGHEST = 34, 98


def radius(note):
    p = (midi(note) - LOWEST) / (HIGHEST - LOWEST)
    return mix(LOW, TOP, p)


def angle(beat):
    return beat / 32 * math.tau - math.pi / 2


def arc_path(r, a0, a1):
    p = sk.Path()
    p.addArc(sk.Rect.MakeLTRB(-r, -r, r, r), math.degrees(a0), math.degrees(a1 - a0))
    return p


def tint(color, k, a=1.0):
    return sk.Color4f(*[min(1.0, c * k) for c in color], a)


def hot(c, t):
    """Only what sounds right now: this is what throws light upwards."""
    now = t / BEAT
    c.translate(SIZE / 2, SIZE / 2)
    for voice, start, long, note, force in score():
        age = now - start
        if age < 0 or age > long + 1.2:
            continue
        r, color = radius(note), VOICES[voice]
        if voice in ("keys", "bell"):
            k = math.exp(-age / 0.34) * (1.5 if voice == "bell" else 1.0)
            a = angle(start)
            c.drawCircle(math.cos(a) * r, math.sin(a) * r, WIDTH[voice] * 0.9, sk.Paint(AntiAlias=True, Color4f=tint(color, k)))
        else:
            k = (0.45 + 0.55 * math.exp(-age / 0.5)) * clamp(1 - (age - long) / 0.6) * (0.4 if voice == "pad" else 1.0)
            a0 = angle(start)
            head = angle(start + min(age, long))
            tail = max(a0, head - 0.55)  # brightest under the arm
            for j in range(6):
                q0, q1 = mix(tail, head, j / 6), mix(tail, head, (j + 1) / 6)
                c.drawPath(arc_path(r, q0, q1 + 0.002), sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=WIDTH[voice] * 0.6, Color4f=tint(color, k * ((j + 1) / 6) ** 1.5)))
    kick, snare, _ = beats()
    for at, rad, color, fall in [(b, 160, (0.8, 0.85, 1.0), 0.28) for b in kick] + [(b, 208, (1.0, 0.16, 0.36), 0.22) for b in snare]:
        if 0 <= now - at < 1.2:
            k = math.exp(-(now - at) / fall)
            c.drawCircle(0, 0, rad if rad > 180 else 70, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=14, Color4f=tint(color, 0.9 * k)))


def disc(c, t):
    """The record of the piece, seen from above. t in frames."""
    now = t / BEAT
    c.translate(SIZE / 2, SIZE / 2)
    c.drawCircle(0, 0, TOP + 40, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.016, 0.019, 0.050, 1)))
    c.drawCircle(0, 0, TOP + 40, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=3, Color4f=sk.Color4f(0.4, 0.5, 1, 0.4)))
    # Staves: twelve faint rings to an octave, D brighter. Bars and beats as spokes.
    for m in range(LOWEST, HIGHEST + 1):
        r = mix(LOW, TOP, (m - LOWEST) / (HIGHEST - LOWEST))
        k = 0.17 if m % 12 == 2 else 0.055
        c.drawCircle(0, 0, r, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=1.6, Color4f=sk.Color4f(0.6, 0.7, 1, k)))
    for b in range(32):
        a = angle(b)
        k, inner = (0.26, LOW - 26) if b % 4 == 0 else (0.09, LOW)
        c.drawLine(math.cos(a) * inner, math.sin(a) * inner, math.cos(a) * (TOP + 16), math.sin(a) * (TOP + 16), sk.Paint(AntiAlias=True, StrokeWidth=1.8, Color4f=sk.Color4f(0.6, 0.7, 1, k)))
    for voice, start, long, note, force in score():
        color = VOICES[voice]
        r = radius(note)
        a0, a1 = angle(start), angle(start + long)
        age = now - start
        wide = WIDTH[voice]
        if age < 0:  # still to come: only a pencil mark
            near = clamp(1 + age / 3)
            k = 0.13 + 0.32 * near ** 2
            if voice in ("keys", "bell"):
                am = angle(start)
                c.drawCircle(math.cos(am) * r, math.sin(am) * r, wide * 0.42, sk.Paint(AntiAlias=True, Color4f=tint(color, 0.8, k)))
            else:
                c.drawPath(arc_path(r, a0, a1), sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=3.4, StrokeCap=sk.Paint.kRound_Cap, Color4f=tint(color, 0.8, k)))
            continue
        sounding = age < long
        glow = 1.0 if sounding else math.exp(-(age - long) / 1.6)
        glow = max(glow, 0.8 * fm.smooth(t, 880, 940))  # at the end the whole piece is there at once
        rest = 0.46
        k = rest + (1 - rest) * glow
        if voice in ("keys", "bell"):
            hit = math.exp(-age / 0.45)
            am = angle(start)
            x, y = math.cos(am) * r, math.sin(am) * r
            size = wide * (0.62 + 0.25 * force + 0.9 * hit)
            c.drawCircle(x, y, size, sk.Paint(AntiAlias=True, Color4f=tint(color, 0.55 * k + 1.3 * hit)))
            if age < 2.2:  # the sound leaves as a ring
                q = age / 2.2
                c.drawCircle(x, y, size + (120 if voice == "bell" else 46) * (1 - (1 - q) ** 2.4), sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=3.4 * (1 - q) + 0.4, Color4f=tint(color, 1.0, 0.75 * (1 - q) ** 1.6)))
        else:
            end = a0 + (a1 - a0) * min(1.0, age / long)
            shake = 0.0
            if sounding and voice in ("lead", "bass"):  # the string swings while it sounds
                shake = (16 if voice == "bass" else 13) * math.exp(-age / long * 1.2)
            if shake:
                p = sk.Path()
                n = max(8, int((end - a0) * r / 5))
                for i in range(n + 1):
                    a = a0 + (end - a0) * i / n
                    w = math.sin((a - a0) * r / (34 if voice == "bass" else 22) - t * 0.9) * shake * max(0.0, math.sin(math.pi * i / n)) ** 0.6
                    q = (math.cos(a) * (r + w), math.sin(a) * (r + w))
                    p.lineTo(*q) if i else p.moveTo(*q)
            else:
                p = arc_path(r, a0, end)
            body = wide * (1.0 if voice != "pad" else 0.8) * (1 + 0.35 * math.exp(-age / 0.35))
            level = (0.42 if voice == "pad" else 0.85) * k
            c.drawPath(p, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=body, StrokeCap=sk.Paint.kRound_Cap, StrokeJoin=sk.Paint.kRound_Join, Color4f=tint(color, level)))
            if voice == "lead":
                c.drawPath(p, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=body * 0.34, StrokeCap=sk.Paint.kRound_Cap, StrokeJoin=sk.Paint.kRound_Join, Color4f=sk.Color4f(1, 0.93, 0.78, 0.9 * k)))
    # Rhythm lives inside.
    kick, snare, hat = beats()
    for b in hat:
        a = angle(b)
        done = now >= b
        hit = math.exp(-(now - b) / 0.16) if done else 0
        k = (0.42 if done else 0.10) + 1.2 * hit
        c.drawLine(math.cos(a) * (250 - 10 * hit), math.sin(a) * (250 - 10 * hit), math.cos(a) * (266 + 16 * hit), math.sin(a) * (266 + 16 * hit), sk.Paint(AntiAlias=True, StrokeWidth=3.2, StrokeCap=sk.Paint.kRound_Cap, Color4f=tint((0.75, 0.82, 1), k)))
    for b in snare:
        a = angle(b)
        done = now >= b
        hit = math.exp(-(now - b) / 0.25) if done else 0
        c.save()
        c.rotate(math.degrees(a))
        e = 11 + 9 * hit
        c.drawRect(sk.Rect.MakeXYWH(208 - e, -e, 2 * e, 2 * e), sk.Paint(AntiAlias=True, Color4f=tint((1.0, 0.30, 0.46), (0.75 if done else 0.14) + 1.0 * hit)))
        c.restore()
        if done and now - b < 1:
            q = now - b
            c.drawCircle(0, 0, 208 + 60 * q, sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=5 * (1 - q), Color4f=tint((1.0, 0.30, 0.46), 0.9, 0.7 * (1 - q) ** 2)))
    pump = 0.0
    for b in kick:
        a = angle(b)
        done = now >= b
        hit = math.exp(-(now - b) / 0.30) if done else 0
        pump = max(pump, hit)
        c.drawCircle(math.cos(a) * 160, math.sin(a) * 160, 11 + 10 * hit, sk.Paint(AntiAlias=True, Color4f=tint((0.95, 0.96, 1), (0.72 if done else 0.13) + 0.6 * hit)))
        if done and now - b < 1.4:
            q = (now - b) / 1.4
            c.drawCircle(0, 0, 100 + 940 * (1 - (1 - q) ** 2), sk.Paint(AntiAlias=True, Style=sk.Paint.kStroke_Style, StrokeWidth=16 * (1 - q) ** 2 + 0.5, Color4f=sk.Color4f(0.55, 0.62, 1, 0.16 * (1 - q) ** 1.5)))
    c.drawCircle(0, 0, 62 + 26 * pump, sk.Paint(AntiAlias=True, Color4f=tint((0.95, 0.96, 1), 0.55 + 0.7 * pump)))
    c.drawCircle(0, 0, 30 + 8 * pump, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.02, 0.02, 0.06, 1)))
    # The arm: a blade of light with a wake.
    a = math.degrees(angle(now))
    c.save()
    c.rotate(a)
    wake = sk.GradientShader.MakeSweep(0, 0, [sk.ColorSetARGB(0, 120, 150, 255), sk.ColorSetARGB(0, 120, 150, 255), sk.ColorSetARGB(44, 120, 150, 255)], [0.0, 0.93, 1.0])
    c.drawCircle(0, 0, TOP + 16, sk.Paint(AntiAlias=True, Shader=wake))
    c.drawLine(88, 0, TOP + 30, 0, sk.Paint(AntiAlias=True, StrokeWidth=5, StrokeCap=sk.Paint.kRound_Cap, Color4f=sk.Color4f(1, 1, 1, 1)))
    c.restore()


CAMERA = {  # frame: distance, tilt, turn, look-at in disc units, roll
    0: (1.00, 60, 148, (0.06, -0.50), 0),
    240: (1.12, 62, 50, (0.44, 0.04), 0),
    480: (1.36, 57, -54, (0.02, 0.36), 0),
    720: (1.78, 48, -184, (-0.20, 0.02), 0),
    960: (2.70, 0, -360, (0.0, 0.0), 0),
}


def spline(t, pick):
    keys = sorted(CAMERA)
    v = [np.array(pick(CAMERA[k]), "f8") for k in keys]
    i = int(clamp(np.searchsorted(keys, t, "right") - 1, 0, len(keys) - 2))
    p = clamp((t - keys[i]) / (keys[i + 1] - keys[i]))
    a, b = v[i], v[i + 1]
    ma = (b - v[max(0, i - 1)]) / (2 if i > 0 else 1)
    mb = (v[min(len(v) - 1, i + 2)] - a) / (2 if i + 2 < len(v) else 1e9)
    h = ((1 + 2 * p) * (1 - p) ** 2, p * (1 - p) ** 2, p * p * (3 - 2 * p), p * p * (p - 1))
    return h[0] * a + h[1] * ma + h[2] * b + h[3] * mb


def lens(t):
    """Homography from the flat disc to the frame, plus depth for focus."""
    far, tilt, turn = (float(spline(t, lambda v, i=i: v[i])) for i in range(3))
    look = spline(t, lambda v: v[3])
    a, b = math.radians(turn), math.radians(-tilt)  # near side at the bottom of the frame
    # World: disc in the xy plane, one unit = TOP. Camera looks at 'look' from above, leaning back.
    rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    r = rx @ rz
    center = np.array([look[0], look[1], 0])
    f = 1.28 * H
    k = np.array([[f, 0, W / 2], [0, f, H / 2], [0, 0, 1]])
    # point p on the disc: camera = r (p - center) + (0, 0, far)
    m = np.column_stack([r[:, 0], r[:, 1], -r @ center + np.array([0, 0, far])])
    unit = np.array([[1 / TOP, 0, -SIZE / 2 / TOP], [0, 1 / TOP, -SIZE / 2 / TOP], [0, 0, 1]])
    up = k @ (r @ np.array([0, 0, -1.0]))  # what one unit of height adds, before the divide
    return k @ m @ unit, far, up


_surface = None


def picture(t):
    global _surface
    if _surface is None:
        _surface = fm.Surface(SIZE, SIZE)
    flat = _surface.draw(lambda c: disc(c, t))[:, :, :3].astype("f4")
    m, _, _ = lens(t)
    return cv2.warpPerspective(flat, m, (W, H), flags=cv2.INTER_LINEAR)


_half = None


def curtains(t):
    """Light rising from the notes that sound: the hot parts repeated at growing heights."""
    global _half
    if _half is None:
        _half = fm.Surface(SIZE // 2, SIZE // 2)

    def go(c):
        c.scale(0.5, 0.5)
        hot(c, t)

    flat = _half.draw(go)[:, :, :3].astype("f4")
    m, _, up = lens(t)
    total = np.zeros((H // 2, W // 2, 3), "f4")
    n = 44
    for j in range(n):
        z = 0.30 * (j / n) ** 1.25
        lifted = m.copy()
        lifted[:, 2] += up * z
        lifted = np.diag([0.5, 0.5, 1.0]) @ lifted @ np.diag([2.0, 2.0, 1.0])
        total += cv2.warpPerspective(flat, lifted, (W // 2, H // 2), flags=cv2.INTER_LINEAR) * (1 - j / n) ** 1.8
    return cv2.resize(cv2.GaussianBlur(total, (0, 0), 2.2), (W, H), interpolation=cv2.INTER_CUBIC) * 0.15


def frame(f):
    x = fm.exposed(picture, f, 3, 0.5)
    m, _, _ = lens(f)
    inv = np.linalg.inv(m)
    yy, xx = np.mgrid[0:H, 0:W].astype("f4")
    depth = 1.0 / np.clip(inv[2, 0] * xx + inv[2, 1] * yy + inv[2, 2], 1e-4, None)  # distance along the view
    depth = depth / depth[H // 2, W // 2]
    # Shallow focus: only the part under the lens is sharp.
    blur1, blur2 = cv2.GaussianBlur(x, (0, 0), 2.6), cv2.GaussianBlur(x, (0, 0), 7.5)
    away = np.abs(1 - 1 / np.clip(depth, 0.2, 9)) * 5.0
    a, b = np.clip(away, 0, 1)[:, :, None], np.clip(away - 1, 0, 1)[:, :, None]
    x = (x * (1 - a) + blur1 * a) * (1 - b) + blur2 * b
    x = x + np.clip(curtains(f), 0, None)
    # Light spills on the air above the disc.
    low = cv2.resize(np.clip(x - 0.10, 0, None), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    glow = cv2.GaussianBlur(low, (0, 0), 3) * 0.50 + cv2.GaussianBlur(low, (0, 0), 11) * 0.55 + cv2.GaussianBlur(low, (0, 0), 42) * 0.75
    x = x + cv2.resize(glow, (W, H), interpolation=cv2.INTER_CUBIC)
    r = np.hypot((xx - W / 2) / W, (yy - H / 2) / W)
    base = np.array([0.012, 0.014, 0.034], "f4") * (1.5 - 1.6 * r)[:, :, None]
    x = (x + base) * (1 - 0.55 * r ** 1.8)[:, :, None]
    x = 1 - np.exp(-1.75 * np.clip(x, 0, None))
    return fm.grain(np.clip(x * 1.10, 0, 1), f, 0.007, 15)


# Sound ------------------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.7, 6500, 1501, 0.008), "hall": s.room(2.8, 5200, 1502, 0.025)}, tail=2.5)
    turn = lambda beat: 0.7 * math.sin(beat / 32 * math.tau)  # noqa: E731  the arm carries the sound round the room
    seen = {}

    def tone(kind, note, seconds):
        key = kind, note, round(seconds, 3)
        if key not in seen:
            t = s.time(seconds)
            f = s.hz(note)
            if kind == "keys":  # two sine partials and a wooden start
                y = np.sin(s.TAU * f * t + 1.6 * np.exp(-t * 14) * np.sin(s.TAU * f * 3 * t)) * np.exp(-t * 4.2)
                y = s.add(y, 0.10 * s.tick(3200, 0.012, 1503))
            else:  # lead: soft saw, opened by a filter
                y = sum(np.sin(s.TAU * f * k * t + 0.9 * np.sin(s.TAU * 5.2 * t) * np.clip(t * 2.2 - 0.5, 0, 1) * 0.16 * k) / k * np.exp(-((k - 1) / (3.4 + 5 * np.exp(-t * 5))) ** 2) for k in range(1, 16) if f * k < 15000)
                y = y * np.minimum(1, t / 0.012) * np.exp(-t * 0.55)
            seen[key] = s.fade(y, 0.003, 0.09)
        return seen[key]

    for voice, start, long, note, force in score():
        at, n, pan = start * BEAT, long * BEAT / FPS, turn(start)
        if voice == "pad":
            d.play(s.strings(note, n + 0.5, 0.35, 0.6, 0.30, 0.2, 5, 1510 + midi(note)), at, -21 + 5 * (force - 0.5), pan * 0.4, hall=-8)
        elif voice == "bass":
            d.play(s.saw_bass(note, n + 0.03, 420, 7), at, -8, 0, room=-24)
        elif voice == "keys":
            d.play(tone("keys", note, 0.9), at, -17 + 7 * (force - 0.5), pan, room=-12, hall=-13)
        elif voice == "lead":
            d.play(tone("lead", note, n + 0.10), at, -11, pan * 0.5, room=-14, hall=-10)
        else:
            d.play(s.bell(note, 2.4, 0.8), at, -18, -pan, hall=-5)
    kick, snare, hat = beats()
    for b in kick:
        d.play(s.kick(0.36, 44, 190, 0.35, 28), b * BEAT, -3, 0)
    for i, b in enumerate(snare):
        d.play(s.add(s.clap(0.28, 1520 + i), 0.5 * s.kick(0.10, 170, 300, 0, 40)), b * BEAT, -12 if b % 1 == 0 else -17, 0.05, room=-13)
    for i, b in enumerate(hat):
        d.play(s.hat(0.045 if b % 1 != 0.5 else 0.11, 1540 + i % 8), b * BEAT, -22 + 3 * (b % 1 == 0.5) - 2 * (b % 0.5 != 0), turn(b) * 0.6)
    d.play(s.paint(1.9, lambda p: 400 + 5200 * p ** 2, 1.0, lambda p: p ** 2.2, 1560), 8 * BEAT - 114, -19, (-0.5, 0.5), hall=-12)
    d.play(s.paint(1.9, lambda p: 400 + 6200 * p ** 2, 1.0, lambda p: p ** 2.2, 1561), 16 * BEAT - 114, -18, (0.5, -0.5), hall=-12)
    return s.master(d.mix(), -14.5, end=0.5)

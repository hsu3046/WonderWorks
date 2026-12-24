"""16 One thread, never cut. Three pictures and three words stitched on linen in a single pass."""

import math

import numpy as np
import skia as sk
from scipy.interpolate import PchipInterpolator

import draw2d as fm
import grade
import line as path
import synth as s
from draw2d import clamp, mix, smooth

W, H, FPS, FRAMES = 1920, 1080, 60, 840
MARKS = [0, 236, 440, 668]
STITCH, THICK = 25.0, 18.0
WEIGHT = 2.0  # canvas pixels between samples of the line

_points, _marks = path.compose()
LINE = path.spline(_points, WEIGHT)
_control = np.array(_points)
TOTAL = len(LINE) * WEIGHT


def _reach():
    """Length along the line at each named point."""
    found, start = {}, 0
    for name, k in _marks.items():
        near = np.hypot(*(LINE[start:] - _control[k]).T)
        start += int(np.argmax(near < 14) if (near < 14).any() else near.argmin())
        found[name] = start * WEIGHT
    return found


AT = _reach()
CLOCK = PchipInterpolator(
    [-4, 34, 62, 122, 238, 276, 344, 440, 482, 556, 664, 700, FRAMES + 4],
    [560, 800, AT["bubble"] + 420, AT["Language"], AT["tag"] - 3050, AT["tag"], AT["Price"], AT["globe"] - 3650, AT["globe"], AT["Region"], TOTAL - 2300, TOTAL - 600, TOTAL - 2])

# x, y, scale. The camera leads the writing a little and never whips.
CAMERA = [(0, 330, 880, 1.75), (58, 640, 640, 1.05), (110, 1200, 530, 0.86), (180, 2350, 600, 0.76), (232, 2900, 700, 0.74), (268, 1700, 1080, 0.70), (318, 1260, 1290, 0.96),
          (380, 2060, 1310, 0.86), (436, 2500, 1370, 0.80), (474, 1500, 1800, 0.72), (524, 1000, 2040, 0.94), (590, 1950, 2060, 0.84), (650, 2480, 1960, 0.72), (728, 2170, 1255, 0.4365), (FRAMES, 2170, 1245, 0.452)]
_shot = [PchipInterpolator([k[0] for k in CAMERA], [k[n] if n < 3 else math.log(k[n]) for k in CAMERA]) for n in (1, 2, 3)]


def shot(t):
    """Camera, eased twice so its speed changes slowly."""
    span = np.clip(np.linspace(t - 13, t + 13, 14), 0, FRAMES)
    x, y, z = (float(np.mean(part(span))) for part in _shot)
    return x, y, math.exp(z)


def at(length):
    k = clamp(length / WEIGHT, 0, len(LINE) - 1.001)
    n = int(k)
    return LINE[n] + (LINE[n + 1] - LINE[n]) * (k - n)


# Materials --------------------------------------------------------------------------------------

STOPS = [(0.0, "#D6F1FF"), (0.10, "#9ADBFF"), (0.20, "#6CC6FF"), (0.30, "#4FE0DC"), (0.44, "#7BE58E"), (0.56, "#FFE066"), (0.68, "#FFB03B"), (0.80, "#FF7A4D"), (0.92, "#FF5C86"), (1.0, "#E58CFF")]


def _thread():
    """Color of every stitch, light and dark versions."""
    n = int(TOTAL / STITCH) + 1
    u = np.arange(n) / n
    value = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for _, c in STOPS])
    base = np.stack([np.interp(u, [p for p, _ in STOPS], value[:, k]) for k in range(3)], 1)
    rng = np.random.default_rng(160)
    return base * rng.uniform(0.93, 1.05, (n, 1))


THREAD = _thread()
TILE = 1200
_linen = None


def linen():
    """A seamless piece of indigo linen: two sets of uneven yarns passing over and under."""
    rng = np.random.default_rng(161)
    n = 100  # yarns per tile
    pitch = TILE / n
    yy, xx = np.mgrid[0:TILE, 0:TILE].astype("f4")

    def soft(k, power):
        spec = np.fft.rfft(rng.standard_normal(TILE))
        spec *= np.exp(-(np.arange(len(spec)) / k) ** 2)
        y = np.fft.irfft(spec, TILE)
        return y / y.std() * power

    wander = np.stack([soft(9, 1.1) for _ in range(n)])
    girth = np.stack([1 + soft(26, 0.13) + rng.normal(0, 0.09) for _ in range(n)])
    tone = rng.normal(0, 0.10, n)

    def yarns(a, b):
        """Height, side slope and tone of yarns running along b."""
        k = np.floor(a / pitch).astype(int) % n
        along = b.astype(int) % TILE
        off = (a % pitch) - pitch / 2 - wander[k, along]
        q = off / (pitch * 0.54 * girth[k, along])
        return np.clip(1 - q * q, 0, 1) ** 0.5, q, tone[k], k

    h1, q1, t1, k1 = yarns(xx, yy)
    h2, q2, t2, k2 = yarns(yy, xx)
    over = ((k1 + k2) % 2 == 0)
    bump1 = np.cos(np.pi * (yy % pitch / pitch - 0.5))
    bump2 = np.cos(np.pi * (xx % pitch / pitch - 0.5))
    top = np.where(over, h1 * (0.55 + 0.45 * bump1), h2 * (0.55 + 0.45 * bump2))
    slope = np.where(over, q1, q2)
    shade = 0.42 + 0.62 * top - 0.20 * slope + np.where(over, t1, t2)
    twist = np.where(over, np.sin((yy * 1.0 + xx * 1.6) * 2 * np.pi / 4.0), np.sin((xx * 1.0 + yy * 1.6) * 2 * np.pi / 4.0))
    shade += 0.05 * twist + rng.normal(0, 0.03, shade.shape)
    shade = np.clip(shade, 0.05, 1.5)[:, :, None]
    color = np.array([0.115, 0.150, 0.330]) * shade + np.array([0.02, 0.022, 0.03]) * (shade > 0.95)
    y = np.zeros((TILE, TILE, 4), "u1")
    y[:, :, :3] = np.clip(color * 255 + rng.uniform(-0.5, 0.5, color.shape), 0, 255)
    y[:, :, 3] = 255
    return sk.Image.fromarray(y, colorType=sk.kRGBA_8888_ColorType).withDefaultMipmaps()


def tint(c, k=1.0, a=1.0, white=0.0):
    r, g, b = (min(1.0, float(v) * k * (1 - white) + white) for v in c)
    return sk.Color4f(r, g, b, a)


def stitches(c, length, view, scale):
    """Every stitch up to a length, in the order it was sewn, so later ones lie on top."""
    done = length / STITCH
    count = int(done) + 1
    x0, y0, x1, y1 = view
    body = sk.Paint(AntiAlias=True)
    body.setStyle(sk.Paint.kStroke_Style)
    body.setStrokeCap(sk.Paint.kRound_Cap)
    fine = scale > 0.6
    near = LINE[np.minimum((np.arange(count) * STITCH / WEIGHT).astype(int), len(LINE) - 1)]
    seen = (near[:, 0] > x0 - 60) & (near[:, 0] < x1 + 60) & (near[:, 1] > y0 - 60) & (near[:, 1] < y1 + 60)
    for k in np.nonzero(seen)[0]:
        a = at(k * STITCH + 2.5)
        part = min(1.0, done - k)
        b = at(k * STITCH + 2.5 + (STITCH - 5) * part)
        dx, dy = b - a
        size = math.hypot(dx, dy)
        if size < 0.5:
            continue
        ux, uy = dx / size, dy / size
        base = THREAD[min(k, len(THREAD) - 1)]
        # Shadow in the cloth, then body, core and sheen. Light comes from the upper left.
        for off, wide, color in ((5.0, THICK + 5, sk.Color4f(0.01, 0.015, 0.05, 0.42)), (0.0, THICK, tint(base, 0.50))):
            body.setColor4f(color, None)
            body.setStrokeWidth(wide)
            c.drawLine(float(a[0]) + off * 0.6, float(a[1]) + off, float(b[0]) + off * 0.6, float(b[1]) + off, body)
        nx, ny = -uy, ux
        if nx * -0.55 + ny * -0.83 < 0:
            nx, ny = -nx, -ny
        facing = nx * -0.55 + ny * -0.83
        for lift, wide, color in ((1.6, THICK * 0.72, tint(base, 0.86)), (3.2, THICK * 0.36, tint(base, 1.05, 1, 0.10 + 0.16 * facing))):
            body.setColor4f(color, None)
            body.setStrokeWidth(wide)
            q = lift * (0.5 + 0.5 * facing)
            c.drawLine(float(a[0] + nx * q + ux), float(a[1] + ny * q + uy), float(b[0] + nx * q - ux), float(b[1] + ny * q - uy), body)
        if fine:  # plies
            body.setStrokeWidth(1.7)
            body.setColor4f(tint(base, 0.42, 0.55), None)
            r = THICK * 0.42
            for j in range(3):
                m = a + (b - a) * (0.2 + 0.3 * j)
                c.drawLine(float(m[0] - ux * 4 - nx * r), float(m[1] - uy * 4 - ny * r), float(m[0] + ux * 4 + nx * r), float(m[1] + uy * 4 + ny * r), body)


def heading(t):
    """Where the needle points: the recent direction of travel, without the wobble of small loops."""
    here = at(float(CLOCK(t)))
    past = np.mean([at(float(CLOCK(max(-4, t - q)))) for q in np.linspace(1, 15, 12)], 0)
    d = here - past
    return here, math.atan2(d[1], d[0]) if math.hypot(*d) > 1 else 0.0


def needle(c, x, y, angle, base, lift):
    """Steel needle, eye at the back. The thread leaves the cloth at x, y."""
    size = 430.0
    hx, hy = math.cos(angle), math.sin(angle)
    ex, ey = x + hx * 46 + 0.1 * lift * hy, y + hy * 46 - lift * 0.4
    dark = sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.0, 0.005, 0.03, 0.5), MaskFilter=sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, 7))
    shape = sk.Path()
    shape.moveTo(-8, 0)
    shape.cubicTo(-8, -10, 20, -11, 60, -9)
    shape.cubicTo(200, -8, 330, -6, size, 0)
    shape.cubicTo(330, 6, 200, 8, 60, 9)
    shape.cubicTo(20, 11, -8, 10, -8, 0)
    shape.close()
    eye = sk.Path()
    eye.addRoundRect(fm.rect(8, -4, 44, 8), 4, 4)
    body = sk.Op(shape, eye, sk.kDifference_PathOp)
    c.save()
    c.translate(ex + 14 + lift * 0.35, ey + 22 + lift * 0.5)
    c.rotate(math.degrees(angle))
    c.drawPath(body, dark)
    c.restore()
    # Slack thread from the last stitch into the eye.
    slack = sk.Path()
    slack.moveTo(x, y)
    slack.cubicTo(x + hx * 14 - hy * 16, y + hy * 14 + hx * 16, x + hx * 34 + hy * 10, y + hy * 34 - hx * 10, ex + hx * 28, ey + hy * 28)
    for wide, color in ((THICK * 0.9, tint(base, 0.5)), (THICK * 0.6, tint(base, 0.9)), (THICK * 0.24, tint(base, 1.0, 1, 0.25))):
        p = sk.Paint(AntiAlias=True, Color4f=color)
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeWidth(wide)
        c.drawPath(slack, p)
    c.save()
    c.translate(ex, ey)
    c.rotate(math.degrees(angle))
    up = math.cos(angle + 0.6)  # which side of the shaft faces the light
    tones = [0.98, 0.72, 0.30, 0.16, 0.46]
    if up < 0:
        tones.reverse()
    shader = sk.GradientShader.MakeLinear([sk.Point(0, -10), sk.Point(0, 10)], [sk.ColorSetARGB(255, int(v * 240), int(v * 247), int(v * 255)) for v in tones], [0, 0.28, 0.55, 0.78, 1])
    c.drawPath(body, sk.Paint(AntiAlias=True, Shader=shader))
    c.drawPath(eye, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.02, 0.02, 0.06, 0.9), Style=sk.Paint.kStroke_Style, StrokeWidth=1.6))
    c.drawLine(44, 0, 30, 0, sk.Paint(AntiAlias=True, Color4f=tint(base, 0.85), Style=sk.Paint.kStroke_Style, StrokeWidth=7))
    c.restore()


def draw(c, t):
    global _linen
    if _linen is None:
        _linen = linen()
    x, y, z = shot(t)
    c.save()
    c.translate(W / 2, H / 2)
    c.rotate(1.1 * math.sin(t * 0.011 + 0.4) * (1 - smooth(t, 660, 730)))
    c.scale(z, z)
    c.translate(-x, -y)
    cloth = _linen.makeShader(sk.TileMode.kRepeat, sk.TileMode.kRepeat, sk.SamplingOptions(sk.FilterMode.kLinear, sk.MipmapMode.kLinear))
    c.drawPaint(sk.Paint(Shader=cloth))
    # Slow differences in the dye keep the repeat from showing.
    for k in range(7):
        a, b = 700 * k - 200, 1237 + 900 * math.sin(k * 2.3)
        shade = sk.GradientShader.MakeRadial(sk.Point(a, b), 1000, [sk.ColorSetARGB(46, *((8, 8, 34) if k % 2 else (92, 116, 190))), sk.ColorSetARGB(0, 40, 50, 90)])
        c.drawCircle(a, b, 1000, sk.Paint(Shader=shade))
    length = float(CLOCK(t))
    half = W / 2 / z * 1.05, H / 2 / z * 1.08
    stitches(c, length, (x - half[0], y - half[1], x + half[0], y + half[1]), z)
    head, angle = heading(t)
    base = THREAD[min(int(length / STITCH), len(THREAD) - 1)]
    needle(c, float(head[0]), float(head[1]), angle, base, 14 + 12 * math.sin(length / 160))
    c.restore()


_surface = None
_light = None


def frame(f):
    global _surface, _light
    if _surface is None:
        _surface = fm.Surface(W, H)
        yy, xx = np.mgrid[0:H, 0:W].astype("f4")
        d = np.hypot((xx - W * 0.36) / W, (yy - H * 0.26) / W)
        _light = np.clip(1.52 - 1.05 * d ** 1.25, 0.62, 1.55)[:, :, None]
    x = fm.exposed(lambda t: _surface.draw(lambda c: draw(c, t))[:, :, :3], f, 11 if 60 < f < 735 else 4, 0.5)
    v = grade.decode(x) * _light * np.array([1.05, 1.0, 0.95], "f4")
    v = v + fm.blur(np.maximum(v - 0.45, 0), 18) * 0.30
    v = np.where(v > 0.75, 0.75 + 0.25 * np.tanh((v - 0.75) / 0.25), v)
    return fm.grain(grade.encode(np.clip(v, 0, 1)), f, 0.010, 16)


# Sound --------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"wood": s.room(0.5, 4200, 1601, 0.006), "hall": s.room(2.8, 5200, 1602, 0.02)})
    scale = ["D3", "E3", "G3", "A3", "B3", "D4", "E4", "G4", "A4", "B4", "D5", "E5", "G5", "A5", "B5", "D6"]
    rows = [(0, 256, 250, 950), (256, 462, 860, 1560), (462, FRAMES, 1560, 2440)]
    last = None
    step = 7.5  # sixteenth notes at 120 BPM
    for k in range(int(716 / step)):
        t = 30 + k * step
        length = float(CLOCK(t))
        speed = (float(CLOCK(t + 1)) - float(CLOCK(t - 1))) / 2
        x, y = at(length)
        lo, hi = next((a, b) for t0, t1, a, b in rows if t0 <= t < t1)
        note = scale[int(clamp((hi - y) / (hi - lo), 0, 0.999) * len(scale))]
        if note == last or t > 712:  # the melody is the height of the needle
            continue
        last = note
        accent = 0 if k % 4 == 0 else -3.5 if k % 2 == 0 else -6
        pan = clamp((x - shot(t)[0]) / 1400, -0.7, 0.7)
        d.play(s.pluck(note, 1.5, 0.45, 1610 + k), t, -11 + accent + min(0, (speed - 60) / 30), pan, wood=-14, hall=-9)
    for at_, chord in ((58, ("D3", "A3", "F#4")), (118, ("G2", "D3", "B3")), (178, ("E3", "B3", "G4")), (238, ("A2", "E3", "C#4")), (298, ("B2", "F#3", "D4")), (358, ("G2", "D3", "B3")),
                       (418, ("E3", "B3", "G4")), (478, ("A2", "E3", "C#4")), (538, ("D3", "A3", "F#4")), (598, ("B2", "F#3", "D4")), (658, ("G2", "D3", "B3")), (712, ("D3", "A3", "F#4"))):
        for j, n in enumerate(chord):
            hold = 2.1 if at_ == 712 else 1.35
            d.play(s.strings(n, hold, 0.35, 0.5, 0.30, 0.2, 3, 1700 + int(at_) + j), at_ - 8, -20, (-0.5, 0.5, 0.0)[j], hall=-6)
        low = chord[0]
        d.play(s.pluck(low, 2.0, 0.25, 1800 + int(at_)), at_, -10, 0, wood=-16)
    # The needle: one small tick for every few stitches, a hiss of thread when it runs fast.
    rng = np.random.default_rng(1602)
    length, k = float(CLOCK(0)), 0
    for f in range(0, 706):
        now = float(CLOCK(f))
        if now - length > max(70, (now - float(CLOCK(max(0, f - 1)))) * 3.0):
            length = now
            y = s.band(s.noise(0.03, 1900 + k), 1800, 9000) * np.exp(-s.time(0.03) * 170)
            d.play(y, f, -23 + rng.uniform(-3, 1), rng.uniform(-0.3, 0.3), wood=-12)
            k += 1
    for t0, n in ((236, 46), (442, 46)):
        d.play(s.paint(n / 60, lambda p: 1900 + 1700 * np.sin(np.pi * p), 0.7, lambda p: np.sin(np.pi * p) ** 1.5, 1950 + t0), t0, -26, (0.6, -0.6), hall=-14)
    for j, n in enumerate(("D4", "F#4", "A4", "D5", "F#5", "A5", "D6")):
        d.play(s.pluck(n, 2.4, 0.5, 1960 + j), 712 + j * 3.75, -14, -0.6 + 0.2 * j, wood=-14, hall=-6)
    return s.master(d.mix(), end=0.4)

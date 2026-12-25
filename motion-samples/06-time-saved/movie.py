"""06 Two numbers from one survey, each drawn at its true size.

Checked in the original: Bank of Korea, BOK Issue Note No. 2026-29, 17 November 2026.
66.5 % (51.8 % a year earlier) of employed people aged 18 to 64 use generative AI at work, regularly
or not. Those who used it for work in the past week report 9.2 % less working time (3.8 % a year
earlier), 3.7 hours of a 40-hour week. Across all workers that average would be 4.8 %, so the film says
whose time it is.
"""

import math

import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import Track, clamp, mix, out, phase, smooth, spring

W, H, FPS, FRAMES = 1920, 1080, 60, 720
PAPER, INK, BLUE, YELLOW, REST = "#FAFAF6", "#0B1215", "#007BFF", "#FFC400", "#D5D8D9"
MARKS = [0, 78, 270, 388, 540]
FILL, TURN, SLICE, PAIR = 78, 270, 388, 540
COLS, ROWS, PITCH, DOT = 40, 25, 26.0, 9.6
N, USERS = 1000, 665
GX, GY = 770.0, 150.0
CX, CY, R = 1290.0, 462.0, 318.0
FOOT = ["Bank of Korea, BOK Issue Note No. 2026-29, 17 Nov 2026. Survey of 16,342 employed people aged 18 to 64, Aug\u2013Sep 2026.",
        "Time saved is the self-reported average of those who used generative AI for work in the past week."]

rng = np.random.default_rng(6)
_i = np.arange(N)
_col, _row = _i // ROWS, _i % ROWS
GRID = np.stack([GX + (_col + 0.5) * PITCH, GY + (_row + 0.5) * PITCH], 1)
JIT = rng.uniform(0, 1, (N, 4))
_k = np.arange(USERS)
SUN = np.stack([np.sqrt((_k + 0.5) / USERS) * (R - 9) * np.cos(_k * 2.399963), np.sqrt((_k + 0.5) / USERS) * (R - 9) * np.sin(_k * 2.399963)], 1)
# Give each dot the seat nearest in angle and distance, so paths rarely cross.
_mid = GRID[:USERS].mean(0)
_from = GRID[:USERS] - _mid
_order = np.lexsort((np.arctan2(_from[:, 1], _from[:, 0]), (np.hypot(*_from.T) / 60).astype(int)))
_seat = np.lexsort((np.arctan2(SUN[:, 1], SUN[:, 0]), (np.hypot(*SUN.T) / 48).astype(int)))
SEAT = np.empty(USERS, int)
SEAT[_order] = _seat

SHARE = Track((FILL, 0.0), (FILL + 62, 51.8, "io"), (FILL + 84, 51.8), (FILL + 116, 66.5, "out"))
_when = np.interp(np.arange(USERS) + 0.5, [SHARE(FILL + j / 4) * N / 100 + j * 1e-6 for j in range(480)], [FILL + j / 4 for j in range(480)])
SAVED = Track((SLICE, 0.0), (SLICE + 24, 3.8, "io"), (SLICE + 46, 3.8), (SLICE + 78, 9.2, "out"))


def number(c, value, size, x, y, color, alpha=1.0):
    """Digits in cells of one width, so a running count stands still."""
    cell = size * 0.565
    words = f"{value:.1f}%"
    for ch in words:
        w = cell if ch.isdigit() else size * (0.27 if ch == "." else 0.80)
        run = fm.text("Barlow-Bold.ttf", ch, size, 0, 0)
        l, _, r, _ = run.clusters[0].ink
        p = sk.Path(run.path)
        p.offset(x + (w - (r - l)) / 2 - l, y)
        c.drawPath(p, fm.paint(color, alpha))
        x += w
    return x


def lines(c, words, size, x, y, alpha=1.0, font="Barlow-Medium.ttf", color=INK, lead=1.16, dy=0.0):
    for i, line in enumerate(words):
        c.drawPath(fm.text(font, line, size, x, y + i * size * lead + dy).path, fm.paint(color, alpha))


def lifted(c, t, a, b, fn, fall=26, leave=14):
    """Text enters rising and leaves rising; it is gone at b + leave."""
    gone = phase(t, b, b + leave) ** 2
    show = out(t, a, a + 22, 3) * (1 - gone)
    if show > 0:
        fn(show, fall * (1 - out(t, a, a + 26, 4)) - fall * gone)


def swell(t):
    """People never stand quite still: a slow wave through the crowd, as a factor for every dot."""
    return 1 + 0.13 * np.sin(_col * 0.30 + _row * 0.17 - t * 0.085) * smooth(t, 30, 80)


def dots(c, t):
    """All thousand people; later only the users travel on."""
    gather = np.clip((t - TURN - 8 - JIT[:USERS, 0] * 26) / 46, 0, 1)
    gather = gather * gather * (3 - 2 * gather)
    age = t - np.hypot(_col - 0, _row - 12) * 1.15 - JIT[:, 1] * 5
    size = np.where(age > 0, 1 - np.exp(-np.maximum(age, 0) / 7) * np.cos(np.maximum(age, 0) * 0.32), 0) * DOT * swell(t)
    # The wave: a dot jumps as it turns blue.
    for i in range(N):
        user = i < USERS
        x, y = GRID[i]
        r = size[i]
        color = REST
        if user:
            q = clamp((t - _when[i]) / 13)
            if q > 0:
                hop = math.sin(math.pi * q)
                y -= 9 * hop
                r *= 1 + 0.45 * hop
                color = BLUE
            g = gather[i]
            if g > 0:
                tx, ty = CX + SUN[SEAT[i], 0], CY + SUN[SEAT[i], 1]
                bow = math.sin(math.pi * g) * (40 + 60 * JIT[i, 2]) * (1 if JIT[i, 3] > 0.5 else -1)
                x, y = mix(x, tx, g), mix(y, ty, g) + bow * 0.6
                r *= mix(1, 1.18, g)
        elif t > TURN:  # the rest step out of the picture
            k = max(0.0, t - TURN - JIT[i, 0] * 20)
            y += 0.42 * k * k
            x += (JIT[i, 1] - 0.5) * k * 1.6
        if r > 0.2 and y < H + 30:
            c.drawCircle(x, y, r, fm.paint(color))


def pie(c, t, cx, cy, r, solid, saved, pull, ticks, alpha=1.0):
    """A working week as a disc of forty hours; the saved part leaves it."""
    sweep = saved / 100 * 360
    box = sk.Rect.MakeLTRB(-r, -r, r, r)
    if solid > 0:
        p = sk.Path()
        p.arcTo(box, -90 + sweep, 359.99 - sweep, True)
        p.lineTo(0, 0)
        p.close()
        c.save()
        c.translate(cx, cy)
        c.drawPath(p, fm.paint(BLUE, solid))
        c.restore()
    if sweep > 0.05:
        a = math.radians(-90 + sweep / 2)
        c.save()
        c.translate(cx + math.cos(a) * pull, cy + math.sin(a) * pull)
        p = sk.Path()
        p.moveTo(0, 0)
        p.arcTo(box, -90, sweep, False)
        p.close()
        c.drawPath(p, fm.paint(YELLOW))
        c.restore()
    for h in range(40):
        q = clamp(ticks * 1.6 - h / 40 * 0.6)
        if q <= 0:
            continue
        a = h / 40 * math.tau - math.pi / 2
        behind = (t * 0.30 - h) % 40  # the hours pass: a hand of light runs around the ticks
        long = (r * 0.075 if h % 10 == 0 else r * 0.042) * q * (1 + 1.1 * math.exp(-behind / 2.2) * (1 - math.exp(-behind * 6)))
        r0 = r * 1.07
        c.drawLine(cx + math.cos(a) * r0, cy + math.sin(a) * r0, cx + math.cos(a) * (r0 + long), cy + math.sin(a) * (r0 + long), fm.paint(INK, 0.55 * alpha if h % 10 else alpha, r * 0.011))


def draw(c, t):
    c.clear(fm.rgb(PAPER))
    pair = smooth(t, PAIR, PAIR + 38)
    solid = smooth(t, TURN + 66, TURN + 92)

    # First scene: how many.
    if t < TURN + 90:
        dots(c, t)
        for at, share, label in ((FILL + 60, 51.8, "2025"), (FILL + 112, 66.5, "2026")):
            q = out(t, at, at + 16, 4) * (1 - phase(t, TURN - 4, TURN + 8))
            if q > 0:
                x = GX + share / 100 * COLS * PITCH
                c.drawLine(x, GY - 12, x, GY - 12 - 44 * q, fm.paint(INK, 1, 3))
                side = x - 172 if share == 51.8 else x + 12
                c.drawPath(fm.text("Barlow-SemiBold.ttf", label, 32, side, GY - 26).path, fm.paint(INK, q))
                c.drawPath(fm.text("Barlow-Medium.ttf", f"{share}%", 32, side + 78, GY - 26).path, fm.paint(INK, q * 0.6))
        lifted(c, t, 8, FILL - 10, lambda a, dy: lines(c, ["Take 1,000", "workers in", "South Korea."], 84, 120, 392, a, "Barlow-Bold.ttf", dy=dy, lead=1.1), leave=12)
        if t >= FILL + 3:  # the count takes the place of the sentence once that is gone
            a = out(t, FILL + 3, FILL + 14, 3) * (1 - phase(t, TURN, TURN + 12))
            if a > 0:
                number(c, SHARE(round(t)), 212, 110, 470, BLUE, a)
        lifted(c, t, FILL + 6, TURN, lambda a, dy: lines(c, ["use generative AI", "at work."], 62, 122, 572, a, dy=dy))
    # Second scene: how much.
    if t >= TURN + 60:
        cx, cy, r = mix(CX, 1435, pair), mix(CY, 372, pair), mix(R, 214, pair)
        pull = r * (0.17 * spring(t, SLICE + 74, 26, 9) + 0.014 * math.sin(t * 0.075) * smooth(t, SLICE + 90, SLICE + 130))
        pie(c, t, cx, cy, r, solid, SAVED(t), pull, out(t, TURN + 74, SLICE - 6, 2), 1.0)
        q = out(t, SLICE + 20, SLICE + 34, 3) * (1 - phase(t, SLICE + 70, SLICE + 80))
        if q > 0:
            a = math.radians(-90 + 0.038 * 360)
            x, y = cx + math.cos(a) * r * 1.17, cy + math.sin(a) * r * 1.17
            c.drawPath(fm.text("Barlow-SemiBold.ttf", "2025", 32, x + 10, y).path, fm.paint(INK, q))
            c.drawPath(fm.text("Barlow-Medium.ttf", "3.8%", 32, x + 90, y).path, fm.paint(INK, q * 0.6))
    lifted(c, t, TURN + 26, SLICE - 10, lambda a, dy: lines(c, ["Now take one", "week of theirs:", "40 hours."], 84, 120, 392, a, "Barlow-Bold.ttf", dy=dy, lead=1.1), leave=12)
    if t >= SLICE + 3:
        a = out(t, SLICE + 3, SLICE + 14, 3) * (1 - phase(t, PAIR, PAIR + 12))
        if a > 0:
            number(c, SAVED(round(t)), 212, 110, 470, INK, a)
        lifted(c, t, SLICE + 6, PAIR, lambda a, dy: lines(c, ["of working time saved."], 62, 122, 572, a, dy=dy))
        lifted(c, t, SLICE + 84, PAIR, lambda a, dy: lines(c, ["That is 3.7 hours."], 62, 122, 656, a, "Barlow-Bold.ttf", dy=dy))
    # Side by side, both true to scale.
    if t >= PAIR:
        show = out(t, PAIR + 26, PAIR + 50, 3)
        pitch = 17.2
        gx, gy = 128, 372 - ROWS * pitch / 2
        alive = swell(t)
        for i in range(N):
            q = clamp((t - PAIR - 13 - _col[i] * 0.55 - JIT[i, 0] * 6) / 14)
            if q > 0:
                back = 1 + 1.6 * (q - 1) ** 3 + 0.6 * (q - 1) ** 2
                c.drawCircle(gx + (_col[i] + 0.5) * pitch, gy + (_row[i] + 0.5) * pitch, 6.3 * back * alive[i], fm.paint(BLUE if i < USERS else REST))
        number(c, 66.5, 176, 120, 800, BLUE, show)
        number(c, 9.2, 176, 1180, 800, INK, show)
        lines(c, ["use generative AI at work."], 50, 130, 872, show)
        lines(c, ["of their working time saved."], 50, 1190, 872, show)
    a = 0.72 * out(t, FILL, FILL + 24, 2)
    lines(c, FOOT, 27, 122, 988, a, "Barlow-Regular.ttf", lead=1.36)


_surface = None


def frame(f):
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, H)
    busy = TURN <= f < TURN + 80 or PAIR <= f < PAIR + 52 or FILL <= f < FILL + 116 or SLICE <= f < SLICE + 100
    return np.clip(fm.exposed(lambda t: _surface.draw(lambda c: draw(c, max(0.0, t)))[:, :, :3], f, 6 if busy else 3, 0.5), 0, 1)


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.7, 6500, 601, 0.008), "hall": s.room(2.4, 5000, 602, 0.02)})
    r = np.random.default_rng(603)
    # Dots arrive: soft wooden rain.
    scale = ("C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6")
    for k in range(26):
        d.play(s.marimba(scale[int(r.integers(0, 8))], 0.4, 0.5), 3 + k * 1.9, -23 + k * 0.1, r.uniform(-0.1, 0.9), room=-10)
    d.play(s.piano("C3", 2.4, 0.5), 0, -12, -0.2, hall=-10)
    # Counting: one note for every column that turns, climbing with the share.
    last = -1
    steps = ("C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6")
    for f in range(FILL, FILL + 120):
        col = int(SHARE(f) / 100 * COLS)
        if col != last:
            last = col
            d.play(s.add(s.marimba(steps[min(14, col // 2)], 0.35, 0.8), 0.3 * s.tick(2600, 0.02, 610 + col)), f, -15, -0.2 + col / COLS, room=-14)
    d.play(s.stab(("C3", "G3", "E4"), 0.5, 2), FILL + 62, -15, 0.2, hall=-12)
    for j, n in enumerate(("C3", "G3", "E4", "B4", "D5")):
        d.play(s.piano(n, 3.0, 0.7), FILL + 116, -11, -0.4 + 0.2 * j, hall=-9)
    d.play(s.kick(0.4, 44, 150, 0.2, 26), FILL + 116, -8, 0)
    # Gathering.
    d.play(s.paint(1.3, lambda p: 380 + 2600 * p, 1.1, lambda p: np.sin(np.pi * p) ** 1.6, 620), TURN + 2, -15, (0.0, 0.5), hall=-12)
    for k in range(18):
        d.play(s.marimba(scale[(k * 3) % 8], 0.4, 0.5), TURN + 14 + k * 3, -23, r.uniform(0.0, 0.8), room=-10)
    d.play(s.piano("A2", 2.6, 0.6), TURN + 78, -10, 0, hall=-10)
    for j, n in enumerate(("E4", "A4", "C5")):
        d.play(s.piano(n, 2.4, 0.5), TURN + 78, -15, 0.1 + 0.2 * j, hall=-9)
    # The knife, slow, in ticks of a clock.
    last = -1
    for f in range(SLICE, SLICE + 82):
        n = int(SAVED(f) / 0.46)
        if n != last:
            last = n
            d.play(s.add(s.tick(3400 if n % 4 else 2300, 0.03, 630 + n), 0.4 * s.tick(1200, 0.03, 650 + n)), f, -13, 0.35, room=-14)
    d.play(s.stab(("A2", "E3", "C4"), 0.5, 2), SLICE + 24, -16, 0.2, hall=-12)
    d.play(s.boing(280, 620, 0.2), SLICE + 74, -15, 0.4, room=-10)
    for j, n in enumerate(("F2", "C3", "A3", "E4", "G4")):
        d.play(s.piano(n, 3.0, 0.7), SLICE + 78, -11, -0.4 + 0.2 * j, hall=-9)
    # Both.
    for k in range(20):
        d.play(s.marimba(scale[(k * 5) % 8], 0.35, 0.5), PAIR + 14 + k * 1.3, -24, -0.8 + k * 0.03, room=-10)
    for j, n in enumerate(("C2", "G2", "E3", "B3", "D4", "G4")):
        d.play(s.piano(n, 3.4, 0.75), PAIR + 44, -10, -0.5 + 0.2 * j, hall=-8)
        d.play(s.strings(n if j else "C3", 2.4, 0.4, 0.5, 0.25, 0.2, 4, 660 + j), PAIR + 36, -24, -0.5 + 0.2 * j, hall=-8)
    d.play(s.kick(0.4, 44, 150, 0.2, 26), PAIR + 40, -8, 0)
    return s.master(d.mix(), -15.5, end=0.25)

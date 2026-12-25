"""08 Broadcast graphics for a ranking of models without names. All figures are invented and say so.

Panels are flat drawings placed in space: one camera, real perspective, thickness from stacked copies.
"""

import functools
import math

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from draw2d import Track, clamp, mix, out, phase, smooth, spring

W, H, FPS, FRAMES = 1920, 1080, 60, 600
MARKS = [0, 60, 240, 300, 330, 510]
BLACK, PANEL, PANEL2, LIME, WHITE, GREY = "#07090C", "#161C24", "#222B36", "#AEFF00", "#FFFFFF", "#8B98A8"
FAT, BOLD = "BarlowCondensed-Black.ttf", "BarlowCondensed-Bold.ttf"
BOARD, PUSH, PASS, WIPE, HERO, LOWER = 30, 222, 276, 300, 322, 516
RW, RH, GAP = 1240.0, 112.0, 14.0
LENS = 1700.0

SCORE = {"A": Track((60, 1271), (300, 1273, "line")), "B": Track((60, 1262), (300, 1263, "line")), "C": Track((60, 1250), (300, 1251, "line")),
         "D": Track((60, 1238), (118, 1249, "in"), (140, 1255), (166, 1260), (182, 1266), (250, 1270, "line"), (274, 1272.6, "in"), (290, 1284, "out")), "E": Track((60, 1219), (300, 1221, "line"))}


def shown(name, t):
    """Whole votes; each new one turns the wheel for eight frames."""
    return sum(math.floor(SCORE[name](t - j)) for j in range(8)) / 8


SWAPS = [(120, "D", "C"), (168, "D", "B"), (PASS, "D", "A")]


# Space ---------------------------------------------------------------------------------------------------

def view(yaw, pitch, roll, x, y, z):
    """Rotation and position of a flat sheet; returns lift -> matrix for Skia."""
    a, b, g = (math.radians(v) for v in (yaw, pitch, roll))
    ry = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    rz = np.array([[math.cos(g), -math.sin(g), 0], [math.sin(g), math.cos(g), 0], [0, 0, 1]])
    r = ry @ rx @ rz
    k = np.array([[LENS, 0, W / 2], [0, LENS, H / 2], [0, 0, 1]])

    def at(lift=0.0):
        t = np.array([x, y, z + LENS]) + r[:, 2] * -lift
        return sk.Matrix.MakeAll(*(k @ np.column_stack([r[:, 0], r[:, 1], t])).ravel().tolist())

    return at


def slab(c, at, lift, thick, body, edge="#3A4652"):
    """A sheet with sides: dark copies from back to front, then the face."""
    for j in range(int(thick), 0, -2):
        c.save()
        c.concat(at(lift - j))
        body(c, edge)
        c.restore()
    c.save()
    c.concat(at(lift))
    body(c, None)
    c.restore()


def lean(x, y, w, h, k=0.22):
    """Parallelogram, leaning right."""
    p = sk.Path()
    p.moveTo(x + h * k, y)
    p.lineTo(x + w + h * k, y)
    p.lineTo(x + w, y + h)
    p.lineTo(x, y + h)
    p.close()
    return p


@functools.lru_cache(4096)
def word(font, words, size, skew=-0.17, tracking=0.0):
    run = fm.text(font, words, size, 0, 0, tracking=tracking)
    p = sk.Path(run.path)
    m = sk.Matrix()
    m.setSkew(skew, 0)
    p.transform(m)
    b = p.computeTightBounds()
    return p, b.left(), b.right()


def put(c, words, size, x, y, color=WHITE, align="left", font=BOLD, alpha=1.0, skew=-0.17, tracking=0.0):
    p, left, right = word(font, words, size, skew, tracking)
    dx = x - left if align == "left" else x - right if align == "right" else x - (left + right) / 2
    c.save()
    c.translate(dx, y)
    c.drawPath(p, fm.paint(color, alpha))
    c.restore()
    return right - left


def roll(c, value, size, right, y, color, places=4):
    """Mechanical counter: every wheel turns only while the one below passes nine."""
    cell = size * 0.455
    x = right
    drop = size * 0.78
    for k in range(places):
        unit = value / 10 ** k
        digit = math.floor(unit)
        rest = unit - digit
        turn = rest if k == 0 else clamp((rest - (1 - 1 / 10 ** k)) * 10 ** k)
        turn = turn * turn * (3 - 2 * turn)
        x -= cell
        c.save()
        c.clipRect(sk.Rect.MakeXYWH(x - cell * 0.4, y - size * 0.74, cell * 1.8, size * 0.80), True)
        for step in (0, 1):
            dy = (step - turn) * drop
            if abs(dy) < drop:
                put(c, str((digit + step) % 10), size, x + cell / 2, y + dy, color, "center", FAT)
        c.restore()
        if k == 2:
            x -= size * 0.17
            put(c, ",", size, x + size * 0.09, y, color, "center", FAT)


# Arena ---------------------------------------------------------------------------------------------------------

@functools.lru_cache(None)
def arena():
    """Out of focus lights of a stadium at night."""
    rng = np.random.default_rng(8)
    w, h = 1400, 760

    def go(c):
        c.clear(sk.Color4f(0.016, 0.022, 0.034, 1))
        for row in range(7):
            for i in range(60):
                x, y = i * 25 + rng.uniform(-9, 9), 250 + row * 26 + 60 * math.sin(i / 60 * math.pi) + rng.uniform(-5, 5)
                k = rng.uniform(0, 1) ** 4
                col = [(0.5, 0.7, 1.0), (1.0, 0.85, 0.6), (0.8, 1.0, 0.2)][int(rng.choice([0, 0, 1, 2]))]
                c.drawCircle(x, y, rng.uniform(3, 8), sk.Paint(AntiAlias=True, Color4f=sk.Color4f(*[v * k for v in col], 1), BlendMode=sk.BlendMode.kPlus))
        for i in range(9):
            for j in range(12):  # masts with two rows of lamps
                c.drawCircle(40 + i * 165 + (j % 6) * 15, 118 + 34 * abs(i - 4) ** 1.2 * 0.5 + (j // 6) * 16, 4.6, sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0.9, 0.96, 1, 1), BlendMode=sk.BlendMode.kPlus))

    img = fm.Surface(w, h).draw(go)[:, :, :3].astype("f4")
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)).astype("f4")
    soft = cv2.filter2D(img, -1, disc / disc.sum() * 3.0)
    return np.clip(soft + cv2.GaussianBlur(img, (0, 0), 40) * 1.4, 0, 1.4)


def backdrop(t):
    img = arena()
    z = 1.55 + 0.10 * t / FRAMES
    m = np.array([[z, 0, W / 2 - 700 * z + 90 * math.cos(t / 260)], [0, z, H / 2 - 330 * z + 20 * math.sin(t / 200)]], "f4")
    x = cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return x * 0.62


# Pieces ------------------------------------------------------------------------------------------------------------

def places(t):
    """Height in the table and lift for every row."""
    order = ["A", "B", "C", "D", "E"]
    y = {n: float(i) for i, n in enumerate(order)}
    lift = dict.fromkeys(order, 0.0)
    for at, up, down in SWAPS:
        q = smooth(t, at, at + 24)
        y[up] -= q
        y[down] += q
        bump = math.sin(math.pi * phase(t, at - 4, at + 28))
        lift[up] += 95 * bump
        lift[down] -= 26 * bump
    return y, lift


def row(c, name, rank, t, side, leader, climbing):
    """One line of the table in local pixels, centered."""
    x, y = -RW / 2, -RH / 2
    if side:
        c.drawPath(lean(x, y, RW, RH), fm.paint(side))
        return
    shade = sk.GradientShader.MakeLinear([sk.Point(x, 0), sk.Point(-x, 0)], [fm.rgb("#1B232D"), fm.rgb("#0F141A")])
    c.drawPath(lean(x, y, RW, RH), sk.Paint(AntiAlias=True, Shader=shade))
    if leader > 0:
        c.save()
        c.clipPath(lean(x, y, RW, RH), True)
        c.drawPath(lean(x - 60, y, (RW + 60) * leader, RH), fm.paint(LIME))
        c.restore()
    on = leader > 0.6
    main, soft = (BLACK, "#2F4A08") if on else (WHITE, GREY)
    # Share of the way to the top as a thin bar along the foot.
    share = clamp((SCORE[name](t) - 1205) / 82)
    c.drawPath(lean(x + 176, y + RH - 12, (RW - 380) * share, 6), fm.paint(BLACK if on else LIME, 0.9 if on or climbing else 0.42))
    c.drawPath(lean(x, y, 118, RH), fm.paint(BLACK if on else PANEL2))
    put(c, str(rank), 88, x + 70, y + 86, LIME if on else WHITE, "center", FAT)
    put(c, "MODEL", 64, x + 176, y + 76, soft, font=BOLD)
    put(c, name, 88, x + 336, y + 85, main, font=FAT)
    roll(c, shown(name, t), 80, x + RW - 34, y + 83, main)


def chevrons(c, x, y, size, t, color):
    for j in range(3):
        k = 0.25 + 0.75 * max(0.0, math.sin(t * 0.22 + j * 1.1)) ** 2
        p = sk.Path()
        yy = y - j * size * 0.42
        p.moveTo(x - size / 2, yy)
        p.lineTo(x, yy - size * 0.42)
        p.lineTo(x + size / 2, yy)
        c.drawPath(p, fm.paint(color, k, size * 0.17, sk.Paint.kSquare_Cap, sk.Paint.kMiter_Join))


def board(c, t):
    q = 1 - spring(t, BOARD - 14, 46, 9)
    near = smooth(t, PUSH, PUSH + 46)
    yaw = -24 * q + mix(-13, 9, smooth(t, 60, 250)) * (1 - 0.3 * near)
    at_all = dict(yaw=yaw, pitch=mix(9, 3, near), roll=mix(-1.6, 0.6, smooth(t, 60, 280)))
    y0 = mix(24, 250, near)
    z = mix(-60, -520, near) + 1500 * q
    ys, lifts = places(t)
    pace = RH + GAP

    def panel(px, py, lift=0.0):
        """Same sheet, another spot: move inside the plane."""
        base = view(x=20, y=y0, z=z, **at_all)

        def at(extra=0.0):
            return sk.Matrix.Concat(base(lift + extra), sk.Matrix.Translate(px, py))
        return at

    # Head of the table.
    c.save()
    c.concat(panel(0, -2.95 * pace)(0))
    put(c, "LIVE RANKING", 92, -RW / 2 + 26, 20, WHITE, font=FAT)
    dot = 0.4 + 0.6 * (math.sin(t * 0.16) * 0.5 + 0.5)
    c.drawPath(lean(RW / 2 - 250, -44, 250, 60), fm.paint("#FF2D46"))
    c.drawCircle(RW / 2 - 208, -14, 11, fm.paint(WHITE, dot))
    put(c, "BLIND VOTE", 42, RW / 2 - 182, 1, WHITE, font=BOLD)
    c.restore()
    names = sorted(ys, key=lambda n: lifts[n])
    for name in names:
        i = "ABCDE".index(name)
        come = 1 - spring(t, BOARD + i * 5, 34, 7)
        lead_a, lead_d = 1 - smooth(t, PASS, PASS + 12), smooth(t, PASS + 8, PASS + 22)
        leader = lead_a if name == "A" else lead_d if name == "D" else 0
        rank = int(round(ys[name])) + 1
        at = panel(1500 * come * (1 if i % 2 else -1), (ys[name] - 2) * pace)
        climbing = name == "D"
        if lifts[name] > 2:  # shadow on the rows below
            c.save()
            c.concat(at(0))
            c.drawPath(lean(-RW / 2 + 12, -RH / 2 + lifts[name] * 0.30, RW, RH), sk.Paint(AntiAlias=True, Color4f=sk.Color4f(0, 0, 0, 0.55), MaskFilter=sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, 6 + lifts[name] * 0.16)))
            c.restore()
        slab(c, at, max(0, lifts[name]), 16, lambda cc, side, n=name, r=rank, l=leader, k=climbing: row(cc, n, r, t, side, l, k), "#5A8400" if leader > 0.6 else "#39434F")
        if climbing and t > 96:
            c.save()
            c.concat(at(max(0, lifts[name]) + 2))
            chevrons(c, RW / 2 + 62, 26, 58, t, LIME)
            c.restore()
        flash = math.exp(-abs(t - (PASS + 10)) / 5) if name == "D" and t > PASS else 0
        if flash > 0.02:
            c.save()
            c.concat(at(lifts[name] + 3))
            c.drawPath(lean(-RW / 2, -RH / 2, RW, RH), fm.paint(WHITE, flash))
            c.restore()


def shards(c, t, start, tones, back=False):
    """Leaning blades cross the frame; for a moment they cover all of it."""
    n = len(tones)
    for j, (tone, lag, width) in enumerate(tones):
        q = phase(t, start + lag, start + lag + 30)
        if 0 < q < 1:
            e = q * q * (3 - 2 * q)
            x = mix(-width - 700, W + 200, e)
            c.drawPath(lean(x, -10, width, H + 20, 0.36), fm.paint(tone))


BLADES = [(PANEL2, 0, 500), (LIME, 3, 900), (BLACK, 6, 2300), (WHITE, 10, 180), (LIME, 13, 1500), (BLACK, 16, 240)]


def giant(c, t):
    """The new leader, as large as the arena."""
    q = 1 - spring(t, HERO + 2, 44, 9)
    leave = smooth(t, LOWER, LOWER + 24)
    yaw = 26 - 30 * smooth(t, HERO, LOWER + 10) + 40 * q
    at = view(yaw, 4, -3, 470 + 1400 * leave, 40, 60 - 900 * q)
    letter, left, right = word(FAT, "D", 1180, -0.12)

    def body(cc, side):
        cc.translate(-(left + right) / 2, 415)
        if side:
            cc.drawPath(letter, fm.paint(side))
            return
        cc.drawPath(letter, fm.paint(LIME))
        cc.clipPath(letter, True)
        for k in range(26):  # stripes run up through it
            y = 60 - ((k * 62 + t * 2.2) % 1300)
            cc.drawPath(lean(-200, y, 1200, 20, -0.5), fm.paint("#8FDB00"))
        glare = mix(-500, 1500, phase(t, HERO + 26, HERO + 66))
        cc.drawPath(lean(glare, -1000, 120, 1100, 0.5), fm.paint(WHITE, 0.75))

    slab(c, at, 0, 110, body, "#4A7000")


def tile(c, label, value, x, y, t, at):
    q = 1 - spring(t, at, 30, 7)
    if t < at:
        return
    m = view(-14 + 50 * q, 0, 0, x - W / 2 + 160, y - H / 2 + 74, 40 + 300 * q)

    def body(cc, side):
        cc.drawPath(lean(-170, -74, 320, 148), fm.paint(side or PANEL))
        if side:
            return
        cc.drawPath(lean(-170, -74, 12, 148), fm.paint(LIME))
        put(cc, label, 36, -128, -26, GREY)
        put(cc, value, 92, -132, 54, WHITE, font=FAT)

    slab(c, m, 0, 14, body, "#343E4A")


def hero(c, t):
    leave = smooth(t, LOWER, LOWER + 22)
    # Outline words run behind.
    for j in range(5):
        y = 130 + j * 232
        x = -300 - ((t * (3.2 + 0.5 * j)) % 980) if j % 2 else -1280 + ((t * (3.2 + 0.5 * j)) % 980)
        p, l, r = word(FAT, "NEW LEADER  NEW LEADER  NEW LEADER  NEW LEADER", 250)
        c.save()
        c.translate(x, y + 80)
        c.drawPath(p, fm.paint(WHITE, 0.055 * (1 - leave), 2.4))
        c.restore()
    giant(c, t)
    dx = -1500 * leave ** 2
    for words, size, y, at, color in (("NEW", 330, 360, HERO + 6, WHITE), ("LEADER", 330, 646, HERO + 11, WHITE)):
        q = out(t, at, at + 16, 4)
        c.save()
        c.clipRect(sk.Rect.MakeLTRB(0, y - 262, W, y + 24), True)
        put(c, words, size, 118 + dx - 900 * (1 - q), y, color, font=FAT, alpha=clamp(q * 3))
        c.restore()
    for (label, value), x, at in zip((("SCORE", f"{int(mix(1200, 1284, out(t, HERO + 34, HERO + 80, 3))):,}"), ("WIN RATE", f"{mix(0, 61, out(t, HERO + 40, HERO + 88, 3)):.0f}%"), ("IN A ROW", f"{int(mix(0, 9.01, out(t, HERO + 46, HERO + 96, 2)))}")), (110, 460, 810), (HERO + 28, HERO + 34, HERO + 40)):
        if leave < 1:
            c.save()
            c.translate(dx * 1.1, 0)
            tile(c, label, value, x, 730, t, at)
            c.restore()


def lower(c, t):
    """What stays on the air afterwards."""
    q = 1 - spring(t, LOWER + 5, 34, 7)
    if t < LOWER + 5:
        return
    x, y = 150 - 1500 * q, 800
    c.drawPath(lean(x, y, 132, 132), fm.paint(LIME))
    put(c, "1", 118, x + 80, y + 108, BLACK, "center", FAT)
    grow = out(t, LOWER + 13, LOWER + 38, 4)
    c.save()
    c.clipPath(lean(x + 138, y, 1260 * grow, 132), True)
    c.drawPath(lean(x + 138, y, 1260, 132), fm.paint(PANEL))
    put(c, "MODEL", 84, x + 200, y + 97, GREY)
    put(c, "D", 112, x + 412, y + 106, WHITE, font=FAT)
    chevrons(c, x + 560, y + 92, 54, t, LIME)
    put(c, "3", 84, x + 612, y + 97, LIME, font=FAT)
    c.drawPath(lean(x + 720, y, 340, 132), fm.paint(PANEL2))
    put(c, "1,284", 104, x + 902, y + 103, WHITE, "center", FAT)
    put(c, "NEW LEADER", 58, x + 1100, y + 87, LIME, font=FAT)
    c.restore()


def shine(c, t):
    """Slow light streaks behind the panels."""
    for j in range(7):
        x = (j * 410 + t * (1.0 + 0.35 * (j % 3))) % 2900 - 500
        g = sk.GradientShader.MakeLinear([sk.Point(x, 0), sk.Point(x + 260, 0)], [sk.ColorSetARGB(0, 150, 190, 255), sk.ColorSetARGB(20, 170, 205, 255), sk.ColorSetARGB(0, 150, 190, 255)], [0, 0.5, 1])
        c.drawPath(lean(x, -10, 260, H + 20, 0.36), sk.Paint(AntiAlias=True, Shader=g))


_surface = None


def layer(t):
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, H)

    def go(c):
        shine(c, t)
        if t < WIPE + 21:
            board(c, t)
        else:
            hero(c, t)
        lower(c, t)
        shards(c, t, -13, [(LIME, 0, 2400), (WHITE, 7, 160), (BLACK, 9, 700), (LIME, 14, 90)])
        shards(c, t, WIPE, BLADES)
        put(c, "DEMO DATA", 30, W - 60, H - 44, WHITE, "right", alpha=0.55)

    return _surface.draw(go).copy()


def frame(f):
    calm = PUSH > f > 232 or HERO + 100 < f < LOWER or f > LOWER + 70
    n = 4 if calm else 8
    top = fm.exposed(layer, f, n, 0.55)
    base = backdrop(f)
    x = base * (1 - top[:, :, 3:4]) + top[:, :, :3]
    small = cv2.resize(np.clip(x - 0.55, 0, None), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    glow = cv2.GaussianBlur(small, (0, 0), 4) * 0.30 + cv2.GaussianBlur(small, (0, 0), 24) * 0.42
    x = x + cv2.resize(glow, (W, H))
    # A pass of the lens: colors part a little towards the corners.
    zoom = lambda ch, k: cv2.warpAffine(ch, np.array([[k, 0, W / 2 * (1 - k)], [0, k, H / 2 * (1 - k)]], "f4"), (W, H), borderMode=cv2.BORDER_REPLICATE)  # noqa: E731
    x = np.dstack([zoom(x[:, :, 0], 1.0012), x[:, :, 1], zoom(x[:, :, 2], 0.9988)])
    return fm.grain(np.clip(x, 0, 1), f, 0.006, 8)


# Sound: brass, drums and air ---------------------------------------------------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.6, 6500, 801, 0.006), "hall": s.room(2.6, 5000, 802, 0.03)})
    B = 30

    def whoosh(at, long, low, high, db, pan=(-0.8, 0.8)):
        d.play(s.paint(long, lambda p: low + (high - low) * p, 1.0, lambda p: np.sin(np.pi * p ** 0.7) ** 1.5, 810 + int(at)), at, db, pan, room=-14)

    def hit(at, db=0):
        d.play(s.boom(1.1, 38, 110, 0.4), at, -3 + db, 0, hall=-14)
        d.play(s.clap(0.3, 803), at, -14 + db, 0.1, hall=-8)

    def horns(at, notes, long, db=-12, blast=1.0):
        for j, n in enumerate(notes):
            d.play(s.brass(n, long, blast, 3, 804 + j), at, db, -0.5 + j / max(1, len(notes) - 1), hall=-10)

    whoosh(0, 0.6, 3000, 400, -9)
    hit(8)
    horns(8, ("D3", "A3", "D4", "F4"), 0.32)
    horns(30, ("D3", "A3", "D4", "F4"), 0.16, -14)
    horns(45, ("C3", "G3", "C4", "E4"), 0.40, -12)
    # Drums under the table: toms and claps, half bar call and answer.
    for k in range(2, 10):
        at = k * B
        d.play(s.kick(0.3, 48, 180, 0.4, 28), at, -4, 0)
        d.play(s.kick(0.16, 80, 220, 0.2, 40), at + 22.5, -11, 0.3, room=-12)
        if k % 2:
            d.play(s.clap(0.28, 805), at, -11, 0, room=-10)
        for j in range(4):
            d.play(s.hat(0.04, 806 + j), at + j * 7.5, -21 + 3 * (j == 2), 0.25)
    for k, n in enumerate(("D2", "D2", "Bb1", "C2", "D2", "D2", "Bb1", "C2")):
        for j in range(4):
            d.play(s.saw_bass(n, 0.11, 380, 14), (k + 2) * B + j * 7.5, -14 - 2 * (j % 2), 0)
    line = ((60, "D4"), (75, "F4"), (90, "A4"), (120, "G4"), (135, "F4"), (150, "D4"), (180, "F4"), (195, "G4"), (210, "A4"), (240, "Bb4"), (255, "C5"), (270, "C#5"))
    for at, n in line:
        horns(at, (n[:-1] + str(int(n[-1]) - 1), n), 0.20, -15, 0.8)
    for i in range(5):
        whoosh(BOARD + i * 5, 0.22, 900 + 300 * i, 2600, -22, (0.8 * (-1) ** i, 0))
    # Counters.
    last = 0
    for f in range(60, 300):
        v = int(SCORE["D"](f))
        if v != last:
            last = v
            d.play(s.tick(2100 + (v - 1238) * 34, 0.018, 820 + v % 30), f, -17, 0.4, room=-18)
    for at, _, _ in SWAPS:
        whoosh(at - 4, 0.34, 500, 3400, -14, (0.3, -0.3))
        d.play(s.stab(("D5", "A5"), 0.24, 3), at + 14, -14, 0.2, hall=-10)
    d.play(s.paint(1.2, lambda p: 300 + 7000 * p ** 2, 1.0, lambda p: p ** 2, 830), 228, -14, 0, hall=-14)
    for j in range(12):
        d.play(s.kick(0.12, 90, 240, 0.3, 40), 252 + j * 3.6 * (1 - j * 0.012), -16 + j * 0.8, 0)
    # Wipe, then the fanfare.
    whoosh(WIPE - 4, 0.75, 260, 4200, -11)
    hit(WIPE + 8, -5)
    hit(330)
    horns(330, ("D3", "A3", "D4", "F#4", "A4"), 0.70, -11)
    horns(375, ("D3", "A3", "D4", "F#4"), 0.14, -14)
    horns(390, ("G3", "B3", "D4", "G4", "B4"), 0.42, -12)
    horns(420, ("A3", "C#4", "E4", "A4"), 0.42, -12)
    horns(450, ("D3", "A3", "D4", "F#4", "A4", "D5"), 1.0, -11)
    for k in range(11, 17):
        d.play(s.kick(0.3, 48, 180, 0.4, 28), k * B, -4, 0)
        if k % 2 == 0:
            d.play(s.clap(0.28, 807), k * B, -11, 0, room=-10)
        for j in range(4):
            d.play(s.hat(0.04, 808 + j), k * B + j * 7.5, -21 + 3 * (j == 2), 0.25)
    for k, n in ((11, "D2"), (12, "D2"), (13, "G1"), (14, "A1"), (15, "D2"), (16, "D2")):
        d.play(s.saw_bass(n, 0.42, 420, 5), k * B, -11, 0)
    for j in range(3):
        d.play(s.stab(("D5", "F#5"), 0.12, 3), HERO + 28 + j * 6, -19, -0.6 + 0.3 * j, room=-10)
    whoosh(LOWER, 0.5, 3000, 500, -13, (0.6, -0.8))
    hit(LOWER + 24, -3)
    horns(LOWER + 24, ("D3", "A3", "D4", "F#4", "A4"), 0.9, -13, 0.8)
    # The crowd, a long breath of noise that swells with the lead.
    crowd = s.band(s.noise(10, 840), 350, 2600) * np.interp(np.linspace(0, 600, 10 * s.SR), [0, 60, 230, 278, 330, 420, 520, 600], [0.2, 0.25, 0.35, 0.9, 1.0, 0.6, 0.45, 0.4])
    d.play(crowd, 0, -27, 0, hall=-12)
    return s.master(d.mix(), -14.0, end=0.35)

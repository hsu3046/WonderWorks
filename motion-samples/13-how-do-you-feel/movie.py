"""13 How do you feel? A question dissolves into moods. The water is in scene.py; the pictures poured in are drawn here."""

import math

import numpy as np
import skia as sk

import draw2d as fm
import synth as s

W, H, FPS, FRAMES = 1080, 1920, 60, 600
MARKS = [0, 96, 176, 290, 388, 486]


def face(c, mood):
    """A round face made of ink; eyes and mouth are gaps."""
    hole = sk.Paint(AntiAlias=True, BlendMode=sk.BlendMode.kClear)
    gap = fm.paint("#000000", 1, 58)
    gap.setBlendMode(sk.BlendMode.kClear)
    c.drawCircle(540, 960, 372, fm.paint("#FFFFFF"))
    if mood == "happy":
        for x in (400, 680):
            p = sk.Path()
            p.addArc(sk.Rect.MakeXYWH(x - 62, 830, 124, 120), 195, 150)
            c.drawPath(p, gap)
        p = sk.Path()
        p.addArc(sk.Rect.MakeXYWH(345, 850, 390, 350), 18, 144)
        c.drawPath(p, gap)
    if mood == "sad":
        for x in (415, 665):
            c.drawOval(sk.Rect.MakeXYWH(x - 38, 850, 76, 100), hole)
        p = sk.Path()
        p.addArc(sk.Rect.MakeXYWH(390, 1085, 300, 220), 205, 130)
        c.drawPath(p, gap)
    if mood == "mad":
        for side in (-1, 1):
            c.drawLine(540 + side * 215, 800, 540 + side * 75, 880, gap)
            c.drawCircle(540 + side * 135, 930, 40, hole)
        p = sk.Path()
        p.moveTo(375, 1150)
        for k in range(1, 7):
            p.lineTo(375 + k * 55, 1150 - (56 if k % 2 else 0))
        c.drawPath(p, gap)


def lines(c, words, size, leading):
    y = 960 - leading * (len(words) - 1) / 2 + size * 0.33
    for k, w in enumerate(words):
        c.drawPath(fm.text("BricolageGrotesque.ttf", w, size, 540, y + k * leading, align=0.5, tracking=-0.03, axes={"wght": 800, "wdth": 100, "opsz": 96}).path, fm.paint("#FFFFFF"))


def bake(folder):
    card = fm.Surface(W, H)
    draw = {"ask": lambda c: lines(c, ("How", "do you", "feel?"), 330, 300), "last": lambda c: lines(c, ("It’s all", "right."), 300, 280)}
    for mood in ("happy", "sad", "mad"):
        draw[mood] = lambda c, m=mood: face(c, m)
    for name, fn in draw.items():
        np.save(folder / f"{name}.npy", card.draw(fn)[:, :, 3].astype("f4"))


# Sound: water all the way through, and one instrument for every mood ---------------------------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.8, 5200, 1301, 0.01), "hall": s.room(3.4, 4200, 1302, 0.03)})
    r = np.random.default_rng(1303)

    def pour(at, long, db, low=240, high=1500, pan=(-0.6, 0.6)):
        d.play(s.paint(long, lambda p: low + (high - low) * np.sin(np.pi * p) ** 1.3, 1.2, lambda p: np.sin(np.pi * p ** 0.6) ** 1.6, 1310 + int(at)), at, db, pan, hall=-10)
        for _ in range(int(16 * long)):
            f = r.uniform(260, 900)
            d.play(s.boing(f, f * r.uniform(1.3, 1.9), r.uniform(0.03, 0.09)), at + r.beta(2, 3) * long * 60, -27 + r.uniform(-6, 2), r.uniform(-0.8, 0.8), room=-8)

    def tune(make, notes, at, step, db, **sends):
        for j, n in enumerate(notes):
            d.play(make(n), at + j * step, db, -0.35 + 0.7 * j / max(1, len(notes) - 1), **sends)

    d.play(s.paint(10, lambda p: 210 + 60 * np.sin(p * 19), 1.4, lambda p: 0.7 + 0.3 * np.sin(p * 31) ** 2, 1304), 0, -27, 0, hall=-14)
    pour(0, 0.8, -20)
    # A question: it rises and is left open.
    tune(lambda n: s.piano(n, 2.4, 0.5), ("D3", "A3", "E4", "G4"), 8, 15, -10, hall=-12)
    d.play(s.piano("B4", 2.6, 0.5), 74, -11, 0.4, hall=-10)
    for at, long in ((96, 1.5), (236, 1.1), (338, 1.1), (426, 1.2)):
        pour(at - 4, long, -11, 200, 1900, (-0.7, 0.7) if at % 4 == 0 else (0.7, -0.7))
        d.play(s.boom(1.2, 34, 80, 0.1, 1305), at, -12, 0, hall=-14)
    # Happy.
    tune(lambda n: s.marimba(n, 0.7, 0.9), ("G4", "B4", "D5", "G5", "B5", "D6"), 180, 7.5, -10, room=-10, hall=-16)
    tune(lambda n: s.pluck(n, 1.2, 0.7, 1306), ("G2", "D3", "B3", "G4"), 180, 3, -13, hall=-14)
    d.play(s.bell("G6", 1.2, 0.5), 226, -21, 0.3, hall=-8)
    # Sad.
    for j, n in enumerate(("C3", "G3", "Eb4")):
        d.play(s.strings(n, 1.9, 0.5, 0.9, 0.35, 0.4, 6, 1320 + j), 286, -16, -0.4 + 0.4 * j, hall=-8)
    tune(lambda n: s.piano(n, 2.0, 0.4), ("G4", "Eb4", "D4", "C4"), 292, 13, -10, hall=-9)
    # Mad.
    for j, n in enumerate(("E2", "Bb2", "E3", "F3")):
        for at in (388, 403, 410.5):
            d.play(s.brass(n, 0.16 if at < 410 else 0.34, 1.2, 3, 1330 + j), at, -14, -0.4 + 0.27 * j, room=-12)
    for at in (388, 403, 410.5):
        d.play(s.kick(0.3, 44, 190, 0.6, 26), at, -5, 0, room=-14)
    # And it settles.
    pour(480, 1.0, -20)
    for j, n in enumerate(("D3", "A3", "F#4", "A4")):
        d.play(s.strings(n, 2.1, 0.5, 0.9, 0.35, 0.25, 6, 1340 + j), 484, -18, -0.4 + 0.27 * j, hall=-8)
    tune(lambda n: s.piano(n, 2.6, 0.5), ("D3", "A3", "E4", "F#4", "A4", "D5"), 490, 12, -9.5, hall=-10)
    return s.master(d.mix(), -15.5, end=0.5)

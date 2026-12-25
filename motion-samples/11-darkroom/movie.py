"""11 A darkroom. "Imagine a moment that doesn't exist yet." """

import cv2
import numpy as np

import draw2d as fm
import synth as s
from paths import work

W, H, FPS, FRAMES = 1920, 1080, 24, 240
CRF = 19
MARKS = [0, 62, 150, 184, 212]


def bake(folder):
    pass


HANG_FROM = 150  # as in scene.py
LINES = [("Imagine a moment", 14, 58, 988), ("that doesn’t exist yet.", 206, 999, 988)]


def frame(f):
    y = cv2.cvtColor(cv2.imread(str(work("11") / "card" / f"{f:04d}.png")), cv2.COLOR_BGR2RGB).astype("f4") / 255
    for words, a, b, at in LINES:
        if a <= f < b:
            run = fm.text("InstrumentSerif-Regular.ttf", words, 92, W / 2, at, align=0.5)
            p = fm.out(f, a, a + 14) * (1 - fm.out(f, b - 10, b))

            def draw(c):
                c.drawPath(run.path, fm.paint("#FFFFFF", p))
            y = fm.over(y, fm.Surface(W, H).draw(draw))
    return y


def drip(high, seconds=0.09):
    """A drop meets water: a short bubble whose pitch rises."""
    t = s.time(seconds)
    f = high * (1 + 0.9 * t / seconds)
    return s.fade(np.sin(2 * np.pi * np.cumsum(f) / s.SR) * np.exp(-t * 42), 0.0008, 0.01) * 0.5


def song(points, seconds, seed):
    """A whale: one slow gliding voice with a rough edge."""
    t = s.time(seconds)
    x, y = np.array(points, float).T
    f = np.exp(np.interp(t / seconds, x, np.log(y))) * (1 + 0.012 * np.sin(2 * np.pi * 5.1 * t + seed))
    a = 2 * np.pi * np.cumsum(f) / s.SR
    voice = np.sin(a + 0.8 * np.sin(a)) + 0.35 * np.sin(2 * a) + 0.12 * np.sin(3 * a + 1)
    return s.fade(voice * np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 0.8 * 0.3, 0.05, 0.2)


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.5, 4200, 401, 0.008), "sea": s.room(4.5, 3600, 402, 0.04)})
    r = np.random.default_rng(403)
    # The room: a fan, a timer that ticks where its hand does, water in a tray.
    d.play(s.fade(s.band(s.noise(8.6, 404), 45, 170) * 0.5, 0.3, 1.6), 0, -23, 0)
    for k in range(0, 8):
        gain = -19 - (0 if k < 6 else 5 * (k - 5))
        d.play(s.tick(2100 if k % 2 else 1750, 0.02, 405), 24 * k, gain, 0.45, room=-9)
        d.play(s.tick(620, 0.03, 406), 24 * k + 0.4, gain - 4, 0.45, room=-9)
    for at, long, db, pan in ((5, 1.5, -17, (0.3, -0.2)), (26, 1.2, -19, (-0.2, 0.3)), (60, 1.5, -18, (0.3, -0.3)), (92, 1.4, -21, (-0.3, 0.2)), (122, 1.2, -23, (0.2, -0.1))):
        d.play(s.paint(long, lambda p: 420 + 500 * np.sin(np.pi * p * 2.0) ** 2, 1.3, lambda p: np.sin(np.pi * p) ** 1.4 * (0.6 + 0.4 * np.sin(p * 23.0)), 410 + at), at, db, pan, room=-10)
        for _ in range(7):
            d.play(drip(r.uniform(380, 1100), r.uniform(0.04, 0.09)), at + r.uniform(0, long * 20), db - r.uniform(2, 9), r.uniform(-0.4, 0.4), room=-8)
    for at, db in ((42, -21), (64, -19), (69, -23)):  # tongs on enamel
        for k in (1310, 2180, 3420):
            t = s.time(0.22)
            d.play(s.fade(np.sin(2 * np.pi * k * t) * np.exp(-t * 26) * 0.3, 0.0005, 0.02), at, db, 0.35, room=-7)
    # The picture comes: one low note, then more of the chord with every tone on the paper.
    for j, (n, at) in enumerate((("D3", 58), ("A3", 76), ("E4", 92), ("F#4", 108), ("C#5", 124))):
        d.play(s.strings(n, (196 - at) / 24, 1.4, 1.2, 0.22, 0.12, 5, 420 + j), at, -19 + 0.6 * j, -0.5 + 0.25 * j, sea=-9)
    for at, n in ((88, "A5"), (102, "C#6"), (118, "E6"), (134, "F#6")):
        d.play(s.bell(n, 2.0, 0.4), at, -24, r.uniform(-0.5, 0.5), sea=-6)
    # On the line: drops fall where they are seen to fall.
    for i, x in enumerate((-0.62, 0.18, 0.97)):
        for k in range(12):
            at = (k + 0.45 + 0.30 - 0.37 * i) / 0.62 * 24
            if HANG_FROM < at < 196:
                d.play(drip(r.uniform(700, 1300)), at, -17, x * 0.6, room=-6, sea=-18)
    # It moves.
    d.play(s.paint(2.4, lambda p: 260 + 900 * p, 1.6, lambda p: p ** 1.5 * (1 - p) ** 0.3, 430), 176, -17, (-0.6, 0.5), sea=-10)
    for j, n in enumerate(("D2", "A2", "D3", "F#3", "A3", "E4", "F#4", "A4", "C#5")):
        d.play(s.strings(n, 2.7, 0.9, 0.5, 0.42, 0.22, 7, 440 + j), 188, -15.5, -0.6 + 0.15 * j, sea=-8)
    d.play(s.boom(2.0, 36, 74, 0.05, 431), 198, -12, 0, sea=-12)
    d.play(song(((0, 190), (0.25, 330), (0.55, 300), (0.8, 420), (1, 250)), 1.75, 1), 186, -11, (0.1, -0.35), sea=-3)
    d.play(song(((0, 420), (0.4, 610), (1, 350)), 0.95, 2), 222, -17, (-0.4, -0.1), sea=-2)
    for j, n in enumerate(("D3", "A3", "F#4", "E5")):
        d.play(s.piano(n, 2.0, 0.45, 450 + j), 206 + 1.5 * j, -16, -0.3 + 0.2 * j, sea=-9)
    return s.master(d.mix(), -14.5, end=0.35)

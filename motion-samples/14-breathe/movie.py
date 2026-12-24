"""14 Breathe in. Breathe out. The room is drawn by scene.py; this adds words that breathe, and the air."""

import cv2
import numpy as np

import draw2d as fm
import paths
import synth as s
from draw2d import clamp, mix, smooth

W, H, FPS, FRAMES = 1920, 1080, 60, 720
MARKS = [0, 324, 360, 696]
CARD = paths.work("14") / "card"

LINES = [("Breathe in.", 14, 330, 1), ("Breathe out.", 366, 706, -1)]
_surface = None


def ease(p):
    return p * p * p * (p * (p * 6 - 15) + 10)


def words(t):
    """Letters fill with air: heavier, wider and further apart, then the other way."""
    global _surface
    if _surface is None:
        _surface = fm.Surface(W, 420)

    def go(c):
        for line, start, end, way in LINES:
            air = ease(clamp((t - start) / (end - start - 20)))
            air = air if way > 0 else 1 - air
            shown = smooth(t, start, start + 46) * (1 - smooth(t, end - 40, end))
            if shown <= 0:
                continue
            axes = {"wght": mix(250, 620, air), "wdth": mix(78, 100, air), "opsz": 96}
            run = fm.text("BricolageGrotesque.ttf", line, mix(118, 134, air), W / 2, 210, align=0.5, tracking=mix(-0.02, 0.10, air), axes=axes)
            c.drawPath(run.path, fm.paint("#FFFFFF", shown))

    return _surface.draw(go)


def frame(f):
    x = cv2.imread(str(CARD / f"{f:04d}.png"))[:, :, ::-1].astype("f4") / 255
    ink = words(f)[:, :, 3:4]
    if ink.max() > 0:
        top = 632
        part = x[top:top + 420]
        soft = cv2.GaussianBlur(ink, (0, 0), 34)[:, :, None]
        part *= 1 - 0.34 * np.clip(soft * 1.5, 0, 1) * ink.max()  # none left while the words fade
        glow = cv2.GaussianBlur(ink, (0, 0), 10)[:, :, None]
        part += (1 - part) * np.clip(ink + 0.20 * glow, 0, 1)
    return x


# Sound: two chords that lean on each other, and air through a narrow and a wide opening ------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"hall": s.room(4.5, 3600, 1401, 0.04)}, tail=6.0)
    # In: the vowel of the breath rises. Out: it sinks.
    d.play(s.paint(5.7, lambda p: 420 + 1500 * p ** 1.4, 0.9, lambda p: np.sin(np.pi * np.clip(p, 0, 1) ** 0.85) ** 1.3 * (0.4 + 0.6 * p), 1402), 0, -9, (-0.5, 0.5), hall=-8)
    d.play(s.paint(5.7, lambda p: 3200 + 2600 * p, 0.8, lambda p: np.sin(np.pi * p) ** 2, 1403), 0, -27, (0.6, -0.4), hall=-10)
    d.play(s.paint(6.1, lambda p: 1300 - 960 * p ** 0.7, 1.0, lambda p: np.sin(np.pi * np.clip(p, 0, 1) ** 0.55) ** 1.4, 1404), 360, -14, (0.4, -0.4), hall=-8)
    for k, (chord, at, long) in enumerate(((("D2", "A2", "F#3", "C#4", "E4"), -24, 6.6), (("G2", "D3", "B3", "F#4", "A4"), 330, 7.0))):
        for j, n in enumerate(chord):
            y = s.strings(n, long, 2.6, 2.6, 0.18, 0.18, 6, 1410 + 7 * k + j)
            if at < 0:  # begins before the seam: put it at the end of the round
                d.play(y, FRAMES + at, -17 - 1.2 * j, -0.6 + 0.3 * j, hall=-6)
            else:
                d.play(y, at, -17 - 1.2 * j, 0.6 - 0.3 * j, hall=-6)
    # Light catches the gold: single bells climb on the way in, fall on the way out.
    for at, n in ((40, "A4"), (112, "C#5"), (176, "E5"), (232, "F#5"), (280, "A5"), (326, "C#6")):
        d.play(s.bell(n, 3.0, 0.5), at, -25 + at / 60, -0.5 + at / 326, hall=-5)
    for at, n in ((372, "B5"), (424, "A5"), (484, "F#5"), (556, "D5"), (640, "B4")):
        d.play(s.bell(n, 3.0, 0.5), at, -21 - (at - 372) / 70, 0.5 - (at - 372) / 270, hall=-5)
    # Two slow beats of a heart in each half.
    for at in (0, 90, 180, 270, 360, 450, 540, 630):
        d.play(s.boom(0.9, 38, 62, 0.05, 1405), at, -19, 0)
        d.play(s.boom(0.7, 40, 58, 0.05, 1406), at + 17, -24, 0)
    whole = d.mix(extra=6.0)
    loop = whole[: d.length].copy()
    for i in range(d.length, len(whole), d.length):  # what rings past the end is heard at the start
        rest = whole[i:i + d.length]
        loop[: len(rest)] += rest
    return s.master(loop, -18.0, end=0)

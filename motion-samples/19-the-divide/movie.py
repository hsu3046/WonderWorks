"""19 A title sequence for a series that does not exist: The AI Divide. The shots are made in scene.py."""

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s
from paths import work

W, H, FPS, FRAMES = 1920, 804, 24, 432
MARKS = [0, 70, 146, 202, 220, 300, 350, 376]
CRF = 18
TITLE, TRACK = "THE AI DIVIDE", 0.42


def bake(folder):
    """The title without the I of AI, as distances; the I will be the light. One unit is the height of a capital."""
    run = fm.text("Barlow-SemiBold.ttf", TITLE, 1000, 0, 0, tracking=TRACK)
    spots = [p.path for p in run.clusters]
    beam = next(i for i, p in enumerate(run.clusters) if p.start == TITLE.index("AI") + 1)
    box = spots[beam].computeTightBounds()
    cap = box.height()
    left, right = run.path.computeTightBounds().left(), run.path.computeTightBounds().right()
    margin, px = 0.6, 128
    wide, tall = (right - left) / cap + 2 * margin, 2.4
    w, h = int(wide * px), int(tall * px)
    k = px / cap
    m = sk.Matrix()
    m.setTranslate(-left, -box.centerY())
    m.postScale(k, k)
    m.postTranslate(margin * px, h / 2)
    ink = np.zeros((h * 2, w * 2), "u1")
    for i, spot in enumerate(spots):
        if i != beam:
            path = sk.Path(spot)
            path.transform(m)
            path.transform(sk.Matrix.Scale(2, 2))
            ink |= (fm.Surface(w * 2, h * 2).draw(lambda c: c.drawPath(path, fm.paint("#FFFFFF")))[:, :, 3] > 0.5).astype("u1")
    far = (cv2.distanceTransform(1 - ink, cv2.DIST_L2, 5) - cv2.distanceTransform(ink, cv2.DIST_L2, 5)) / (2 * px)
    np.save(folder / "letters.npy", cv2.resize(far.astype("f4"), (w, h), interpolation=cv2.INTER_AREA))
    # Where the beam is: the map is laid so that the beam stands at x = 0. Its place on the screen centers the title.
    at = (box.centerX() - left) / cap + margin
    middle = wide / 2 - at
    beam_on_screen = 0.5 - middle / (2 * 4.9 * W / H)
    np.save(folder / "layout.npy", np.array([wide, tall, middle, beam_on_screen], "f4"))


LINES = (("EVERYONE GOT THE SAME KEY.", 84, 140, 0.68), ("NOT EVERYONE FOUND THE DOOR.", 238, 296, 0.3))


def frame(f):
    y = cv2.cvtColor(cv2.imread(str(work("19") / "card" / f"{f:04d}.png")), cv2.COLOR_BGR2RGB).astype("f4") / 255
    for words, a, b, dim in LINES:
        if a - 6 <= f < b:
            run = fm.text("Barlow-Medium.ttf", words, 30, W / 2, H - 74, align=0.5, tracking=0.34)
            n = len(run.clusters)

            def draw(c):
                for i, piece in enumerate(run.clusters):
                    p = fm.smooth(f, a + 9 * i / n, a + 9 * i / n + 9) * (1 - fm.smooth(f, b - 9, b - 1))
                    c.drawPath(piece.path, fm.paint("#F6E7D2", 0.95 * p))
            top = fm.Surface(W, H).draw(draw)
            # The light passes behind the words, so the foot of the picture dims while they stand there.
            here = fm.smooth(f, a - 6, a + 12) * (1 - fm.smooth(f, b - 12, b))
            row = np.clip((np.arange(H)[:, None] - (H - 300)) / 210, 0, 1)
            foot = dim * here * row * row * (3 - 2 * row)
            near = np.clip(3.0 * fm.blur(top[:, :, 3], 6), 0, 1)
            soft = (1 - (1 - foot) * (1 - 0.6 * near))[:, :, None]
            warm = 1 - foot[:, :, None] * np.array([0.0, 0.22, 0.55], "f4")
            y = fm.over(y * (1 - soft) * warm, top)
    return y


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(1.1, 3800, 1901, 0.012), "hall": s.room(5.5, 3200, 1902, 0.04)}, tail=3.0)
    r = np.random.default_rng(1903)

    def drone(notes, start, end, db, attack=1.2, release=1.0, bright=0.25, pan=0.5):
        for j, n in enumerate(notes):
            d.play(s.strings(n, (end - start) / FPS, attack, release, bright, 0.25, 6, 1910 + j), start, db, pan * (2 * j / max(1, len(notes) - 1) - 1), hall=-9)

    def metal(at, f, db, pan, long=0.5):
        t = s.time(long)
        y = sum(np.sin(2 * np.pi * f * k * t + k) * np.exp(-t * (7 + 5 * j)) / (1 + j) for j, k in enumerate((1.0, 2.76, 5.40, 8.93)))
        d.play(s.fade(y * 0.4, 0.0006, 0.04), at, db, pan, hall=-7)

    # A pulse under everything.
    for at in range(0, 350, 24):
        d.play(s.kick(0.5, 34, 62, 0.0, 9), at, -17 + 4 * at / 350, 0, hall=-20)
    # The ridge: close, dry, slow light.
    drone(("D2", "A2"), 0, 150, -13)
    d.play(s.paint(3.2, lambda p: 380 + 1500 * p, 0.7, lambda p: np.sin(np.pi * p) ** 1.6 * (0.6 + 0.4 * np.sin(p * 90) ** 2), 1904), 0, -25, (-0.6, 0.6), hall=-10)
    for at, f in ((14, 1480), (33, 1108), (54, 1660)):
        metal(at, f, -21, r.uniform(-0.5, 0.5), 1.6)
    # A thousand keys: every glint is a small strike, first few, then many.
    d.play(s.boom(2.2, 30, 60, 0.15, 1905), 70, -10, 0, hall=-10)
    at = 74.0
    while at < 140:
        p = (at - 74) / 66
        metal(at, float(r.choice((1174.7, 1396.9, 1760.0, 2093.0, 2349.3))) * r.uniform(0.997, 1.003), -25 + 5 * np.sin(np.pi * p) + r.uniform(-3, 2), 1.5 * p - 0.75, 0.9)
        at += r.uniform(0.8, 3.4) * (1.5 - np.sin(np.pi * p))
    d.play(s.strings("F3", 3.2, 1.4, 1.0, 0.3, 0.3, 6, 1920), 76, -18, 0.3, hall=-7)
    # The lock: the key slides, each pin falls into place.
    d.play(s.paint(2.5, lambda p: 2600 + 1400 * np.sin(p * 40), 0.9, lambda p: np.clip(1.2 * np.sin(np.pi * p ** 0.8), 0, 1) * (0.35 + 0.65 * (np.sin(p * 118) > 0.2)), 1906), 141, -24, (-0.7, 0.2), room=-8)
    slide = lambda f: -3.25 * (1 - fm.smooth(f, 140, 200))
    for i in range(5):
        when = next(f for f in np.arange(140, 201, 0.05) if slide(f) >= i * 0.42 - 2.36 + 0.36)
        d.play(s.tick(1500 + 170 * i, 0.05), when, -11, -0.1 + 0.12 * i, room=-7)
        metal(when, 520 + 60 * i, -17, -0.1 + 0.12 * i, 0.5)
    d.play(s.kick(0.22, 70, 260, 0.9, 40), 199, -8, 0, room=-7, hall=-16)
    metal(199, 392, -11, 0, 1.6)
    d.play(s.paint(0.85, lambda p: 500 + 5200 * p * p, 1.0, lambda p: p ** 2.4, 1907), 200, -13, 0, hall=-14)
    drone(("D2", "A2", "Eb3"), 146, 222, -15, 0.8, 0.12)
    # The hall: the gap opens and the sound with it.
    d.play(s.boom(3.2, 27, 74, 0.35, 1908), 220, -3.5, 0, hall=-9)
    for j, n in enumerate(("D2", "A2", "D3", "F3", "A3", "D4")):
        d.play(s.brass(n, 3.0, 0.35, 4, 1930 + j), 222 + 2 * j, -15 + 0.5 * j, -0.6 + 0.24 * j, hall=-12)
    drone(("D3", "A3", "F4", "C5"), 226, 299, -14, 1.8, 0.10, 0.45, 0.8)
    # From above: nearly nothing, one high thread and air.
    d.play(s.strings("A5", 2.4, 0.3, 0.4, 0.35, 0.2, 4, 1940), 300, -23, 0.35, hall=-5)
    d.play(s.strings("D2", 2.6, 0.5, 0.2, 0.2, 0.2, 5, 1941), 300, -21, -0.3, hall=-8)
    d.play(s.paint(2.3, lambda p: 700 - 260 * p, 1.1, lambda p: 0.5 + 0.5 * np.sin(p * 9) ** 2, 1909), 300, -25, (0.6, -0.6), hall=-8)
    # The line becomes a letter.
    d.play(s.paint(1.15, lambda p: 3800 * (1 - p) ** 1.5 + 160, 0.9, lambda p: p ** 1.7, 1911), 349, -12, 0, hall=-12)
    d.play(s.boom(3.6, 26, 96, 0.4, 1912), 376, -2.5, 0, hall=-7)
    metal(376, 294, -10, 0, 3.0)
    for j, n in enumerate(("D1", "D2", "A2", "E3", "F3")):
        d.play(s.piano(n, 4.5, 0.55, 1950 + j), 376, -9 - 0.8 * j, -0.3 + 0.15 * j, hall=-7)
    d.play(s.piano("E5", 3.0, 0.35, 1957), 397, -17, 0.3, hall=-5)
    return s.master(d.mix(), -16.5, end=0.9)

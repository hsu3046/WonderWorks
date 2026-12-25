"""02 Choose. One word, four materials, then six at once. The sets are lit and filmed in scene.py."""

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s

W, H, FPS, FRAMES = 1920, 1080, 60, 600
MARKS = [0, 136, 262, 388, 500, 552]
WORD, PX, MARGIN, TALL = "CHOOSE", 400, 0.5, 2.0  # pixels per unit; one unit is the height of a capital
WIPES = (136, 262, 388, 496)
FLIPS = [500 + 7 * i for i in range(6)]


def bake(folder):
    run = fm.text("Barlow-Black.ttf", WORD, 1000, 0, 0, tracking=0.045)
    b, e = run.path.computeTightBounds(), run.clusters[1].path.computeTightBounds()
    cap = e.height()
    wide = b.width() / cap + 2 * MARGIN
    w, h = int(wide * PX), int(TALL * PX)
    k = PX / cap
    m = sk.Matrix()
    m.setTranslate(-b.left(), -e.bottom())
    m.postScale(k, k)
    m.postTranslate(MARGIN * PX, h - 0.5 * PX)  # the foot of the letters is 0.5 above the lower edge
    path = sk.Path(run.path)
    path.transform(m)
    ink = (fm.Surface(w, h).draw(lambda c: c.drawPath(path, fm.paint("#FFFFFF")))[:, :, 3] > 0.5).astype("u1")
    far = (cv2.distanceTransform(1 - ink, cv2.DIST_L2, 5) - cv2.distanceTransform(ink, cv2.DIST_L2, 5)) / PX
    far = cv2.GaussianBlur(far.astype("f4"), (0, 0), 1.6)
    small = (w // 2, h // 2)
    np.save(folder / "word.npy", cv2.resize(far, small, interpolation=cv2.INTER_AREA))
    # Stitches along a line a little inside every edge.
    lines, _ = cv2.findContours((far < -0.058).astype("u1"), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    dash = fm.paint("#FFFFFF", 1, 0.017 * PX)

    def sew(c):
        for line in lines:
            if len(line) > 60:
                loop = sk.Path()
                loop.addPoly([sk.Point(float(x), float(y)) for x, y in line[::3, 0]], True)
                n = max(4, round(sk.PathMeasure(loop, True).getLength() / (0.085 * PX)))
                step = sk.PathMeasure(loop, True).getLength() / n
                dash.setPathEffect(sk.DashPathEffect.Make([step * 0.55, step * 0.45], 0))
                c.drawPath(loop, dash)
    sewn = fm.Surface(w, h).draw(sew)[:, :, 3]
    np.save(folder / "sewn.npy", cv2.resize(cv2.GaussianBlur(sewn, (0, 0), 1.6), small, interpolation=cv2.INTER_AREA))
    # Where every letter stands: middle and half of its cell.
    boxes = [c.path.computeTightBounds() for c in run.clusters]
    edges = [-MARGIN - wide / 2 + MARGIN] + [((p.right() + q.left()) / 2 - b.left()) / cap - wide / 2 + MARGIN for p, q in zip(boxes, boxes[1:])] + [wide / 2]
    np.save(folder / "layout.npy", np.array([wide, TALL] + [v for l, r in zip(edges, edges[1:]) for v in ((l + r) / 2, (r - l) / 2)], "f4"))


BEAT = 31.5  # frames: four beats to every world


def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.6, 6500, 201, 0.01), "hall": s.room(3.0, 6000, 202, 0.025)})
    r = np.random.default_rng(203)

    def sweep(at):
        """The plane passes."""
        d.play(s.paint(0.62, lambda p: 500 + 6500 * p ** 1.4, 0.9, lambda p: np.sin(np.pi * p ** 1.3) ** 1.5, 210 + at), at - 6, -11, (-0.9, 0.9), hall=-13)
        d.play(s.boom(0.9, 38, 110, 0.2, 205), at, -8, 0, hall=-18)

    def crack(at, db, pan):
        for j in range(r.integers(3, 7)):
            d.play(s.tick(r.uniform(1800, 5200), r.uniform(0.01, 0.03), 220 + j), at + j * r.uniform(0.4, 1.6), db - 2 * j, pan, hall=-6)

    # Ice: glass, air, a crack now and then.
    for j, n in enumerate(("A3", "E4", "B4", "C5")):
        d.play(s.strings(n, 2.5, 0.9, 0.5, 0.35, 0.15, 5, 230 + j), 0, -18, -0.6 + 0.4 * j, hall=-6)
    for at, n in ((0, "E5"), (15.75, "B5"), (31.5, "C6"), (47.25, "G5"), (63, "E6"), (78.75, "B5"), (94.5, "D6"), (110.25, "G6")):
        d.play(s.bell(n, 1.7, 0.8), at, -13, r.uniform(-0.6, 0.6), hall=-5)
    for at in (6, 38, 71, 104, 121):
        crack(at, -15, r.uniform(-0.7, 0.7))
    # Neon: it catches, hums and beats.
    sweep(136)
    t = s.time(2.05)
    hum = sum(np.sin(2 * np.pi * 120 * k * t + k) / k for k in (1, 2, 3, 5, 7)) * (0.8 + 0.2 * np.sin(2 * np.pi * 8 * t))
    d.play(s.fade(hum * 0.22, 0.1, 0.1), 140, -21, 0, room=-14)
    for i in range(6):
        for k in (0, 4, 8):
            d.play(s.tick(3400 - 300 * i, 0.02, 240 + i), 140 + 4.4 * i + k, -19, -0.6 + 0.24 * i, room=-8)
    for k in range(8):
        at = 136 + k * BEAT / 2
        d.play(s.saw_bass("F2" if k < 6 else "G2", 0.2, 760, 9), at, -7.5, 0)
        d.play(s.hat(0.05), at + BEAT / 4, -20, 0.3)
        if k % 2 == 0:
            d.play(s.kick(), at, -6, 0)
        if k % 4 == 2:
            d.play(s.clap(), at, -13, 0, room=-8)
    for at, n in ((136, "C5"), (160, "A4"), (175, "C5"), (199, "E5"), (230, "D5")):
        d.play(s.stab((n,), 0.5, 4.0), at, -15, 0.25, hall=-8)
    # Chrome: bright chords, quick metal.
    sweep(262)
    for at, c in ((262, ("G4", "B4", "D5", "A5")), (285.6, ("G4", "B4", "D5", "A5")), (309.25, ("A4", "C5", "E5", "B5")), (340.75, ("B4", "D5", "F#5", "C6")), (364.4, ("B4", "D5", "F#5", "C6"))):
        d.play(s.stab(c, 0.42, 5.0), at, -9.5, 0, room=-10, hall=-14)
    for k in range(16):
        d.play(s.hat(0.03 if k % 4 else 0.12), 262 + k * BEAT / 4, -20, 0.35 if k % 2 else -0.35)
        if k % 4 == 0:
            d.play(s.kick(), 262 + k * BEAT / 4, -6, 0)
            d.play(s.saw_bass(("G1", "G1", "A1", "B1")[k // 4], 0.42, 620, 8), 262 + k * BEAT / 4, -8, 0)
        if k % 8 == 4:
            d.play(s.clap(), 262 + k * BEAT / 4, -12, 0, room=-8)
        d.play(s.bell(("D6", "G6", "A6", "B6")[k % 4], 0.35, 1.2), 262 + k * BEAT / 4, -22, -0.5 + k / 15, hall=-9)
    # Felt: everything goes soft.
    sweep(388)
    for k, n in enumerate(("C4", "G4", "E4", "G4", "D4", "A4", "F4", "A4", "C5", "G4", "E4", "D4", "E4")):
        d.play(s.pluck(n, 0.7, 0.22, 250 + k), 388 + k * BEAT / 4, -8.5, -0.3 + 0.6 * (k % 2), room=-9)
    for k, n in enumerate(("C3", "F2", "C3")):
        d.play(s.marimba(n, 0.9, 0.3), 388 + k * BEAT, -7, 0, room=-10)
        d.play(s.kick(0.2, 60, 120, 0.0, 30), 388 + k * BEAT, -9, 0)
    # The choice: each letter in its own voice, all of them one chord.
    sweep(496)
    turn = 6.5  # a letter shows its new face a quarter turn after it starts
    for i, (n, make) in enumerate((("C5", lambda n: s.bell(n, 1.6, 0.8)), ("E5", lambda n: s.stab((n,), 0.5, 4.0)), ("G5", lambda n: s.bell(n, 0.9, 1.4)),
                                   ("A5", lambda n: s.pluck(n, 0.9, 0.25, 270)), ("C6", lambda n: s.brass(n, 0.4, 0.8, 3, 271)), ("E6", lambda n: s.marimba(n, 0.8, 1.2)))):
        d.play(make(n), 500 + 7 * i + turn, -9, -0.6 + 0.24 * i, room=-10, hall=-9)
        d.play(s.paint(0.3, lambda p: 700 + 1500 * p, 0.8, lambda p: np.sin(np.pi * p), 280 + i), 498 + 7 * i, -21, -0.6 + 0.24 * i)
        d.play(s.kick(0.12, 90, 200, 0.2, 50), 526 + 7 * i, -16, -0.6 + 0.24 * i, room=-12)
    for j, n in enumerate(("C2", "C3", "G3", "E4", "D5")):
        d.play(s.piano(n, 2.2, 0.6, 290 + j), 561, -8, -0.3 + 0.15 * j, hall=-9)
    d.play(s.boom(1.2, 36, 90, 0.15, 295), 561, -9, 0, hall=-14)
    return s.master(d.mix(), -14.5, end=0.3)

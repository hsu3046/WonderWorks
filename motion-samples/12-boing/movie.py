"""12 Boing! Soft toys that spell their own sound. The film itself is made in scene.py."""

import cv2
import numpy as np
import skia as sk

import draw2d as fm
import synth as s

W, H, FPS, FRAMES = 1080, 1920, 60, 480
MARKS = [0, 100, 168, 184, 250, 330]
CELL, HEIGHT, BALL = 2.3, 1.62, 0.36  # units covered by one letter's map, letter height, ball radius


def bake(folder):
    """Six distance maps side by side. Each is CELL wide; the letter stands 0.3 above its lower edge."""
    n, fine = 256, 6
    maps = []
    for name in "BOING!":
        run = fm.text("Barlow-Black.ttf", name, 1000, 0, 0)
        path = sk.Path(run.path)
        b = path.computeTightBounds()
        big = n * fine
        px = big / CELL
        k = HEIGHT * px / b.height()
        m = sk.Matrix()
        m.setTranslate(-b.centerX(), -b.bottom())
        m.postScale(k, k)
        m.postTranslate(big / 2, big - 0.3 * px)
        path.transform(m)
        ink = (fm.Surface(big, big).draw(lambda c: c.drawPath(path, fm.paint("#FFFFFF")))[:, :, 3] > 0.5).astype("u1")
        if name == "!":  # only the upper part; its dot arrives later, and its foot is then the new ground
            count, parts, stats, _ = cv2.connectedComponentsWithStats(ink)
            top = 1 + int(np.argmin(stats[1:, 1]))
            ink = (parts == top).astype("u1")
            down = int(round(big - 0.3 * px - (stats[top, 1] + stats[top, 3])))
            ink = np.roll(ink, down, axis=0)
        far = (cv2.distanceTransform(1 - ink, cv2.DIST_L2, 5) - cv2.distanceTransform(ink, cv2.DIST_L2, 5)) / px
        maps.append(cv2.resize(far.astype("f4"), (n, n), interpolation=cv2.INTER_AREA))
    np.save(folder / "letters.npy", np.hstack(maps))


NOTE = {"G": "C4", "!": "D4", "I": "E4", "N": "G4", "B": "A4", "O": "C5"}


def rubber(low, high, seconds, wobble, deep, grit=0.0):
    """A rubber band: a tone whose pitch swings while it dies away, seen through a moving mouth."""
    t = s.time(seconds)
    f = low + (high - low) * (1 - np.exp(-t * 9))
    f = f * (1 + deep * np.exp(-t * 3.2) * np.sin(2 * np.pi * wobble * t))
    phase = 2 * np.pi * np.cumsum(f) / s.SR
    y = sum(np.sin(k * phase) / k ** 1.3 * (0.35 + 0.65 * np.sin(np.pi * wobble * t + k) ** 2) for k in range(1, 9))
    return s.fade((y + grit * np.tanh(3 * y)) * np.exp(-t * 3.6 / seconds) * 0.4, 0.002, 0.08)


def sound():
    from motion import COLUMN, FREE, HIT, HOME, solve
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.45, 6500, 1201, 0.008), "hall": s.room(1.4, 5200, 1202, 0.02)})
    contacts = solve()[2]
    r = np.random.default_rng(1203)

    def whistle(start, end, high, low, db):
        t = s.time((end - start) / FPS)
        p = t / t[-1]
        f = high + (low - high) * p ** 1.6
        d.play(s.fade(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.012 * np.sin(2 * np.pi * 7 * t))) / s.SR) * (0.25 + 0.75 * p), 0.02, 0.01), start, db, 0, hall=-14)

    last = {}
    for at, who, strength in contacts:
        if who not in NOTE or at - last.get(who, -99) < 10:
            continue
        last[who] = at
        side = 0.35 if COLUMN[who] else -0.35
        level = 20 * np.log10(max(0.2, strength))
        f = s.hz(NOTE[who])
        first = at < HIT
        d.play(s.marimba(NOTE[who], 0.9, 0.8), at, (-7 if first else -10) + level, side, room=-9, hall=-20)
        d.play(rubber(f * 0.5, f * 0.75, 0.42, 13 + 4 * r.random(), 0.16), at, -14 + level, side, room=-12)
        d.play(s.kick(0.16, 70, 170, 0.1, 40), at, -13 + level, side * 0.6)
        if not first:
            d.play(s.pluck(NOTE[who], 0.9, 0.8, 1210), at, -13 + level, side, hall=-12)
    whistle(116, HIT, 1650, 520, -15)
    # The squash: everything is pressed down, then let go at once.
    t = s.time(0.27)
    f = 520 * np.exp(-t * 6.2)
    d.play(s.fade(np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f * (1 + 0.05 * np.sin(2 * np.pi * 31 * t))) / s.SR)) * 0.5, 0.003, 0.03), HIT, -10, 0, room=-10)
    d.play(s.boom(0.7, 44, 120, 0.2, 1204), HIT, -7, 0, room=-14)
    d.play(rubber(70, 175, 1.35, 9.5, 0.34, 0.25), FREE, -3.5, 0, room=-8, hall=-13)
    d.play(rubber(142, 352, 1.1, 9.5, 0.30), FREE, -9, 0.3, room=-8, hall=-12)
    d.play(s.kick(0.3, 50, 230, 0.3, 28), FREE, -6, 0)
    for j, n in enumerate(("C5", "E5", "G5", "C6", "E6")):
        d.play(s.marimba(n, 0.5, 0.6), FREE + 3 + 3 * j, -15, -0.5 + 0.25 * j, hall=-8)
    whistle(FREE + 20, HOME, 1250, 330, -21)
    d.play(s.kick(0.24, 60, 210, 0.3, 30), HOME, -7, 0.3, room=-12)
    d.play(rubber(98, 147, 0.5, 14, 0.2), HOME, -9, 0.35, room=-10)
    # They look at us.
    for at, n in ((348, "G5"), (354, "C6")):
        d.play(s.marimba(n, 0.6, 0.7), at, -12, 0, hall=-9)
    for at in (420, 426):
        d.play(s.tick(1900 if at == 420 else 2500, 0.03), at, -17, 0, room=-8)
    for j, n in enumerate(("C3", "G3", "C4", "E4", "G4")):
        d.play(s.pluck(n, 2.0, 0.6, 1220 + j), 372 + 2 * j, -13, -0.4 + 0.2 * j, hall=-11)
    return s.master(d.mix(), -15.5, end=0.35)

"""04 One sculpture, two letters. Seen from one side it is an A, from the other a B, and between them neither.

The pieces are found here: in every layer each column of the A is paired with a column of the B, so that a
few hundred floating pieces cover both letters completely. scene.py lights and films them.
"""

import numpy as np
import cv2
import skia as sk

import draw2d as fm
import synth as s

W, H, FPS, FRAMES = 1920, 1080, 60, 600
MARKS = [0, 80, 236, 330, 420]
ROWS, SPAN, FINE = 24, 1.0, 96  # layers, half height, samples per cell


def letter(name):
    """Glyph 2 units tall, centered: signed distance (units) and coverage per cell."""
    run = fm.text("Barlow-Black.ttf", name, 1000, 0, 0)
    b = run.path.computeTightBounds()
    k = 2 * SPAN / b.height()
    cell = 2 * SPAN / ROWS
    columns = int(np.ceil(b.width() * k / cell / 2)) * 2 + 2
    w, h = (columns + 2) * FINE, (ROWS + 2) * FINE
    px = FINE / cell
    m = sk.Matrix()
    m.setTranslate(-b.centerX(), -b.centerY())
    m.postScale(k * px, k * px)
    m.postTranslate(w / 2, h / 2)
    path = sk.Path(run.path)
    path.transform(m)
    ink = fm.Surface(w, h).draw(lambda c: c.drawPath(path, fm.paint("#FFFFFF")))[:, :, 3]
    solid = (ink > 0.5).astype("u1")
    far = (cv2.distanceTransform(1 - solid, cv2.DIST_L2, 5) - cv2.distanceTransform(solid, cv2.DIST_L2, 5)) / px
    far = cv2.resize(far, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    body = ink[FINE:-FINE, FINE:-FINE]
    cover = cv2.resize(body, (columns, ROWS), interpolation=cv2.INTER_AREA)
    return far, cover, columns


def pairs(a, b, rng):
    """For every layer, cells (column of A, column of B) that together show both letters."""
    cells = []
    for y in range(ROWS):
        ua, ub = [i for i in range(a.shape[1]) if a[y, i] > 0.002], [i for i in range(b.shape[1]) if b[y, i] > 0.002]
        fa, fb = [i for i in ua if a[y, i] > 0.998], [i for i in ub if b[y, i] > 0.998]
        if not ua or not ub:
            continue
        fa, fb = fa or [max(ua, key=lambda i: a[y, i])], fb or [max(ub, key=lambda i: b[y, i])]
        left_a, left_b = set(ua), set(ub)
        edge = [(i, None) for i in ua if i not in fa] + [(None, j) for j in ub if j not in fb]
        for i, j in edge:  # cut cells lean on whole ones
            if i is None:  # the whole one looks cut from its own side, so it still needs another partner
                cells.append((y, int(rng.choice(fa)), j))
                left_b.discard(j)
            else:
                cells.append((y, i, int(rng.choice(fb))))
                left_a.discard(i)
        ra, rb = list(rng.permutation(sorted(left_a))), list(rng.permutation(sorted(left_b)))
        for k in range(max(len(ra), len(rb))):
            i = ra[k] if k < len(ra) else rng.choice(fa)
            j = rb[k] if k < len(rb) else rng.choice(fb)
            cells.append((y, int(i), int(j)))
    return cells


def bake(folder):
    (sa, ca, na), (sb, cb, nb) = letter("A"), letter("B")
    np.save(folder / "a.npy", sa.astype("f4"))
    np.save(folder / "b.npy", sb.astype("f4"))
    grid = np.zeros((ROWS, na, nb), "f4")
    rng = np.random.default_rng(4)
    for y, i, j in pairs(ca, cb, rng):
        grid[y, i, j] = 1
    # Check on paper that both letters are complete.
    assert ((ca > 0.01) <= grid.any(2)).all() and ((cb > 0.01) <= grid.any(1)).all()
    np.save(folder / "grid.npy", grid[::-1].reshape(ROWS * na, nb)[::-1])  # row = layer * na + column of A, from below
    np.save(folder / "size.npy", np.array([na, ROWS, nb]))
    # Words on the walls, 4.5 x 0.9 units each.
    for name, words in (("left", "It depends"), ("right", "where you stand.")):
        def go(c, words=words):
            c.drawPath(fm.text("Barlow-SemiBold.ttf", words, 268, 1200, 330, align=0.5, tracking=-0.012).path, fm.paint("#FFFFFF"))
        np.save(folder / f"{name}.npy", fm.Surface(2400, 480).draw(go)[:, :, 3].astype("f4"))


# Sound: the note A for the A, the note B for the B, and both at once where you see both ------------------------------

def sound():
    d = s.Desk(FRAMES, FPS, {"room": s.room(0.7, 6500, 401, 0.008), "hall": s.room(3.2, 5200, 402, 0.03)})

    def see(notes, at, db=-8):
        for j, n in enumerate(notes):
            d.play(s.piano(n, 3.0, 0.62, 403 + j), at, db - 2 * j, -0.2 + 0.2 * j, hall=-12)

    see(("A2", "A3", "A4"), 2)
    see(("A4",), 45, -15)
    # Pieces part and meet again: several hundred small wooden sounds, dense where the camera is fastest.
    rng = np.random.default_rng(404)
    scale = [s.hz(n) for n in ("A4", "B4", "D5", "E5", "F#5", "A5", "B5", "D6", "E6", "F#6", "A6")]
    for k in range(210):
        p = np.clip(rng.normal(0.5, 0.17), 0, 1)
        at = 84 + p * 150
        tone = scale[int(np.clip(rng.normal(5, 2.6), 0, 10))]
        d.play(s.tick(tone * 1.0, rng.uniform(0.03, 0.09), 410 + k % 50), at, -22 - 7 * abs(p - 0.5) * 2 + rng.uniform(-4, 2), np.clip(1.6 * (p - 0.5) + rng.normal(0, 0.35), -1, 1), room=-12, hall=-16)
    d.play(s.paint(2.9, lambda p: 260 + 1500 * np.sin(np.pi * p), 1.1, lambda p: np.sin(np.pi * p) ** 2, 405), 76, -15, (0.6, -0.6), hall=-12)
    see(("B2", "B3", "B4"), 240)
    see(("B4",), 285, -15)
    d.play(s.paint(1.7, lambda p: 1200 - 800 * p, 1.1, lambda p: np.sin(np.pi * p) ** 2, 406), 326, -18, (-0.4, 0.2), hall=-12)
    # Two lamps: a heavy switch, a hum that stays.
    for at, pan, chord in ((393, -0.55, ("A2", "E3", "A3")), (423, 0.55, ("B3", "E4", "B4"))):
        d.play(s.add(s.clap(0.12, 407), 0.8 * s.tick(420, 0.07, 408), 1.2 * s.kick(0.16, 60, 220, 0.6, 40)), at, -8, pan, room=-10, hall=-14)
        t = s.time((FRAMES - at) / FPS)
        hum = sum(np.sin(s.TAU * 60 * m * t) / m for m in (1, 2, 3, 5)) * np.minimum(1, t / 0.2)
        d.play(hum, at, -38, pan)
        for j, n in enumerate(chord):
            d.play(s.strings(n, 3.0, 0.25, 1.0, 0.45, 0.25, 6, 420 + j), at, -17, pan * 0.7, hall=-8)
            d.play(s.piano(n, 3.0, 0.5, 430 + j), at, -12 - j, pan * 0.6, hall=-12)
    for at, n, pan in ((446, "E5", -0.5), (461, "A5", -0.3), (480, "B5", 0.2), (495, "E6", 0.35), (510, "F#6", 0.5)):
        d.play(s.bell(n, 2.0, 0.6), at, -20, pan, hall=-8)
    return s.master(d.mix(), -16.0, end=0.6)

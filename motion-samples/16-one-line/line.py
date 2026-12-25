"""One uninterrupted line: three pictures and three words, written with a hand-made alphabet.

Letters are points on a cursive skeleton. x-height is 1, y points up, and every letter continues
where the previous one stopped, so the whole piece is a single curve.
"""

import math

import numpy as np

LETTERS = {
    "L": ([(0.10, 0.62), (0.52, 0.84), (0.98, 1.45), (1.12, 2.00), (0.92, 2.26), (0.68, 1.95), (0.60, 1.25), (0.52, 0.55), (0.32, 0.08), (0.06, 0.00),
           (0.00, 0.22), (0.24, 0.30), (0.58, 0.10), (0.96, -0.04), (1.26, 0.14)], 1.32),
    "a": ([(0.06, 0.50), (0.20, 0.84), (0.44, 0.96), (0.68, 0.90), (0.42, 1.03), (0.13, 0.82), (0.03, 0.40), (0.24, 0.04), (0.46, 0.10), (0.66, 0.46), (0.80, 0.96), (0.76, 0.48), (0.84, 0.08), (1.02, 0.02), (1.20, 0.20)], 1.24),
    "n": ([(0.14, 0.74), (0.28, 0.98), (0.32, 0.60), (0.30, 0.04), (0.40, 0.52), (0.62, 0.92), (0.82, 0.90), (0.86, 0.50), (0.90, 0.10), (1.06, 0.00), (1.24, 0.20)], 1.28),
    "g": ([(0.06, 0.50), (0.20, 0.84), (0.44, 0.96), (0.68, 0.90), (0.42, 1.03), (0.13, 0.82), (0.03, 0.40), (0.24, 0.04), (0.46, 0.10), (0.66, 0.46), (0.80, 0.96), (0.78, 0.30), (0.72, -0.50), (0.50, -0.98),
           (0.24, -0.90), (0.26, -0.54), (0.62, -0.18), (1.16, 0.20)], 1.22),
    "u": ([(0.12, 0.62), (0.24, 0.98), (0.20, 0.44), (0.32, 0.04), (0.54, 0.10), (0.74, 0.50), (0.82, 0.98), (0.78, 0.46), (0.88, 0.06), (1.06, 0.02), (1.22, 0.20)], 1.26),
    "e": ([(0.32, 0.38), (0.56, 0.66), (0.54, 0.94), (0.34, 1.00), (0.15, 0.72), (0.15, 0.30), (0.38, 0.00), (0.68, 0.06), (0.90, 0.24)], 0.94),
    "r": ([(0.14, 0.66), (0.24, 1.08), (0.36, 0.92), (0.58, 0.94), (0.66, 0.78), (0.60, 0.36), (0.70, 0.05), (0.88, 0.04), (1.04, 0.22)], 1.06),
    "i": ([(0.14, 0.66), (0.24, 0.98), (0.20, 0.44), (0.30, 0.05), (0.48, 0.04), (0.64, 0.22)], 0.68),
    "c": ([(0.08, 0.50), (0.22, 0.86), (0.46, 0.98), (0.68, 0.76), (0.42, 1.05), (0.13, 0.84), (0.04, 0.42), (0.22, 0.05), (0.52, 0.00), (0.80, 0.16)], 0.86),
    "o": ([(0.10, 0.56), (0.26, 0.90), (0.50, 0.98), (0.24, 0.99), (0.04, 0.56), (0.20, 0.05), (0.52, 0.04), (0.74, 0.46), (0.66, 0.86), (0.48, 0.98), (0.46, 0.80), (0.74, 0.74), (0.98, 0.80)], 0.98),
    "P": ([(0.06, 0.06), (0.24, 0.52), (0.40, 1.30), (0.54, 2.02), (0.94, 2.22), (1.32, 1.92), (1.22, 1.40), (0.78, 1.12), (0.42, 1.16), (0.32, 0.70), (0.30, 0.16), (0.48, -0.02), (0.74, 0.12)], 0.80),
    "R": ([(0.06, 0.06), (0.24, 0.52), (0.40, 1.30), (0.54, 2.02), (0.94, 2.22), (1.30, 1.92), (1.18, 1.40), (0.76, 1.14), (0.50, 1.20), (0.66, 0.94), (0.98, 0.36), (1.24, 0.02), (1.48, 0.12)], 1.52),
}


def word(text, x, base, size, slant=0.22):
    """Points of a word, and where the dot of an i belongs."""
    points, dots, pen = [], [], 0.0
    for ch in text:
        shape, advance = LETTERS[ch]
        points += [(pen + px, py) for px, py in shape]
        if ch == "i":
            dots.append((pen + 0.24, 1.46))
        pen += advance
    place = lambda q: (x + (q[0] + slant * q[1]) * size, base - q[1] * size)  # noqa: E731
    return [place(q) for q in points], [place(q) for q in dots]


def knot(x, y, r, start=200, turns=1.5, squash=1.0):
    """A small spiral that reads as a dot."""
    n = max(4, int(turns * 8))
    out = []
    for k in range(n + 1):
        p = k / n
        a = math.radians(start + turns * 360 * p)
        q = r * (1 - 0.55 * p)
        out.append((x + q * math.cos(a), y + q * math.sin(a) * squash))
    return out


def arc(x, y, rx, ry, a0, a1, n=None):
    n = n or max(3, int(abs(a1 - a0) / 22))
    return [(x + rx * math.cos(math.radians(a0 + (a1 - a0) * k / n)), y + ry * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def bubble(x, y):
    """Speech bubble; the line leaves it as handwriting."""
    pts = [(x - 330, y + 372), (x - 250, y + 300)]
    pts += arc(x, y, 360, 262, 128, 128 + 344, 18)
    pts += [(x - 190, y + 268), (x - 250, y + 196), (x - 262, y + 40)]
    for k in range(4):  # chatter
        cx = x - 176 + k * 106
        pts += [(cx - 26, y + 46), (cx + 20, y - 20), (cx + 8, y - 74), (cx - 24, y - 26), (cx + 6, y + 50)]
    pts += [(x + 236, y + 30)]
    return pts


def tag(x, y):
    """Price tag on a string, with a dollar sign."""
    pts = [(x - 520, y - 250), (x - 420, y - 330), (x - 345, y - 262), (x - 392, y - 190), (x - 330, y - 120)]
    pts += arc(x - 262, y - 60, 40, 40, 210, 560, 9)
    pts += [(x - 316, y - 108)]
    # Corners stay corners: points are doubled close together.
    for ax, ay in ((x - 372, y - 60), (x - 362, y - 84), (x - 250, y - 196), (x - 226, y - 206), (x + 214, y - 206), (x + 246, y - 176), (x + 246, y + 176), (x + 214, y + 206), (x - 226, y + 206), (x - 250, y + 196), (x - 362, y + 84), (x - 372, y + 60), (x - 372, y - 20)):
        pts.append((ax, ay))
    pts += [(x - 330, y - 100), (x - 240, y + 30), (x - 120, y + 96), (x + 10, y + 92), (x + 78, y + 44), (x + 44, y - 8), (x - 40, y - 34), (x - 66, y - 88), (x - 10, y - 126),
            (x + 60, y - 112), (x + 52, y - 160), (x + 10, y - 150), (x + 4, y), (x + 4, y + 140)]
    return pts


def globe(x, y, r=300):
    pts = [(x - r - 150, y + 120), (x - r - 60, y + 60)]
    pts += arc(x, y, r, r, 176, 176 + 364, 20)  # outline, back to the left
    pts += [(x - r * 0.5, y + r * 0.13), (x, y + r * 0.18), (x + r * 0.5, y + r * 0.13), (x + r * 0.97, y - r * 0.02)]  # equator
    pts += arc(x, y, r, r, -14, -80, 4)  # over the rim to the pole
    pts += arc(x, y, r * 0.46, r, -100, -260, 8)  # near meridian
    pts += arc(x, y, r * 0.46, r, 80, -76, 8)  # and back up
    pts += [(x - r * 0.10, y - r * 1.01)]
    pts += arc(x, y, r, r, -112, -160, 3)
    pts += [(x - r * 0.72, y - r * 0.50), (x, y - r * 0.40), (x + r * 0.62, y - r * 0.47), (x + r * 0.90, y - r * 0.44)]
    pts += arc(x, y, r, r, -18, 40, 3)
    return pts


def spline(points, step=2.0):
    """Centripetal Catmull-Rom through the points, resampled at an even pace."""
    p = np.array(points, "f8")
    keep = np.r_[True, np.hypot(*np.diff(p, axis=0).T) > 1e-6]
    p = p[keep]
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for k in range(1, len(p) - 2):
        a, b, c, d = p[k - 1:k + 3]
        t0 = 0.0
        t1 = t0 + math.sqrt(math.dist(a, b))
        t2 = t1 + math.sqrt(math.dist(b, c))
        t3 = t2 + math.sqrt(math.dist(c, d))
        t = np.linspace(t1, t2, max(4, int(math.dist(b, c) / 3)), endpoint=False)[:, None]
        a1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b
        a2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c
        a3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    q = np.vstack([*out, p[-2][None]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    even = np.arange(0, s[-1], step)
    return np.stack([np.interp(even, s, q[:, k]) for k in range(2)], 1)


WIDTH, HEIGHT = 4400.0, 2475.0


def compose():
    """All control points in canvas pixels, plus marks where each row starts."""
    pts, marks = [(-500, 930), (-120, 900), (150, 905)], {}
    marks["bubble"] = len(pts)
    pts += bubble(860, 470)
    marks["Language"] = len(pts)
    w, _ = word("Language", 1390, 660, 230)
    pts += w
    end = w[-1]
    # Period, then a long way back that dips between the letters.
    pts += [(end[0] + 40, end[1] + 6)] + knot(end[0] + 96, end[1] + 30, 22, 180, 1.4)
    pts += [(end[0] + 230, end[1] + 60), (end[0] + 280, end[1] + 200), (end[0] + 90, end[1] + 296), (3000, 962), (2400, 958), (1980, 850), (1560, 930), (1040, 930), (640, 950)]
    marks["tag"] = len(pts)
    pts += tag(1150, 1290)
    marks["Price"] = len(pts)
    pts += [(1230, 1530), (1420, 1556)]
    w, d = word("Price", 1600, 1480, 262)
    pts += w
    end = w[-1]
    x, y = d[0]
    pts += [(end[0] + 40, end[1] - 60), (end[0] + 70, end[1] - 300), (end[0] - 160, end[1] - 384), (x + 120, y - 30)] + knot(x, y, 24, 330, 1.4)
    pts += [(x + 40, y - 74), (x + 330, y - 82), (end[0] + 190, y + 10), (end[0] + 230, end[1] - 160)] + knot(end[0] + 200, end[1] + 4, 24, 270, 1.4)
    pts += [(end[0] + 420, end[1] + 10), (end[0] + 540, end[1] + 120), (end[0] + 300, end[1] + 200), (2500, 1640), (2140, 1636), (1880, 1582), (1500, 1700), (900, 1700), (420, 1760), (270, 2010)]
    marks["globe"] = len(pts)
    pts += globe(900, 2080, 282)
    marks["Region"] = len(pts)
    pts += [(1230, 2270), (1400, 2290)]
    w, d = word("Region", 1500, 2200, 236)
    pts += w
    end = w[-1]
    x, y = d[0]
    pts += [(end[0] + 60, end[1] - 60), (end[0] + 60, end[1] - 290), (end[0] - 200, end[1] - 366), (x + 130, y - 34)] + knot(x, y, 24, 330, 1.4)
    pts += [(x + 40, y - 76), (x + 400, y - 92), (end[0] + 200, y + 10), (end[0] + 230, end[1] - 140)] + knot(end[0] + 200, end[1] + 4, 24, 270, 1.4)
    pts += [(end[0] + 420, end[1] + 30), (end[0] + 800, end[1] - 60), (end[0] + 1500, end[1] - 20)]
    return pts, marks


if __name__ == "__main__":
    import sys

    import cv2

    pts, marks = compose()
    line = spline(pts)
    x = np.full((int(HEIGHT) // 2, int(WIDTH) // 2, 3), 245, "u1")
    n = len(line)
    for k in range(0, n - 4, 4):
        c = tuple(int(v) for v in cv2.applyColorMap(np.uint8([[int(255 * k / n)]]), cv2.COLORMAP_TURBO)[0, 0])
        cv2.line(x, *[tuple(int(v / 2 * 8) for v in line[j]) for j in (k, k + 4)], c, 5, cv2.LINE_AA, 3)
    print(n * 2, "px", marks)
    cv2.imwrite(sys.argv[1], x)

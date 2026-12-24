"""How the toys move: springs between them, solved ahead of time. Used by the picture and by the sound."""

import functools
import math

import numpy as np

FPS, FRAMES = 60, 480
HEIGHT, BALL = 1.62, 0.36
NAMES = "BOING!"
COLUMN = {"G": 0, "I": 0, "B": 0, "!": 1, "N": 1, "O": 1}
ORDER = (("G", "I", "B"), ("!", "N", "O"))  # from the floor up
X = (-0.86, 0.86)
STEM = HEIGHT - 2 * BALL + 0.02
LAND = {"G": 14, "!": 29, "I": 44, "N": 59, "B": 74, "O": 89}
HIT, FREE, HOME = 168, 183, 236   # the ball lands on top, everything lets go, the ball is on the floor
GRAVITY, STIFF, SUB = 24.0, 820.0, 40
DROP = 26  # frames from out of sight to landing


@functools.lru_cache(None)
def solve():
    """bottom, height, turn, lean per letter and frame; ball x, y, z, stretch per frame; list of contacts."""
    n = FRAMES + 2
    out = {k: np.zeros((n, 4)) for k in NAMES}
    ball = np.zeros((n, 4))
    size = {k: STEM if k == "!" else HEIGHT for k in NAMES}
    y, v = {}, {}
    for k in NAMES:  # start so that the landing falls on its beat
        level = ORDER[COLUMN[k]].index(k)
        rest = sum(size[m] for m in ORDER[COLUMN[k]][:level]) + size[k] / 2
        t = DROP / FPS
        y[k] = 7.6 + size[k]
        v[k] = -(y[k] - rest - GRAVITY * t * t / 2) / t
    lean, spin = dict.fromkeys(NAMES, 0.0), dict.fromkeys(NAMES, 0.0)
    own, pull = dict.fromkeys(NAMES, 0.0), dict.fromkeys(NAMES, 0.0)  # own stretch
    touched, contacts = {}, []
    t_hit = HIT / FPS
    by, bv = 0.0, 0.0
    dt = 1 / FPS / SUB
    rng = np.random.default_rng(12)
    way = {k: rng.choice((-1, 1)) * rng.uniform(0.7, 1.0) for k in NAMES}
    in_air = {k: (FREE, FREE + 90) for k in NAMES}
    for f in range(n):
        for _ in range(SUB):
            t = f / FPS + _ * dt
            force = {k: -GRAVITY for k in NAMES}
            press = {k: [0.0, 0.0] for k in NAMES}
            here = {k for k in NAMES if t * FPS >= LAND[k] - DROP}
            down = f >= HOME - 1
            for side, column in enumerate(ORDER):
                below, top, speed = None, (2 * BALL if side and down else 0.0), 0.0
                for k in column:
                    if k not in here:
                        continue
                    if below:
                        gap = (y[k] - y[below]) - (size[k] + size[below]) / 2
                        speed = v[k] - v[below]
                    else:
                        gap, speed = y[k] - size[k] / 2 - top, v[k]
                    if gap < 0:
                        push = max(0.0, -STIFF * gap - (34.0 if f < HIT or f > FREE + 20 else 9.0) * speed)
                        force[k] += push
                        press[k][0] = -gap
                        if below:
                            force[below] -= push
                            press[below][1] = -gap
                        if k not in touched or t - touched[k] > 0.35:
                            strength = min(1.0, abs(speed) / 12)
                            if strength > 0.12:
                                contacts.append((t * FPS, k, strength))
                                spin[k] += way[k] * strength * 5.0
                                way[k] *= -1
                        touched[k] = t
                    below = k
            # The ball on B and O.
            if HIT <= f < FREE:
                tops = (y["B"] + size["B"] / 2, y["O"] + size["O"] / 2)
                if f == HIT and _ == 0:
                    by, bv = max(tops) + BALL, -21.0
                    top_at_hit = by
                    contacts.append((HIT, "ball", 1.0))
                total = -GRAVITY * 3.0
                for k, top in zip(("B", "O"), tops):
                    gap = by - BALL - top
                    if gap < 0:
                        push = max(0.0, -700 * gap - 6 * (bv - v[k]))
                        total += push
                        force[k] -= push
                        press[k][1] = -gap
                bv += total / 3.0 * dt
                by += bv * dt
            if f == FREE and _ == 0:
                contacts.append((FREE, "free", 1.0))
                for side, column in enumerate(ORDER):
                    for level, k in enumerate(column):
                        v[k] = 11.6 + 1.5 * level + 0.35 * side
                        pull[k] += 9.0
            for k in here:
                v[k] += force[k] * dt
                y[k] += v[k] * dt
                spin[k] += (-(17.0 ** 2) * lean[k] - 4.2 * spin[k]) * dt
                lean[k] += spin[k] * dt
                pull[k] += (-(26.0 ** 2) * own[k] - 6.0 * pull[k]) * dt
                own[k] += pull[k] * dt
        for k in NAMES:
            low = y[k] - size[k] / 2 + press[k][0] / 2
            high = y[k] + size[k] / 2 - press[k][1] / 2
            q = min(1.0, max(0.0, (f - FREE) / 66))
            turn = way[k] * 0.42 * math.sin(math.pi * q) ** 1.5 * (1 if f >= FREE else 0)
            fall = min(1.0, max(0.0, (LAND[k] - f) / 40))
            turn += 0.55 * fall * (1 if COLUMN[k] else -1)
            out[k][f] = low, (high - low) * (1 + 0.55 * own[k]), turn, 0.16 * lean[k]
        # The ball's own flight.
        if f < HIT:
            ball[f] = 0, 30, 0.0, 0.16
        elif f < FREE:
            ball[f] = 0, by, 0.0, -0.30 * math.sin(math.pi * min(1.0, (f - HIT + 1) / (FREE - HIT + 1))) ** 0.6
        elif f < HOME:
            q = (f - FREE) / (HOME - FREE)
            rise = by + (7.6 - by) * math.sin(min(1.0, q / 0.42) * math.pi / 2) if q < 0.42 else 7.6 + (BALL - 7.6) * ((q - 0.42) / 0.58) ** 2
            ball[f] = X[1] * q ** 0.8, rise, 1.25 * math.sin(math.pi * min(1.0, q * 1.02)) ** 0.8, 0.12 * math.cos(math.pi * q) ** 2
        else:
            s = f - HOME
            load = max(0.0, 2 * BALL + STEM / 2 - y["!"])
            ball[f] = X[1], BALL, 0.0, -0.26 * math.exp(-s / 9) * math.cos(s * 0.42) - 0.9 * min(0.3, load)
    for f in range(HIT - 34, HIT):
        back = (HIT - f) / FPS
        ball[f, 1] = top_at_hit + 21.0 * back - GRAVITY * back * back / 2
    contacts.append((HOME, "home", 1.0))
    return out, ball, sorted(contacts)

"""One six-beat melody played by five genres. Everything is synthesised; no samples.

The melody climbs and stops on the dominant, so it asks something. In the finale each strip of the
question mark plays one of its notes on that genre's instrument, and the blue dot is the reply.
"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "common"), str(HERE)]

import numpy as np  # noqa: E402
from scipy.io import wavfile  # noqa: E402

import paths  # noqa: E402
import synth as s  # noqa: E402
import timeline as tl  # noqa: E402

B = tl.BEAT
SECOND = tl.FPS
MAJOR = {1: "A", 2: "B", 3: "C#", 4: "D", 5: "E", 6: "F#", 7: "G#"}
MINOR = {1: "A", 2: "B", 3: "C", 4: "D", 5: "E", 6: "F", 7: "G"}
THEME = [(0, 1, 1), (1, 3, 0.5), (1.5, 2, 0.5), (2, 5, 1), (3, 6, 1), (4, 4, 1), (5, 5, 1)]  # beat, degree, length


def note(degree, octave, scale=MAJOR):
    """Octaves count from A, so the scale never folds back at C."""
    name = scale[degree]
    return f"{name}{octave + (degree > 2)}"


def thriller():
    d = s.Desk(tl.SHOT, tl.FPS, {"hall": s.room(3.4, 2600, 31), "alley": s.room(0.9, 3800, 32)})
    # Drone: beating low strings that hold their breath while the light is out.
    t = s.time(3.2)
    hold = np.interp(t * 60, [0, 40, 66, 70, 83, 84, 130, 162], [0.15, 0.75, 1, 0.12, 0.06, 0.9, 0.8, 1.2])
    drone = sum(np.sin(s.TAU * f * t + p) for f, p in ((55, 0), (55.45, 1), (82.4, 2), (110.6, 3))) * 0.25
    drone = drone + 0.5 * s.strings("A1", 3.2, 0.4, 0.2, bright=0.25, vibrato=0.1)
    d.play(s.band(drone * hold, high=420), 0, -9, hall=-12)
    air = s.paint(3.0, lambda p: 380 + 160 * np.sin(p * 9), 1.1, lambda p: 0.35 + 0.3 * np.sin(p * 5) ** 2, 40)
    d.play(air, 0, -27, pan=(-0.5, 0.5), hall=-10)
    # The torch: click, hum, death rattle.
    d.play(s.tick(1700, 0.05) + 0 * s.time(0.05), 6.6, -3, 0.1, alley=-4)
    d.play(s.tick(900, 0.05, 12), 8.4, -9, 0.1, alley=-6)
    lamp = {66: 0.4, 67: 0.05, 68: 0.8, 69: 0.6, 72: 0.35, 73: 0.1}
    for f, level in lamp.items():
        zap = s.band(s.noise(0.028, 50 + f), 1800, 7000) * np.sign(np.sin(s.TAU * 120 * s.time(0.028)))
        d.play(s.fade(zap, 0.0005, 0.004), f, -13 + 8 * level, 0.15, alley=-5)
    # Heartbeat.
    for f, level in ((B, -5), (B + 9, -9), (B * 2, -3), (B * 2 + 9, -7), (B * 4, -4), (B * 4 + 9, -8), (B * 5, -2), (B * 5 + 9, -6)):
        d.play(s.kick(0.4, 38, 74, 0.0, 22), f, level, 0, hall=-22)
    # Melody: a cold, damped piano. It stops when the light dies, and comes back lower.
    for beat, degree, _ in THEME[:4]:
        f = beat * B + 7 * (beat == 0)
        d.play(s.piano(note(degree, 3, MINOR), 2.0, 0.35), f, -8, -0.25, hall=-3)
        d.play(s.bell(note(degree, 5, MINOR), 1.6, 0.3), f, -25, 0.3, hall=0)
    for beat, degree, _ in THEME[4:]:
        d.play(s.piano(note(degree, 2, MINOR), 2.0, 0.45), beat * B + 12, -5, -0.2, hall=-3)
    # The wall now says something else.
    d.play(s.boom(1.9, 34, 130, 0.9), 84, 5, 0, hall=-9)
    for k, n in enumerate(("A2", "Bb2", "E3", "F4", "B4")):
        hit = s.strings(n, 1.5, 0.006, 1.0, bright=0.95, vibrato=0.1, seed=60 + k)
        d.play(hit * np.exp(-s.time(1.5) * 2.6), 84, -11 - (k > 2) * 5, (k - 2) * 0.35, hall=-5)
    # Slow footsteps of whoever casts the shadow.
    for k, f in enumerate((103, 118, 132)):
        step = s.band(s.noise(0.16, 70 + k), 90, 900) * np.exp(-s.time(0.16) * 42)
        heel = s.tick(1100, 0.04, 80 + k)
        step[: len(heel)] += heel * 0.4
        d.play(step, f, 0 + k * 1.5, 0.65 - k * 0.12, alley=-2, hall=-8)
    # The torch swings round and finds the lens.
    d.play(s.paint(0.42, lambda p: 260 + 1500 * p ** 2, 0.9, lambda p: np.sin(np.pi * p) ** 2, 41), 134, -10, (0.7, -0.6), alley=-8)
    rise = s.time(0.55)
    whine = np.sin(s.TAU * np.cumsum(420 * 2 ** (rise / 0.55 * 2.0)) / s.SR) * (rise / 0.55) ** 3
    d.play(s.fade(whine, 0.01, 0.004), 162 - 33, -13, 0, hall=-6)
    d.play(s.paint(0.55, lambda p: 900 * 2 ** (p * 3), 1.0, lambda p: p ** 3.2, 42), 162 - 33, -7, 0)
    # Near silence while the light is out, so the wall can shout.
    d.curve = [(0, 0), (65, 0), (74, -15), (83.4, -24), (84, 5), (92, 3), (112, 0), (162, 0)]
    return d


def toy():
    d = s.Desk(tl.SHOT, tl.FPS, {"room": s.room(0.55, 7000, 33, 0.006)})
    chords = [("A2", "C#4", "E4"), ("E2", "C#4", "E4"), ("A2", "C#4", "E4"), ("D2", "D4", "F#4"), ("D2", "D4", "F#4"), ("E2", "D4", "G#4")]
    for beat, (low, a, b) in enumerate(chords):
        d.play(s.fade(s.marimba(low, 0.4, 0.4) + 0.5 * s.saw_bass(low, 0.4, 240, 14) * np.exp(-s.time(0.4) * 9)), beat * B, -3, -0.1, room=-18)
        for n in (a, b):
            d.play(s.marimba(n, 0.3, 0.7), (beat + 0.5) * B, -13, 0.35, room=-12)
        d.play(s.clap(), (beat + 0.5) * B, -17, 0.1, room=-10)
        for k in range(4):
            shake = s.band(s.noise(0.05, 90 + k), 5200) * np.sin(np.pi * s.time(0.05) / 0.05) ** 1.5
            d.play(shake, (beat + k / 4) * B, -25 + 4 * (k == 2), -0.4)
    for beat, degree, length in THEME:
        for octave, gain in ((4, -5), (5, -10)):
            d.play(s.marimba(note(degree, octave)), beat * B, gain, 0.12, room=-10)
        if length == 1:  # a skipping grace note fills the longer steps
            d.play(s.marimba(note(5 if degree != 5 else 3, 5), 0.4), (beat + 0.75) * B, -14, 0.3, room=-10)
    # The ball. Each landing is higher than the last.
    for k, f in enumerate((B, B * 2, B * 3, B * 4)):
        base = 175 * 2 ** (k * 3 / 12)
        d.play(s.boing(base, base * 2.1), f, -4, (-0.5, 0.35, -0.5, 0.4)[k], room=-14)
        d.play(s.kick(0.16, 90, 260, 0.2, 60), f, -8, 0)
    # Every letter pops on its own frame.
    pentatonic = ("A5", "B5", "C#6", "E6", "F#6", "A6", "B6", "C#7", "E7")
    for start, count, side in ((4, 4, -0.6), (B + 5, 9, 0.2), (B * 2 + 5, 9, -0.5), (B * 3 + 5, 8, 0.4)):
        for k in range(count):
            d.play(s.boing(s.hz(pentatonic[k]) * 0.5, s.hz(pentatonic[k]), 0.09), start + k * 1.6 + 2, -21, side + k * 0.05, room=-12)
    # The wave through the letters.
    for k in range(14):
        n = MAJOR[(1, 2, 3, 5, 6)[k % 5]]
        d.play(s.marimba(f"{n}{5 + k // 5 + (n in ('C#', 'E', 'F#'))}", 0.35), 117 + k * 1.05, -17, -0.7 + k * 0.1, room=-9)
    # The ball flies at the lens on a slide whistle.
    t = s.time(0.62)
    slide = np.sin(s.TAU * np.cumsum(520 * 2 ** ((t / 0.62) ** 1.3 * 1.6) * (1 + 0.012 * np.sin(s.TAU * 9 * t))) / s.SR)
    d.play(s.fade(slide * (0.3 + 0.7 * t / 0.62), 0.03, 0.004), 162 - 37.2, -17, (0.4, 0.25), room=-10)
    d.play(s.paint(0.4, lambda p: 500 * 2 ** (p * 2.6), 1.0, lambda p: p ** 2.5, 43), 138, -13, 0.25)
    return d


def swiss():
    d = s.Desk(tl.SHOT, tl.FPS, {"plate": s.room(0.45, 8000, 34, 0.004)})
    for beat in range(5):
        d.play(s.kick(0.3, 48, 210, 0.5), beat * B, 0)
    for k in range(23):
        if k % 4 != 0:
            d.play(s.hat(0.04, 100 + k), k * B / 4, -17 + 5 * (k % 4 == 2), 0.25 * (-1) ** k)
    for beat in (1, 3):
        d.play(s.clap(0.2), beat * B, -9, 0, plate=-9)
    # Bass: the melody, flattened into sixteenths.
    for beat, degree, length in THEME:
        for k in range(int(length * 4)):
            if (int(beat * 4) + k) % 4 == 0 or beat >= 5:
                continue
            d.play(s.saw_bass(note(degree, 1), 0.10, 420 + 500 * (k == 2)), (beat + k / 4) * B, -7)
        if beat < 5:
            d.play(s.stab((note(degree, 4), note(degree, 5)), 0.3, 2.4), beat * B, -9, 0.3 * (-1) ** int(beat * 2), plate=-10)
    # Type is set letter by letter.
    for start, step, count in ((2, 1.3, 4), (12, 1.3, 8), (57, 1.5, 9)):
        for k in range(count):
            d.play(s.tick(1900 + 260 * k, 0.025, 110 + k), start + k * step + 2, -16, -0.8 + 1.5 * k / count, plate=-14)
    zip_ = s.paint(0.16, lambda p: 5200 * 2 ** (-p * 2.4), 0.7, lambda p: (1 - p) ** 1.5 * np.minimum(1, p * 30), 44)
    d.play(zip_, B, -12, (-0.1, 0.8), plate=-12)                          # the disc drops to its corner
    flood = s.paint(0.30, lambda p: 500 * 2 ** (p * 3.6), 1.3, lambda p: np.minimum(1, p * 40) * (1 - p) ** 2, 45)
    d.play(flood, B * 2, -5, (0.8, -0.4), plate=-10)                      # and floods the sheet
    for k in range(5):                                                      # five slices, two moves
        side = 0.7 if k % 2 else -0.7
        d.play(s.stab(("E6",), 0.06, 1.2), B * 3 - 1 + k * 0.8, -21, side, plate=-12)
        d.play(s.paint(0.10, lambda p: 2600 + 900 * p, 0.5, lambda p: np.sin(np.pi * p) ** 2, 120 + k), B * 3 - 3 + k * 0.8, -15, (side, 0))
        d.play(s.tick(1500 + 180 * k, 0.03, 130 + k), B * 3.5 - 1, -15, side)
    d.play(s.stab(("A2", "A3", "E4"), 0.4, 4), B * 4, -5, 0, plate=-8)    # the sheet snaps to fourteen degrees
    suck = s.paint(0.42, lambda p: 400 * 2 ** (p * 3.4), 0.9, lambda p: p ** 3, 46)
    d.play(suck, 133, -7, (0, 0), plate=-14)
    d.play(s.tick(2600, 0.03), 157.5, -8, 0, plate=-8)
    return d


def romance():
    d = s.Desk(tl.SHOT, tl.FPS, {"hall": s.room(2.8, 5200, 35, 0.02)})
    sea = s.paint(3.2, lambda p: 520 + 240 * np.sin(p * 7 + 1), 1.4, lambda p: 0.45 + 0.35 * np.sin(p * 7), 47)
    d.play(sea, 0, -25, (-0.4, 0.4), hall=-12)
    d.play(s.paint(3.2, lambda p: 3200 + 900 * np.sin(p * 7), 0.9, lambda p: 0.2 + 0.4 * np.clip(np.sin(p * 7), 0, 1), 48), 0, -31, (0.5, -0.5))
    # Three-four time: six beats are two bars.
    for beat, notes in enumerate((("A2", "E3"), ("C#4", "E4", "A4"), ("C#4", "E4", "A4"), ("D2", "A2"), ("D4", "F#4", "A4"), ("D4", "E4", "G#4"))):
        for k, n in enumerate(notes):
            d.play(s.piano(n, 2.2, 0.38, 140 + k), beat * B + k * 0.5, -9 - 3 * (len(notes) == 3), -0.3 + 0.15 * k, hall=-7)
    for notes, start, length in ((("A3", "E4", "C#5"), 0, 1.45), (("D3", "F#4", "A4"), 3 * B - 4, 1.0), (("E3", "G#4", "B4"), 5 * B - 4, 0.65)):
        for k, n in enumerate(notes):
            d.play(s.strings(n, length + 0.2, 0.3, 0.35, 0.42, 0.3, seed=150 + k), start, -17, (-0.6, 0.0, 0.6)[k], hall=-4)
    for beat, degree, length in THEME:
        n = note(degree, 5)
        d.play(s.strings(n, length * 0.45 + 0.24, 0.075, 0.18, 0.62, 0.75, 3, 160 + int(beat * 2)), beat * B - 2, -11, 0.18, hall=-3)
        d.play(s.piano(note(degree, 4), 2.0, 0.5), beat * B, -9, -0.05, hall=-6)
    d.play(s.bell("E6", 2.4, 0.5), 2, -20, 0.4, hall=-2)
    d.play(s.bell("A6", 2.4, 0.5), 60, -24, -0.4, hall=-2)
    d.play(s.paint(0.6, lambda p: 700 * 2 ** (p * 3), 1.4, lambda p: p ** 3, 49), 126, -11, 0, hall=-14)
    return d


def arena():
    d = s.Desk(tl.SHOT, tl.FPS, {"stadium": s.room(1.9, 4200, 36, 0.03), "room": s.room(0.5, 7000, 37)})
    roar = s.noise(3.2, 51)
    crowd = s.band(roar, 420, 1500) + 0.5 * s.band(s.noise(3.2, 52), 1500, 3800)
    f = s.time(3.2) * 60
    level = np.interp(f, [0, 20, 27, 40, 54, 70, 104, 150, 162], [0.35, 0.45, 1.1, 0.8, 1.35, 0.85, 0.8, 1.3, 1.5])
    level = level * (1 + 0.12 * np.sin(f * 0.41) * np.sin(f * 0.13))
    for side, seed in ((-0.8, 0), (0.8, 1900)):
        d.play(np.roll(crowd, seed) * level, 0, -20, side)
    # Two letters-of-steel landings.
    for hit, gain in ((B, 0), (B * 2, 1)):
        d.play(s.boom(1.4, 38, 160, 0.9, 170 + hit), hit, gain + 3, 0, stadium=-10)
        clang = sum(np.sin(s.TAU * q * s.time(0.7) + k) * np.exp(-s.time(0.7) * (7 + k * 2)) for k, q in enumerate((523, 1187, 1723, 2741, 3911)))
        d.play(s.fade(clang * 0.2, 0.0005, 0.1), hit, -5, 0.2, stadium=-6)
        d.play(s.clap(0.35, 175), hit, -1, 0, stadium=-6)
    for start, pan in ((13, (-0.9, 0.9)), (40, (0.9, -0.9))):
        d.play(s.paint(0.30, lambda p: 900 * 2 ** (2 * np.sin(np.pi * p)), 1.0, lambda p: np.sin(np.pi * p) ** 2.4, 53 + start), start, -15, pan, stadium=-14)
    # Drums drive from the second landing on.
    for beat in np.arange(0, 6, 0.5):
        strong = beat == int(beat)
        d.play(s.kick(0.32, 52, 190, 0.4), beat * B, -4 if strong else -11, 0)
    for k in range(24):
        roll = s.band(s.noise(0.11, 180 + k), 260, 6500) * np.exp(-s.time(0.11) * 44)
        accent = (0, -9, -5, -9)[k % 4] if k >= 8 else -10
        d.play(roll, k * B / 4, -13 + accent * 0.5 + (4 if k in (4, 12, 20) else 0), 0.1, stadium=-13)
    # Brass takes the melody in fifths and octaves.
    for beat, degree, length in THEME:
        hold = length * 0.45 * (0.82 if length == 1 else 0.75)
        for octave, gain, pan in ((4, -6, 0.2), (3, -8, -0.25)):
            d.play(s.brass(note(degree, octave), hold + 0.05, 1.0, 3, 190 + octave), beat * B, gain, pan, stadium=-9)
        third = {1: 3, 3: 5, 2: 5, 5: 7, 6: 1, 4: 6}[degree]
        up = 5 if third < degree else 4
        d.play(s.brass(note(third, up), hold + 0.05, 0.8, 2, 197), beat * B, -11, 0.45, stadium=-9)
    for beat, root in enumerate(("A1", "A1", "A1", "D2", "D2", "E2")):
        for k in range(2):
            d.play(s.saw_bass(root, 0.20, 620), (beat + k / 2) * B, -7)
    # Scoreboard: five answers.
    d.play(s.tick(1300, 0.05), 81, -5, -0.7, room=-6)
    d.play(s.bell("E6", 0.9, 1.0), 84, -12, -0.6, stadium=-10)
    d.play(s.bell("A6", 0.9, 1.0), 88, -14, -0.6, stadium=-10)
    # The ball comes for the lens.
    d.play(s.kick(0.14, 120, 420, 0.8, 70), 104, -7, -0.4, stadium=-5)
    d.play(s.paint(0.95, lambda p: 240 * 2 ** (p ** 2 * 3.2), 0.9, lambda p: p ** 3, 54), 104.5, -8, (-0.4, 0))
    # Duck a moment before each landing.
    d.curve = [(0, -2), (18, -3), (26.4, -8), (27, 2), (36, 0), (48, -2), (53.4, -8), (54, 2.5), (66, 0), (162, 0)]
    return d


def finale():
    d = s.Desk(tl.SHOT, tl.FPS, {"hall": s.room(3.0, 6000, 38, 0.02)})
    d.play(s.boom(1.0, 44, 190, 1.1, 200), 0, 6, 0, hall=-12)             # the ball on the glass
    for i, f in enumerate(tl.LOCKS):
        side = 0.85 if i % 2 else -0.85
        d.play(s.paint(0.17, lambda p: 1300 * 2 ** (p * 1.4), 0.8, lambda p: p ** 2, 210 + i), f - 10, -13, (side, 0))
        d.play(s.kick(0.2, 60, 240, 0.7, 50), f, -6, 0)
    a, b, c, e, g = tl.LOCKS
    d.play(s.piano("A2", 3, 0.6) + 0.6 * s.piano("A3", 3, 0.4), a, -4, -0.2, hall=-4)
    for n, gain in (("C#5", -4), ("C#6", -10)):
        d.play(s.marimba(n, 0.9), b, gain, 0.2, hall=-10)
    d.play(s.stab(("E4", "E5"), 0.4, 3), c, -5, 0, hall=-12)
    d.play(s.strings("F#5", 0.75, 0.05, 0.3, 0.6, 0.6, 5, 220), e, -8, 0.15, hall=-4)
    d.play(s.brass("B4", 0.36, 1.0, 3, 221) + 0.7 * s.brass("E4", 0.36, 1.0, 3, 222), g, -5, 0, hall=-7)
    # The dot. All five instruments agree for once.
    f = B * 2
    d.play(s.boing(330, 880, 0.30), f, -6, 0, hall=-10)
    d.play(s.boom(1.7, 41, 110, 0.12, 223), f, -3, 0)
    for n, gain, pan in (("A5", -7, 0), ("E6", -13, 0.3), ("A6", -15, -0.3)):
        d.play(s.bell(n, 2.6, 0.8), f, gain, pan, hall=-4)
    for n, gain in (("A3", -14), ("E4", -15), ("B4", -18), ("C#5", -17)):
        d.play(s.strings(n, 1.8, 0.06, 1.25, 0.45, 0.35, 4, 230), f, gain, 0, hall=-5)
    d.play(s.piano("A2", 2.4, 0.6) + s.piano("E3", 2.4, 0.5), f, -9, -0.15, hall=-6)
    d.play(s.marimba("A4", 1.2), f, -10, 0.25, hall=-8)
    return d


# Shot, loudness target. The thriller stays under the rest so the toy ad can be rude.
PARTS = [(thriller, -20.0), (toy, -15.5), (swiss, -15.0), (romance, -17.5), (arena, -14.0), (finale, -15.5)]


def build():
    total = round(tl.TOTAL / tl.FPS * s.SR)
    out = np.zeros((total, 2))
    tail = 0.10
    for (make, target), start in zip(PARTS, tl.CUTS):
        x = make().mix(tail)
        body = x[: round(tl.SHOT / tl.FPS * s.SR)]
        x = x * 10 ** ((target - s.loudness(body)) / 20)
        # Genres cut hard. Only a breath of room crosses the edit.
        n = int(tail * s.SR)
        x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None] * 0.6
        at = round(start / tl.FPS * s.SR)
        x = x[: total - at]
        out[at:at + len(x)] += x
    # Peaks round off above -4 dBFS.
    knee = 0.62
    size = np.abs(out)
    out = np.where(size > knee, np.sign(out) * (knee + (0.90 - knee) * np.tanh((size - knee) / (0.90 - knee))), out)
    end = int(0.18 * s.SR)
    out[-end:] *= (np.cos(np.linspace(0, np.pi / 2, end)) ** 2)[:, None]
    return out


if __name__ == "__main__":
    mix = build()
    target = paths.work("01") / "sound.wav"
    wavfile.write(target, s.SR, mix.astype("f4"))
    print(target.name, round(len(mix) / s.SR, 3), "s, peak", round(float(np.abs(mix).max()), 3), "LUFS", round(s.loudness(mix), 1))

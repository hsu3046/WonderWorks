"""Shared clock of sample 01. 60 fps, 133.33 BPM, so one beat is exactly 27 frames."""

FPS = 60
BEAT = 27
SHOT = BEAT * 6
CUTS = [0, SHOT, SHOT * 2, SHOT * 3, SHOT * 4, SHOT * 5]
NAMES = ["thriller", "toy", "swiss", "romance", "arena", "finale"]
TOTAL = SHOT * 6  # 972 frames, 16.2 s

# The one circle every cut hands over: x, y, radius in pixels.
LINK = {
    "toy": (960, 440, 130),
    "swiss": (1240, 540, 330),
    "romance": (960, 430, 150),
    "arena": (960, 470, 150),
}

# Finale: five horizontal strips of one question mark, and the frame each one locks.
STRIPS = [0, 210, 390, 570, 735, 1080]
LOCKS = [round(BEAT / 4 * k) for k in (2, 3, 4, 5, 6)]


def locate(frame):
    """(shot index, frame inside the shot)"""
    index = max(i for i, start in enumerate(CUTS) if frame >= start)
    return index, frame - CUTS[index]

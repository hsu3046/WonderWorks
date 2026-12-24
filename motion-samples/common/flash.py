"""Does a film flash too often? python flash.py film.mp4 ...

A rough version of the rule for people with photosensitive epilepsy (WCAG 2.3.1): no more than three
flashes in a second. One flash is a pair of opposite changes in brightness of 10 % or more, darker side
below 80 %, over a quarter of the picture within a few frames. Not a certified test.
"""

import sys

import cv2
import numpy as np


def changes(path):
    """Frames where a quarter of the picture turns brighter (+1) or darker (-1) at about the same time."""
    film = cv2.VideoCapture(path)
    fps, frames = film.get(cv2.CAP_PROP_FPS), []
    while True:
        ok, x = film.read()
        if not ok:
            break
        x = (cv2.resize(x, (64, 48), interpolation=cv2.INTER_AREA).astype("f4") / 255) ** 2.2
        frames.append(x @ np.array([0.0722, 0.7152, 0.2126], "f4"))
    near = max(2, round(fps / 15))
    out, last = [], 0
    for i in range(1, len(frames)):
        a, b = frames[max(0, i - near)], frames[i]
        dark = np.minimum(a, b) < 0.8
        for way in (1, -1):
            if way != last and ((((b - a) * way) >= 0.1) & dark).mean() >= 0.25:
                out.append((i, way))
                last = way
                break
    return fps, out


for path in sys.argv[1:]:
    fps, turns = changes(path)
    most = max((sum(1 for j, _ in turns if i <= j < i + fps) for i, _ in turns), default=0)
    print(f"{path.split('/')[-1]}: at most {most / 2:g} flashes in a second{'  TOO MANY' if most > 6 else ''}")

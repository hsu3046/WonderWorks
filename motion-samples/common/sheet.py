"""Contact sheet: python sheet.py out.png columns width image... (EXR, PNG or movie@frame)."""

import subprocess as sp
import sys

import cv2
import numpy as np

import grade


def read(name):
    if ".mp4@" in name:
        movie, frame = name.split("@")
        raw = sp.check_output(["ffmpeg", "-v", "error", "-i", movie, "-vf", f"select=eq(n\\,{frame})",
                               "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"])
        return cv2.imdecode(np.frombuffer(raw, "u1"), 1)
    if name.endswith(".exr"):
        x = grade.load(name)[:, :, :3]
        x = grade.encode(grade.filmic(grade.bloom(x)))
        return (x[:, :, ::-1] * 255).astype("u1")
    return cv2.imread(name, 1)


target, columns, width, *names = sys.argv[1:]
columns, width = int(columns), int(width)
tiles = []
for name in names:
    image = read(name)
    height = round(image.shape[0] * width / image.shape[1])
    tiles.append(cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA))
tall = max(t.shape[0] for t in tiles)
rows = []
for i in range(0, len(tiles), columns):
    row = [cv2.copyMakeBorder(t, 0, tall - t.shape[0], 0, 0, cv2.BORDER_CONSTANT) for t in tiles[i:i + columns]]
    row += [np.zeros((tall, width, 3), "u1")] * (columns - len(row))
    rows.append(np.hstack(row))
cv2.imwrite(target, np.vstack(rows))

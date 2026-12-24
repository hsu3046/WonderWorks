"""Look at a finished film the way a viewer gets it: python review.py film.mp4 [sheet.png] [--cuts 0,120,...]

Reports size, length, sound level, black or repeated frames and jumps in brightness, and draws a
sheet of evenly spaced frames that always includes the first and the last.
"""

import argparse
import json
import subprocess as sp
from pathlib import Path

import cv2
import numpy as np

arg = argparse.ArgumentParser()
arg.add_argument("film", type=Path)
arg.add_argument("sheet", type=Path, nargs="?")
arg.add_argument("--cuts", default="", help="frames where a hard change is meant")
arg.add_argument("--count", type=int, default=15)
arg.add_argument("--columns", type=int, default=5)
arg.add_argument("--width", type=int, default=384)
a = arg.parse_args()

info = json.loads(sp.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(a.film)], capture_output=True, text=True, check=True).stdout)
video = next(x for x in info["streams"] if x["codec_type"] == "video")
audio = next(x for x in info["streams"] if x["codec_type"] == "audio")
w, h = video["width"], video["height"]
fps = eval(video["r_frame_rate"])
sw, sh = 160, round(160 * h / w)
raw = sp.run(["ffmpeg", "-v", "error", "-i", str(a.film), "-vf", f"scale={sw}:{sh}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, "u1").reshape(-1, sh, sw, 3).astype("f4")
n = len(x)
step = np.abs(np.diff(x, axis=0)).mean((1, 2, 3))
light = x.mean((1, 2, 3))
print(f"{a.film.name}: {w}x{h} {fps:g} fps, {n} frames, {float(info['format']['duration']):.2f} s, {int(info['format']['size']) / 1e6:.1f} MB, sound {float(audio['duration']):.2f} s")
level = sp.run(["ffmpeg", "-hide_banner", "-i", str(a.film), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print("  sound:", ", ".join(line.strip() for line in level[level.rfind("Summary"):].splitlines() if "I:" in line or "Peak:" in line or "LRA:" in line))
print("  black frames:", int((light < 1.5).sum()), " identical neighbours:", int((step < 1e-3).sum()))
meant = [int(c) for c in a.cuts.split(",") if c]
for k in np.argsort(step)[::-1][:12]:
    around = np.median(np.r_[step[max(0, k - 6):k], step[k + 1:k + 7]])
    if step[k] > 6 and step[k] > 5 * (around + 0.5) and not any(abs(k + 1 - c) <= 2 for c in meant):
        print(f"  jump at frame {k + 1} ({(k + 1) / fps:.2f} s): {step[k]:.1f} against {around:.1f}")
# Stutter: one frame that stands still inside steady movement.
still = [k for k in range(2, n - 3) if step[k] < 0.15 * min(step[k - 1], step[k + 1]) and min(step[k - 1], step[k + 1]) > 0.6]
print("  stalled frames:", still[:12] if still else "none")
if a.sheet:
    at = np.unique(np.linspace(0, n - 1, a.count).astype(int))
    pick = "+".join(f"eq(n\\,{k})" for k in at)
    size = round(a.width * h / w / 2) * 2
    raw = sp.run(["ffmpeg", "-v", "error", "-i", str(a.film), "-vf", f"select={pick},scale={a.width}:{size}", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, "u1").reshape(-1, size, a.width, 3)
    y = list(y) + [np.zeros_like(y[0])] * (-len(y) % a.columns)
    cv2.imwrite(str(a.sheet), np.vstack([np.hstack(y[k:k + a.columns]) for k in range(0, len(y), a.columns)]))

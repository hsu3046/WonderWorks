"""Encode numbered PNG frames, add the finished mix and check the result.

python deliver.py frames_folder sound.wav output.mp4 --frames 972 [--fps 60] [--lufs -14.5] [--crf 15]
"""

import argparse
import subprocess as sp
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile

import paths  # noqa: F401
import stage

COLOR = ("scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,"
         "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709")

arg = argparse.ArgumentParser()
arg.add_argument("folder", type=Path)
arg.add_argument("sound", type=Path)
arg.add_argument("output", type=Path)
arg.add_argument("--frames", type=int, required=True)
arg.add_argument("--fps", type=int, default=60)
arg.add_argument("--lufs", type=float, default=-14.5)
arg.add_argument("--crf", type=int, default=15)
a = arg.parse_args()

missing = [i for i in range(a.frames) if not (a.folder / f"{i:04d}.png").exists()]
if missing:
    raise SystemExit(f"{len(missing)} frames are missing, first {missing[0]}")
rate, mix = wavfile.read(a.sound)
if rate != stage.RATE or len(mix) != round(a.frames / a.fps * rate):
    raise SystemExit(f"Sound is {len(mix) / rate:.3f} s at {rate} Hz, picture is {a.frames / a.fps:.3f} s")
a.output.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(dir=a.output.parent) as tmp:
    picture = Path(tmp) / "picture.mp4"
    sp.run(["ffmpeg", "-hide_banner", "-v", "error", "-framerate", str(a.fps), "-i", str(a.folder / "%04d.png"),
            "-frames:v", str(a.frames), "-an", "-vf", COLOR, "-color_range", "tv", "-colorspace", "bt709",
            "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "slow", "-crf", str(a.crf),
            "-g", str(a.fps * 2), "-threads", "6", "-movflags", "+faststart", str(picture)], check=True)
    done = Path(tmp) / a.output.name
    stage.finish(picture, done, a.frames / a.fps, a.fps, mix.astype("f4"), fade=0.05, lufs=a.lufs)
    done.replace(a.output)  # the film before this one stays until the new one is ready
print(a.output.name, round(a.output.stat().st_size / 1e6, 1), "MB")

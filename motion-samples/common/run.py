"""Work on one film. python run.py 05 --at 0,60,120 | --sound | --final

--at     render these frames and put them on a contact sheet (work/NN/sheet.png)
--sound  write work/NN/sound.wav and its picture (work/NN/sound.png)
--final  all frames, sound, encode to out/NN-name.mp4

A folder with a scene.py is drawn on the graphics card first (see gl.py); frame() may then add to it.
"""

import argparse
import importlib.util
import math
import subprocess as sp
import sys
import time
from multiprocessing import get_context
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from scipy.io import wavfile  # noqa: E402

import grade  # noqa: E402
import paths  # noqa: E402


def load(number):
    folder = next(paths.ROOT.glob(f"{number}-*"))
    sys.path.insert(0, str(folder))
    spec = importlib.util.spec_from_file_location("film_module", folder / "movie.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module, folder


_film = None


def _start(number):
    global _film
    cv2.setNumThreads(1)
    _film = load(number)[0]
    if hasattr(_film, "prepare"):
        _film.prepare()


def _save(job):
    frames, folder = job
    for f in frames:
        x = _film.frame(f)
        if x.dtype != np.uint8:
            x = grade.to8(x, f)
        if x.shape != (_film.H, _film.W, 3):
            raise ValueError(f"Frame {f} is {x.shape}")
        part = Path(folder) / f"{f:04d}.part.png"  # an interrupted picture must not look finished to --resume
        cv2.imwrite(str(part), x[:, :, ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1])
        part.replace(part.with_name(f"{f:04d}.png"))
    return len(frames)


def render(number, frames, folder, jobs, chunk=None):
    if not frames:
        return
    folder.mkdir(parents=True, exist_ok=True)
    size = chunk or max(1, min(20, math.ceil(len(frames) / jobs)))
    parts = [(frames[i:i + size], str(folder)) for i in range(0, len(frames), size)]
    began, done = time.time(), 0
    with get_context("spawn").Pool(jobs, _start, (number,)) as pool:
        for n in pool.imap_unordered(_save, parts):
            done += n
    print(f"{done} frames in {time.time() - began:.0f} s")


def bake(film, base):
    """Work out what the picture and the sound both read, such as the motion of the pieces in film 10."""
    baked = base / "baked"
    baked.mkdir(parents=True, exist_ok=True)
    if hasattr(film, "bake"):
        film.bake(baked)
    return baked


def shade(folder, baked, frames, target, chunk=120):
    """Let Blender's graphics card draw these frames."""
    if not frames:
        return
    steps = "STEPS = True" in (folder / "scene.py").read_text()
    size = len(frames) if steps else chunk
    for i in range(0, len(frames), size):
        part = ",".join(map(str, frames[i:i + size]))
        run = sp.run([paths.BLENDER, "-b", "--factory-startup", "-P", str(HERE / "gl.py"), "--", str(folder), str(baked), str(target), part], capture_output=True, text=True)
        text = [v for v in (run.stdout + run.stderr).splitlines() if v.strip() and not v.startswith(("Blender", "Info", "Push constants"))]
        if run.returncode:
            raise SystemExit("\n".join(text[-40:]))
        print("\n".join(text[-4:]), flush=True)


def sheet(files, target, columns, width):
    cells = []
    for file in files:
        x = cv2.imread(str(file))
        cells.append(cv2.resize(x, (width, round(x.shape[0] * width / x.shape[1])), interpolation=cv2.INTER_AREA))
    while len(cells) % columns:
        cells.append(np.zeros_like(cells[0]))
    rows = [np.hstack(cells[i:i + columns]) for i in range(0, len(cells), columns)]
    cv2.imwrite(str(target), np.vstack(rows))


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("number")
    arg.add_argument("--at", default="")
    arg.add_argument("--columns", type=int, default=4)
    arg.add_argument("--width", type=int, default=480)
    arg.add_argument("--sound", action="store_true")
    arg.add_argument("--final", action="store_true")
    arg.add_argument("--resume", action="store_true", help="keep finished frames")
    arg.add_argument("--redo", default="", help="draw these ranges again, e.g. 148-236,300-320, and keep the rest")
    arg.add_argument("--jobs", type=int, default=4)
    arg.add_argument("--lufs", type=float, default=-14.5)
    a = arg.parse_args()
    film, folder = load(a.number)
    base = paths.work(a.number)
    if a.at or a.sound or a.final:
        baked = bake(film, base)  # before the sound: it may follow the motion
    if a.at:
        frames = [int(v) for v in a.at.split(",")]
        tests = base / "tests"
        if (folder / "scene.py").exists():
            shade(folder, baked, frames, base / "tests" if not hasattr(film, "frame") else base / "card")
        if hasattr(film, "frame"):
            render(a.number, frames, tests, min(a.jobs, len(frames)))
        sheet([tests / f"{f:04d}.png" for f in frames], base / "sheet.png", a.columns, a.width)
    if a.sound or a.final:
        mix = film.sound()
        want = round(film.FRAMES / film.FPS * 48000)
        if len(mix) != want:
            raise SystemExit(f"Sound has {len(mix)} samples, picture needs {want}")
        wavfile.write(base / "sound.wav", 48000, mix.astype("f4"))
        marks = ",".join(str(m) for m in getattr(film, "MARKS", [0]))
        sp.run([sys.executable, str(HERE / "listen.py"), str(base / "sound.wav"), str(base / "sound.png"), marks, str(film.FPS)], check=True)
    if a.final:
        picture = base / "picture"
        again = set()
        for part in filter(None, a.redo.split(",")):
            first, last = map(int, part.split("-"))
            again |= set(range(first, last + 1))
        keep = a.resume or again
        todo = [f for f in range(film.FRAMES) if f in again or not (keep and (picture / f"{f:04d}.png").exists())]
        if (folder / "scene.py").exists():
            shade(folder, baked, todo, picture if not hasattr(film, "frame") else base / "card")
        if hasattr(film, "frame"):
            render(a.number, todo, picture, a.jobs)
        sp.run([sys.executable, str(HERE / "deliver.py"), str(picture), str(base / "sound.wav"),
                str(paths.OUT / f"{folder.name}.mp4"), "--frames", str(film.FRAMES), "--fps", str(film.FPS), "--lufs", str(a.lufs), "--crf", str(getattr(film, "CRF", 17))], check=True)

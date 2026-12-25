"""Scene-linear frames to display, plus lens and film finishing. Arrays are float32 RGB."""

import json
import subprocess as sp
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(4)


def probe(path):
    raw = sp.check_output(["ffprobe", "-v", "error", "-show_entries", "stream=width,height,pix_fmt",
                           "-of", "json", str(path)])
    s = json.loads(raw)["streams"][0]
    return s["width"], s["height"], "a" in s["pix_fmt"].replace("gray", "").replace("planar", "")


def _planes(data, w, h, alpha):
    """FFmpeg's planar float order is G, B, R and then A."""
    x = np.frombuffer(data, "<f4").reshape(4 if alpha else 3, h, w)
    x = np.stack([x[2], x[0], x[1]] + ([x[3]] if alpha else []), 2)
    return np.nan_to_num(x, posinf=1e4).clip(0, 1e4)


def load(path):
    """One EXR as float32 H x W x 3 (or 4), scene-linear."""
    w, h, alpha = probe(path)
    kind = "gbrapf32le" if alpha else "gbrpf32le"
    raw = sp.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", kind, "-"])
    return _planes(raw, w, h, alpha)


class Sequence:
    """Read %04d.exr in order from a start frame. at(i) must not go backward."""

    def __init__(self, folder, start=0):
        folder = Path(folder)
        self.next = start
        self.w, self.h, self.alpha = probe(folder / f"{start:04d}.exr")
        self.kind = "gbrapf32le" if self.alpha else "gbrpf32le"
        self.size = self.w * self.h * (4 if self.alpha else 3) * 4
        self.pipe = sp.Popen(["ffmpeg", "-v", "error", "-threads", "2", "-start_number", str(start),
                              "-i", str(folder / "%04d.exr"), "-f", "rawvideo", "-pix_fmt", self.kind, "-"],
                             stdout=sp.PIPE, bufsize=0)
        self.image = None

    def at(self, i):
        if i < self.next - 1:
            raise ValueError(f"Frame {i} was already passed.")
        while self.next <= i:
            data = bytearray()
            while len(data) < self.size:
                part = self.pipe.stdout.read(self.size - len(data))
                if not part:
                    raise EOFError(f"No frame {self.next}")
                data += part
            self.image = _planes(bytes(data), self.w, self.h, self.alpha)
            self.next += 1
        return self.image


def encode(x):
    """Linear light to sRGB."""
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - 0.055)


def decode(x):
    x = np.asarray(x, "f4")
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4).astype("f4")


def filmic(x, white=6.0, shoulder=0.72):
    """Leave values below the shoulder alone, then roll highlights off toward white."""
    k = shoulder
    span = 1 - k
    over = np.maximum(x - k, 0)
    top = (white - k) / span
    y = over / span
    rolled = k + span * (y * (1 + y / (top * top)) / (1 + y))
    return np.where(x > k, rolled, x)


def desaturate_highlights(x, start=1.0, stop=5.0):
    """Very bright color runs to white the way film and eyes do."""
    peak = x.max(2, keepdims=True)
    w = np.clip((peak - start) / (stop - start), 0, 1)
    w = w * w * (3 - 2 * w)
    return x + (peak - x) * w


def bloom(x, *, threshold=1.0, gain=0.35, radii=(6, 22, 70), tint=(1, 1, 1), limit=30):
    """Optical glow from values above the threshold. Radii are pixels at the frame size."""
    bright = np.minimum(np.maximum(x - threshold, 0), limit)
    small = cv2.resize(bright, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    total = np.zeros_like(small)
    for i, r in enumerate(radii):
        total += cv2.GaussianBlur(small, (0, 0), max(0.6, r / 4), borderType=cv2.BORDER_CONSTANT) / (i + 1)
    big = cv2.resize(total, (x.shape[1], x.shape[0]), interpolation=cv2.INTER_CUBIC)
    return x + np.maximum(big, 0) * gain * np.asarray(tint, "f4")


_grid = {}


def vignette(shape, amount=0.35, power=2.2):
    k = ("v", shape[:2], amount, power)
    if k not in _grid:
        h, w = shape[:2]
        y, x = np.mgrid[0:h, 0:w].astype("f4")
        r = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) / 2 ** 0.5
        _grid[k] = (1 - amount * r ** power)[:, :, None]
    return _grid[k]


def grain(shape, frame, amount, seed=0, size=1.4):
    """Monochrome film grain, stable for a given frame number."""
    h, w = shape[:2]
    rng = np.random.default_rng((seed << 20) + frame)
    raw = rng.standard_normal((int(h / size) + 1, int(w / size) + 1), dtype="f4")
    g = cv2.resize(raw, (w, h), interpolation=cv2.INTER_CUBIC)
    return (g * amount)[:, :, None]


def fringe(x, amount):
    """Lateral color: red and blue scale apart from the center."""
    if amount <= 0:
        return x
    h, w = x.shape[:2]
    out = x.copy()
    for channel, s in ((0, 1 + amount), (2, 1 - amount)):
        m = np.array([[s, 0, (1 - s) * w / 2], [0, s, (1 - s) * h / 2]], "f4")
        out[:, :, channel] = cv2.warpAffine(x[:, :, channel], m, (w, h), flags=cv2.INTER_LINEAR,
                                            borderMode=cv2.BORDER_REPLICATE)
    return out


def to8(x, frame=0):
    """Display-referred 0..1 to 8 bit with a one-step dither against banding."""
    rng = np.random.default_rng(frame)
    noise = rng.random(x.shape[:2], dtype="f4")[:, :, None] - 0.5
    return np.clip(x * 255 + noise + 0.5, 0, 255).astype("u1")

"""Build the shared relief, room clearance and horizon light field.

One texel represents 1/8 scene unit (0.25 mm). RGB stores elevation, signed clearance and
area-light visibility. Rows run from bottom to top, as in the scene.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline

project = Path(__file__).resolve().parents[1]
data = json.loads((project / "src/plan.json").read_text())
l, b, r, t = data["bounds"]
nodes = data["nodes"]
rng = np.random.default_rng(952487)
density = 8
H, W = (t - b) * density + 1, (r - l) * density + 1
Y, X = np.mgrid[b : t : complex(H), l : r : complex(W)].astype(np.float32)


def noise(scale, stretch=1):
    v = rng.standard_normal((int((t - b) / scale) + 2, int((r - l) / scale / stretch) + 2), dtype="f4")
    return nd.zoom(v, (H / v.shape[0], W / v.shape[1]), order=3)


def fade(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def combine(a, b, k):
    return np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)


def paths():
    field = np.full_like(X, -25.0)
    for i, (start, end, radius, *points) in enumerate(data["paths"]):
        ps = np.array([nodes[start], *points, nodes[end]])
        lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ps, axis=0), axis=1))]
        p = np.linspace(0, lengths[-1], int(lengths[-1] / 0.42) + 1)
        points = CubicSpline(lengths, ps, bc_type="natural")(p)
        path = np.full_like(X, -25.0)
        for (x, y), s in zip(points, p):
            rad = radius * (1 + 0.074 * np.sin(3.66 * i + s * 0.56) + 0.059 * np.sin(19 * i + s * 0.27))
            # The surface exit is gently flared. A few exploratory cuts end blind.
            if y > 30:
                rad += 0.95 * fade(30, 36, y)
            if end in ("spur", "blind", "shaft", "nook"):
                rad -= 0.107 * fade(0.5, 1, s / p[-1])
            a, c = int((x - l) * density), int((y - b) * density)
            area = np.s_[max(c - 71, 0) : c + 72, max(a - 71, 0) : a + 72]
            dist = rad - np.hypot(X[area] - np.float32(x), Y[area] - np.float32(y))
            np.maximum(path[area], dist, out=path[area])
        field = combine(field, path, 2.0)
    for name, rx, ry, angle, phase in data["chambers"]:
        x, y = nodes[name]
        a = np.cos(angle) * (X - x) + np.sin(angle) * (Y - y)
        v = np.cos(angle) * (Y - y) - np.sin(angle) * (X - x)
        v += np.sin(a * 0.47 + phase) * 0.39
        a += 0.36 * np.cos(v * 0.77 - phase)
        theta = np.arctan2(v / ry, a / rx)
        r0 = (
            1
            + 0.07 * np.sin(theta * 3 + phase)
            + 0.065 * np.cos(theta * 5 - phase)
            + 0.027 * np.sin(theta * 8)
        )
        dist = (r0 - ((np.abs(a) / rx) ** 2.45 + (np.abs(v) / ry) ** 2.45) ** (1 / 2.45)) * ry
        # Anisotropy correction near the narrow ends.
        dist *= 1 + 0.42 * fade(0.7, 1, np.abs(a) / rx)
        field = combine(field, dist, 2.2)
    # Small-scale warping keeps walls continuous through a junction.
    iv, iu = np.mgrid[:H, :W].astype("f4")
    u = noise(4) * 0.37 + noise(1.5) * 0.19 + noise(0.67) * 0.1 + noise(0.25) * 0.066
    v = noise(4.4) * 0.37 + noise(1.4) * 0.19 + noise(0.65) * 0.135 + noise(0.25) * 0.057
    return nd.map_coordinates(field, [iv + v * density, iu + u * density], order=1, mode="nearest")


def horizon(z):
    # For each azimuth keep the steepest occluder. Rays toward the top
    # left receive the directional part of the diffused window light.
    sky = np.zeros_like(X)
    key = np.zeros_like(X)
    total = 0
    n = 24
    for theta in np.arange(n) * 2 * np.pi / n:
        c, s = np.cos(theta), np.sin(theta)
        visibility = np.zeros_like(X)
        for step in [2, 3, 5, 7, 9, 12, 16, 20, 25, 31, 38, 46, 56, 70, 87]:
            dx, dy = round(c * step), round(s * step)
            slope = (np.roll(z, (-dy, -dx), axis=(0, 1)) - z - 0.065) / (step / density)
            np.maximum(visibility, slope, out=visibility)
        sky += 1 / (1 + visibility * visibility)
        weight = max(0, -0.57 * c + 0.82 * s) ** 4
        key += weight * (1 - fade(0.48, 2.7, visibility))
        total += weight
    return np.clip((sky / n) * 0.46 + key / total * 0.54, 0, 1)


def top_line():
    y = 33.2 + 0.96 * np.sin(X[0] * 0.096) + 0.51 * np.sin(X[0] * 0.23 + 1.5)
    for key in ("west", "gate", "east"):
        delta = X[0] - nodes[key][0]
        y += 1.59 * np.exp(-(((np.abs(delta) - 5) / 3.6) ** 2)) - 0.66 * np.exp(-((delta / 2.4) ** 2))
    y += noise(2.1)[0] * 0.35 + noise(0.47)[0] * 0.19 + noise(0.19)[0] * 0.12
    return np.minimum(y, 35.5)


def main():
    field = paths()
    rim = fade(-0.52, 1.28, field)
    floor = fade(0.5, 3.8, field)
    z = (
        -0.3
        - 0.06 * noise(1.8)
        - 0.045 * noise(0.6)
        - 0.033 * noise(0.28)
        - rim**0.72 * (4.68 + 0.13 * noise(4))
        - floor * (0.62 + 0.22 * noise(6))
        + 0.11 * noise(1.7) * rim
        + 0.082 * noise(0.68) * rim
        + 0.052 * noise(0.25) * rim
    )
    z = nd.gaussian_filter(z, 0.53)
    light = horizon(z)
    dst = project / "public/earth"
    data = np.stack(((z + 8) / 8, (field + 4) / 16, light), axis=2)
    Image.fromarray(np.uint8(np.round(255 * np.clip(data, 0, 1)))).save(
        dst / "relief.png", compress_level=9
    )
    (dst / "edge.bin").write_bytes(top_line().astype("<f4").tobytes())


if __name__ == "__main__":
    main()

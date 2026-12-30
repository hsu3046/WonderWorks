# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Prepares the stone textures: Blender -b --factory-startup -P tools/bake_stones.py -- river_colour river_normal rock_colour rock_normal public/ground
# The height of the river bed is found again from its normal map, so that stones can shade and hide each other.
import sys, os
import bpy
import numpy as np
colour, normal, rock, rock_normal, out = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--') + 1:][:5]]
def load(path, size):
    im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'
    if im.size[0] != size: im.scale(size, size)
    return np.array(im.pixels[:], np.float32).reshape(size, size, -1)[::-1, :, :3].copy()
def save(a, name, quality):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=False); im.colorspace_settings.name = 'Non-Color'
    im.pixels[:] = np.dstack([np.clip(a, 0, 1), np.ones(a.shape[:2])])[::-1].astype(np.float32).ravel(); im.file_format = 'WEBP'; im.save(filepath=f'{out}/{name}.webp', quality=quality)

n = load(normal, 1024) * 2 - 1; n /= np.linalg.norm(n, axis=2, keepdims=True); z = np.maximum(n[..., 2], .15)
gx, gy = -n[..., 0] / z, n[..., 1] / z                               # slope along x and along the rows (green points up)
gx -= gx.mean(); gy -= gy.mean(); s = n.shape[0]; f = np.fft.fftfreq(s) * 2 * np.pi; u, v = np.meshgrid(f, f); k = u * u + v * v; k[0, 0] = 1
h = np.real(np.fft.ifft2((-1j * u * np.fft.fft2(gx) - 1j * v * np.fft.fft2(gy)) / k))
wide = np.exp(-k * 90 ** 2 / 2); wide[0, 0] = 1; h -= np.real(np.fft.ifft2(np.fft.fft2(h) * wide))   # only the stones, not slow swells of the bed
lo, hi = np.percentile(h, [.5, 99.7]); print('height of the bed in texels', round(float(hi - lo), 1))
save(np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, (h - lo) / (hi - lo)]), 'river-relief', 90)
save(load(colour, 2048), 'river', 80)
c = load(colour, 256).reshape(-1, 3) ** 2.2; rng = np.random.default_rng(3); m = c[rng.choice(len(c), 7, False)]
for _ in range(40): d = ((c[:, None] - m) ** 2).sum(2).argmin(1); m = np.array([c[d == i].mean(0) if (d == i).any() else m[i] for i in range(7)])
print('mean', c.mean(0).round(3)); [print('colour', q.round(3), round(float((d == i).mean()), 2)) for i, q in enumerate(m)]
r = load(rock, 512) ** 2.2; print('rock mean', r.mean((0, 1)).round(3)); save(load(rock, 512), 'rock', 82); save(load(rock_normal, 512), 'rock-normal', 86)

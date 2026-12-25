"""Shaders as a film camera: draws on the graphics card, inside Blender, without a window.

Blender -b --factory-startup -P common/gl.py -- FOLDER BAKED TARGET FRAMES
A film keeps a scene.py with W, H, FRAMES and Scene(gl), whose draw(f) returns a finished texture in
display colors. Films whose frames depend on the ones before set STEPS = True; draw() is then called for
every frame from 0. Frames are written as PNG.
"""

import importlib.util
import math
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import gpu
import numpy as np
import OpenImageIO as oiio
from gpu_extras.batch import batch_for_shader

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from gl_lib import LIB  # noqa: E402

SLOTS = 16  # vec4 parameters per program


class Target:
    def __init__(self, w, h, form="RGBA16F", smooth=True, repeat=False):
        self.w, self.h = w, h
        self.off = gpu.types.GPUOffScreen(w, h, format=form)
        self.tex = self.off.texture_color
        self.tex.filter_mode(smooth)
        self.tex.extend_mode("REPEAT" if repeat else "EXTEND")


class Pair:
    """Two targets that take turns, for anything that feeds on its own last state."""

    def __init__(self, *a, **k):
        self.now, self.next = Target(*a, **k), Target(*a, **k)

    def swap(self):
        self.now, self.next = self.next, self.now

    @property
    def tex(self):
        return self.now.tex


class Program:
    """A fragment shader. It sees uv, P[16], RES and its textures, and writes col."""

    def __init__(self, source, textures=()):
        info = gpu.types.GPUShaderCreateInfo()
        between = gpu.types.GPUStageInterfaceInfo(f"between{id(self)}")
        between.smooth("VEC2", "uv")
        info.vertex_in(0, "VEC2", "pos")
        info.vertex_out(between)
        info.push_constant("VEC4", "P", SLOTS)
        info.push_constant("VEC2", "RES")
        for i, name in enumerate(textures):
            info.sampler(i, "FLOAT_2D", name)
        info.fragment_out(0, "VEC4", "col")
        info.vertex_source("void main(){ uv = pos * 0.5 + 0.5; gl_Position = vec4(pos, 0.0, 1.0); }")
        info.fragment_source(LIB + source)
        self.shader = gpu.shader.create_from_info(info)
        self.names = tuple(textures)
        self.batch = batch_for_shader(self.shader, "TRIS", {"pos": [(-1, -1), (3, -1), (-1, 3)]})
        self.at = self.shader.uniform_from_name("P")

    def __call__(self, target, values=(), **textures):
        flat = np.zeros((SLOTS, 4), "f4")
        for i, v in enumerate(values):
            v = np.atleast_1d(np.asarray(v, "f4"))
            flat[i, :len(v)] = v
        with target.off.bind():
            gpu.state.blend_set("NONE")
            self.shader.bind()
            self.shader.uniform_vector_float(self.at, gpu.types.Buffer("FLOAT", SLOTS * 4, flat.ravel()), 4, SLOTS)
            self.shader.uniform_float("RES", (target.w, target.h))
            for name in self.names:
                t = textures[name]
                self.shader.uniform_sampler(name, getattr(t, "tex", t))
            self.batch.draw(self.shader)
        return target


class GL:
    Target, Pair, Program = Target, Pair, Program

    def __init__(self, baked):
        self.baked = Path(baked)
        self._mean = {}
        self._add = Program("void main(){ ivec2 q = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(fresh, q, 0); col = P[0].x > 0.999 ? a : mix(texelFetch(old, q, 0), a, P[0].x); }", ("old", "fresh"))

    def load(self, name, smooth=True, repeat=False):
        """A baked array (height, width[, channels]) as a texture; row 0 is the top of the picture."""
        x = np.load(self.baked / f"{name}.npy").astype("f4")[::-1]
        x = x if x.ndim == 3 else x[:, :, None]
        kind = {1: "R32F", 2: "RG32F", 4: "RGBA32F"}[x.shape[2]]
        x = np.ascontiguousarray(x)
        t = gpu.types.GPUTexture((x.shape[1], x.shape[0]), format=kind, data=gpu.types.Buffer("FLOAT", x.size, x.ravel()))
        t.filter_mode(smooth)
        t.extend_mode("REPEAT" if repeat else "EXTEND")
        return t

    @staticmethod
    def table(x, width=1024):
        """Rows of up to four numbers, to be read in the shader with texelFetch(t, ivec2(i % width, i / width), 0)."""
        x = np.asarray(x, "f4")
        full = np.zeros((math.ceil(len(x) / width) * width, 4), "f4")
        full[: len(x), : x.shape[1]] = x
        return gpu.types.GPUTexture((width, len(full) // width), format="RGBA32F", data=gpu.types.Buffer("FLOAT", full.size, full.ravel()))

    def mean(self, w, h, n, shoot, name=""):
        """Average of n exposures. shoot(target, i) draws exposure i. Results with different names live side by side."""
        key = (w, h, name)
        if key not in self._mean:
            self._mean[key] = Pair(w, h, form="RGBA32F"), Target(w, h, form="RGBA32F")
        total, one = self._mean[key]
        for i in range(n):
            shoot(one, i)
            self._add(total.next, [1.0 / (i + 1)], old=total.now, fresh=one)
            total.swap()
            if i % 4 == 3:
                self.settle(total.now)
        return total.now

    @staticmethod
    def settle(target):
        """Wait for the card, so that work does not pile up and other programs get their turn."""
        with target.off.bind():
            gpu.state.active_framebuffer_get().read_color(0, 0, 1, 1, 4, 0, "FLOAT")

    @staticmethod
    def pixels(target):
        with target.off.bind():
            data = gpu.state.active_framebuffer_get().read_color(0, 0, target.w, target.h, 4, 0, "UBYTE")
        return np.frombuffer(data, "u1").reshape(target.h, target.w, 4)[::-1, :, :3].copy()


def write(path, x):
    part = path.with_suffix(".part.png")  # an interrupted picture must not look finished to --resume
    out = oiio.ImageOutput.create(str(part))
    spec = oiio.ImageSpec(x.shape[1], x.shape[0], 3, "uint8")
    spec["png:compressionLevel"] = 1
    out.open(str(part), spec)
    out.write_image(x)
    out.close()
    part.replace(path)


def main():
    folder, baked, target, frames = sys.argv[sys.argv.index("--") + 1:]
    frames = [int(v) for v in frames.split(",")]
    target = Path(target)
    target.mkdir(parents=True, exist_ok=True)
    gpu.init()
    sys.path.insert(0, folder)
    spec = importlib.util.spec_from_file_location("scene", Path(folder) / "scene.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    gl = GL(baked)
    scene = module.Scene(gl)
    wanted, began = set(frames), time.time()
    order = range(max(frames) + 1) if getattr(module, "STEPS", False) else frames
    with ThreadPoolExecutor(2) as pool:
        waiting = []
        for f in order:
            picture = scene.draw(f)
            if f in wanted:
                waiting.append(pool.submit(write, target / f"{f:04d}.png", gl.pixels(picture)))
                while len(waiting) > 6:
                    waiting.pop(0).result()
        for w in waiting:
            w.result()
    print(f"{len(frames)} pictures from the card in {time.time() - began:.0f} s")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.stdout.flush()
        import os
        os._exit(1)

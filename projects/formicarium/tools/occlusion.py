"""Trace short rays from each grain, grub and egg. Also retain the pile heights
so that feet, camera and baked contacts agree with the settled geometry.
"""

import json
from collections import defaultdict
from pathlib import Path

import numpy as np
import trimesh
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial.transform import Rotation

root = Path(__file__).resolve().parents[1] / "public"
lib = root / "specimens"


def sphere(cols, rows, egg=False):
    # Match the web mesh, including its duplicated poles and UV seam.
    v, f = [], []
    for j in range(rows + 1):
        a = np.pi * j / rows
        for i in range(cols + 1):
            b = np.pi * 2 * i / cols
            x, y, z = -0.5 * np.cos(b) * np.sin(a), 0.5 * np.cos(a), 0.5 * np.sin(b) * np.sin(a)
            if egg:
                scale = 1 + 0.123*x + 0.26*x*x
                y, z = y*scale + 0.12*x*x, z*scale
            v.append([x,y,z])
            if j and i:
                c = j * (cols+1) + i
                if j > 1:
                    f.append([c-cols-1,c-cols-2,c])
                if j < rows:
                    f.append([c-cols-2,c-1,c])
    m = trimesh.Trimesh(v, f, process=False)
    n = np.array(v)
    if egg:
        x = n[:,0].copy()
        scale = 1 + 0.123*x + 0.26*x*x
        n[:,1] -= 0.12*x*x
        n[:,1:] /= scale[:,None]**2
        n[:,0] -= (0.25-x*x)*(.123+.52*x)/scale + .24*x*n[:,1]
    m.vertex_normals = n / np.linalg.norm(n,axis=1,keepdims=True)
    return m


def mesh_data():
    meshes = {}
    for file in ("antscan", "harvest"):
        meshes.update(trimesh.load_scene(lib / (file + ".glb"), process=False).geometry)
    meshes["egg"] = sphere(40,28,True)
    meshes["millet"] = sphere(24,16)
    items = json.loads((lib / "rest.json").read_text())
    by_type = defaultdict(list)
    for key, *t in items:
        by_type[key].append(t)
    vertices = []
    normals = []
    indices = []
    offsets = {}
    count = 0
    for key, transforms in by_type.items():
        models = ["larva-near", "larva-far"] if key == "larva" else [key]
        for model in models:
            m = meshes[model]
            offsets[model] = [count, len(m.vertices)]
            for t in transforms:
                rot = Rotation.from_quat(t[3:7]).as_matrix()
                vertices.append((m.vertices * t[7:]) @ rot.T + t[:3])
                normals.append((m.vertex_normals / t[7:]) @ rot.T)
                if model != "larva-far":
                    indices.append(m.faces + count)
                count += len(m.vertices)
    verts = np.vstack(vertices).astype("f4")
    normal = np.vstack(normals).astype("f4")
    normal /= np.maximum(1.0e-7, np.linalg.norm(normal, axis=1, keepdims=True))
    faces = np.vstack(indices).astype("i4")
    return verts, normal, faces, offsets


def light(scene, verts, normals, samples, attenuation=0.425):
    values = np.zeros(len(verts), "f4")
    weights = np.zeros(len(verts), "f4")
    origins = np.ascontiguousarray(verts + 0.022 * normals)
    for i in range(samples):
        angle = 2.39996323 * i
        up = 1 - (i + 0.5) * 2 / samples
        side = np.sqrt(1 - up**2)
        d = np.array([np.cos(angle) * side, np.sin(angle) * side, up], dtype="f4")
        facing = np.maximum(0, np.sum(normals * d, axis=1))
        keep = facing > 0
        if not np.any(keep):
            continue
        power = (0.34 + 0.66 * max(0, up)) + 2.8 * max(
            0, -0.467 * d[0] + 0.713 * d[1] + 0.523 * d[2]
        ) ** 5
        rays = origins[keep]
        distances = scene.run(rays, np.broadcast_to(d, rays.shape).copy(), query="DISTANCE")
        transmitted = 1.0 - np.exp(-distances * attenuation)
        values[keep] += facing[keep] * transmitted * power
        weights += facing * power
    return values / np.maximum(0.01, weights)


def window(scene, origins, normals, rays=31):
    # Directional transmission from a broad light above the observation plate.
    aperture = np.zeros(len(origins), "f4")
    base = np.array([-0.37, 0.56, 0.74], dtype="f4")
    up = np.array([0.0, 0.0, 1.0], dtype="f4")
    axis = np.cross(base, up)
    axis /= np.linalg.norm(axis)
    side = np.cross(base, axis)
    pts = np.ascontiguousarray(origins + 0.026 * normals)
    for i in range(rays):
        phi = 2.399963 * i
        h = np.sqrt((i + 0.5) / rays)
        vec = base + axis * (0.51 * h * np.cos(phi)) + side * (0.38 * h * np.sin(phi))
        vec = np.float32(vec / np.linalg.norm(vec))
        visible = scene.run(pts, np.broadcast_to(vec, pts.shape).copy(), query="DISTANCE")
        aperture += (visible > 15) | (normals @ vec < -0.08)
    return aperture / rays


def ground(scene):
    field = np.asarray(Image.open(root / "earth/relief.png")).astype("f4") / 255
    z = field[:, :, 0] * 8 - 8
    x, y = np.meshgrid(
        np.linspace(-96, 96, z.shape[1], dtype="f4"), np.linspace(-49, 39, z.shape[0], dtype="f4")
    )
    verts = np.stack([x, y, np.ones_like(z)], axis=2).reshape(-1, 3)
    direction = np.zeros_like(verts)
    direction[:, 2] = -1
    hit = 1 - scene.run(verts, direction, query="DISTANCE").reshape(z.shape)
    hit = np.maximum(hit, z)
    nearby = ndi.maximum_filter(hit - z, size=51) > 0.05
    sample = nearby & (field[:, :, 1] > 0.20)
    p = np.stack((x[sample], y[sample], z[sample]), axis=1)
    n = np.zeros_like(p)
    n[:, 2] = 1.0
    shade = np.ones_like(z)
    print(len(p), "ground samples", flush=True)
    shade[sample] = light(scene, p, n, 64, 0.19) * (0.29 + 0.71 * window(scene, p, n, 49))
    shade = ndi.gaussian_filter(shade, 0.98)
    support = np.stack(((hit + 8) / 8, shade, (hit - z) / 5), axis=2)
    support[:, :, 0][hit <= z + 0.01] = 0
    Image.fromarray(np.uint8(np.clip(np.round(255 * support), 0, 255))).save(
        lib / "support.png", compress_level=9
    )


def main():
    verts, normals, faces, offsets = mesh_data()
    scene = EmbreeScene()
    obj = TriangleMesh(scene, vertices=verts, indices=faces)
    print(len(verts), len(faces), offsets, flush=True)
    ground(scene)
    # Include the earth in the rays cast from specimens, but not in the
    # additional shadowing on ground that already has its own horizon map.
    field = np.asarray(Image.open(root / "earth/relief.png"))[::2, ::2, 0].astype("f4") / 255
    h, w = field.shape
    y, x = np.mgrid[:h, :w]
    g = np.stack((x * 0.25 - 96, y * 0.25 - 49, field * 8 - 8), axis=2).astype("f4").reshape(-1, 3)
    a = (x[:-1, :-1] + w * y[:-1, :-1]).flatten()
    i = np.vstack([a, a + 1, a + w + 1, a, a + w + 1, a + w]).T.astype("i4").reshape(-1, 3).copy()
    dirt = TriangleMesh(scene, vertices=g, indices=i)
    intensity = light(scene, verts, normals, 80) * (0.76 + 0.24 * window(scene, verts, normals))
    print("visibility", np.percentile(intensity, [2, 15, 50, 85, 98]))
    values = np.uint8(np.clip(np.round(intensity * 255), 0, 255))
    values = np.pad(values, (0, (-len(values)) % 1024), constant_values=255)
    (lib / "ambient.bin").write_bytes(values.tobytes())
    (lib / "offsets.json").write_text(json.dumps(offsets))
    del obj, dirt


if __name__ == "__main__":
    main()

"""Build the segmented worker and the curled larva from two Antscan surfaces.

The local convention is X forward, Y left and Z up.  See SOURCE_NOTICE.md
for the source specimens, scan metadata and licence. Cache the full-volume
masks beside the source files, never in the runtime package.
"""

from pathlib import Path
from sys import argv

import numpy as np
import trimesh
from scipy import ndimage as ndi
from skimage.measure import marching_cubes


def volume(scan, pitch, hi, k):
    name = f"{scan}-{pitch}-{k}-v2.npy"
    if Path(name).is_file():
        return np.load(name)
    # Accumulate a fine shell in scanner coordinates. The two studies have
    # different units and sample spacings. Block reads bound peak RAM.
    m = np.memmap(
        f"scan{scan}.stl", dtype=[("n", "<3f4"), ("v", "<9f4"), ("pad", "<i2")], mode="r", offset=84
    )
    size = (np.ceil(np.array(hi) / pitch) + 12).astype(int)
    buf = np.zeros(size, dtype=bool)
    for start in range(0, len(m), 220000):
        tri = m["v"][start : start + 220000].reshape(-1, 3, 3)
        # Quantise before padding. Adding six in float32 first can round
        # points just below a voxel boundary into the neighbouring cell.
        raw = np.concatenate((tri.reshape(-1, 3), tri.mean(axis=1)))
        points = np.floor(raw / pitch).astype(np.int32) + 6
        points = points[~((points < 0) | (points >= size)).any(1)]
        buf[tuple(points.T)] = True
    shell = ndi.maximum_filter(buf, size=2 * k + 1)
    filled = ndi.binary_fill_holes(shell)
    eroded = ndi.minimum_filter(filled, size=2 * k + 1)
    np.save(name, eroded)
    return eroded


def largest(buf):
    labels, _ = ndi.label(buf)
    return labels == (np.argmax(np.bincount(labels.ravel())[1:]) + 1)


def isolate(buf, radius):
    # Separate the folded appendages without cutting into the head capsule.
    core = largest(ndi.distance_transform_edt(buf) > radius)
    return largest(buf & (ndi.distance_transform_edt(~core) <= radius + 0.5))


def unit(v):
    return v / np.linalg.norm(v)


def align(vol, center, forward, lateral, size):
    # Axes fitted to the reflection symmetry of each section, not the
    # principal axis of the curled specimen as a whole.
    y = unit(lateral)
    z = unit(np.cross(forward, y))
    basis = np.stack((np.cross(y, z), y, z), axis=1)
    bias = np.array(center) / 15 + 6 - basis @ (np.array(size) * 0.5)
    return ndi.affine_transform(vol, basis, offset=bias, output_shape=size, order=0)


def parts(scan):
    head = align(scan, [2515, 1902, 2329], [0.8, 0.5, 0], [0.632, -1, 0.779], (320, 245, 210))
    head[:, :, :46] = False
    head[:85, :, :60] = False
    yield "head", isolate(head, 8), 1.4, 8500, 600
    trunk = align(scan, [1300, 2240, 4550], [0.10, -0.24, -1], [-0.08, -1, 0.25], (284, 210, 178))
    u, v, w = np.ogrid[:284, :210, :178]
    trunk &= (u > 55) & (u < 232 + (w - 85) * 0.42) & (w > 39)
    trunk &= (abs(v - 110) < 55 + np.maximum(w - 89, 0) * 0.15) & ((w > 58) | (u > 85))
    # Smooth away the leg stumps. Live coxae attach here in the renderer.
    yield "thorax", isolate(trunk, 12), 2.0, 5600, 490
    _, y, z = np.ogrid[: scan.shape[0], : scan.shape[1], : scan.shape[2]]
    crop = scan & (z > 410) & (z < 632) & (y > 55) & (y < 248)
    for i in range(410, 632):
        if crop[:, :, i].any():
            crop[:, :, i] = largest(crop[:, :, i])
    belly = align(crop, [1923, 2292, 7887], [-0.78, 0, -0.62], [0.151, -1, -0.2157], (320, 245, 210))
    yield "gaster", isolate(belly, 15), 1.7, 6600, 550


def add_part(scene, name, buf, smooth, high, low):
    f = ndi.gaussian_filter(np.pad(buf.astype("f4"), 4), smooth)
    v, t, _, _ = marching_cubes(f, 0.5, allow_degenerate=False, gradient_direction="ascent")
    mesh = trimesh.Trimesh(v, t, process=False)
    if mesh.volume < 0:
        mesh.invert()
    # Local occlusion in the sculpted seams travels with the cuticle.
    ambient = ndi.gaussian_filter(f, 7)
    for label, n in (("near", high), ("far", low)):
        part = mesh.simplify_quadric_decimation(face_count=n)
        trimesh.smoothing.filter_taubin(part, iterations=4)
        dark = ndi.map_coordinates(ambient, part.vertices.T, order=1)
        ao = np.clip(1.04 - (dark - 0.39) * 1.55, 0.32, 1.0)
        part.visual.vertex_colors = np.tile(np.uint8(255 * ao[:, None]), (1, 3))
        part.vertices = (part.vertices - mesh.bounds.mean(0)) / mesh.extents
        part_name = name + "-" + label
        scene.add_geometry(part, node_name=part_name, geom_name=part_name)
        print(part_name, len(part.faces), "bounds", part.bounds.round(2).tolist(), flush=True)


if __name__ == "__main__":
    out = Path(argv[1])
    scene = trimesh.Scene()
    for piece in parts(volume(3315, 15, [5000, 3900, 10100], 2)):
        add_part(scene, *piece)
    larva = volume(1941, 3, [690, 950, 880], 3)
    add_part(scene, "larva", largest(larva).transpose(1, 2, 0), 1.5, 6300, 570)
    out.write_bytes(trimesh.exchange.gltf.export_glb(scene, include_normals=True))

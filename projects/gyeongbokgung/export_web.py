"""Export the packed Blender master for the gallery. See README for invocation."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import gzip
import json
import subprocess
import sys
from tempfile import NamedTemporaryFile
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from steps import royal_steps

# The film's master keeps plain steps. Carve the ones a visitor can walk up to.
royal_steps()
scene = bpy.context.scene
scene.frame_set(1)
out = Path(__file__).resolve().parent / 'realtime'
out.mkdir(exist_ok=True)
blob = bytearray()


def pack(array):
    """Store aligned streams for direct typed array views in the browser."""
    start = len(blob)
    blob.extend(array.tobytes())
    blob.extend(bytes(-len(blob) % 4))
    return start, array.size


def read(items, key, width, dtype=np.float32):
    data = np.empty(len(items) * width, dtype=dtype)
    items.foreach_get(key, data)
    return data.reshape(-1, width)


def quantize(values):
    lo = values.min(axis=0)
    scale = (values.max(axis=0) - lo) / 65535
    encoded = np.rint((values - lo) / np.where(scale == 0, 1, scale)).astype('<u2')
    # Adjacent vertices tend to share coordinates. Difference before compression.
    delta = np.diff(encoded, axis=0, prepend=np.zeros_like(encoded[:1]))
    return pack(delta.T), lo.tolist(), scale.tolist()


def geometry(mesh):
    mesh.calc_loop_triangles()
    position = quantize(read(mesh.vertices, 'co', 3))
    normal = pack(np.rint(read(mesh.vertices, 'normal', 3) * 127).astype('i1'))
    colors = read(mesh.color_attributes['Pigment'].data, 'color', 4)[:, :3]
    color = pack(np.rint(np.sqrt(colors.clip(0, 1)) * 255).astype('u1'))
    uv = None
    if mesh.uv_layers:
        # studio.flush emits separate vertices for each face, including UV seams.
        coords = np.zeros((len(mesh.vertices), 2), np.float32)
        coords[read(mesh.loops, 'vertex_index', 1, np.int32).ravel()] = read(mesh.uv_layers[0].data, 'uv', 2)
        uv = quantize(coords)
    tris = read(mesh.loop_triangles, 'vertices', 3, np.int32)
    ids = read(mesh.loop_triangles, 'material_index', 1, np.int32).ravel()
    groups = [(mesh.materials[j].name, int(n * 3)) for j, n in enumerate(np.bincount(ids)) if n]
    indices = tris[np.argsort(ids, kind='stable')].ravel()
    delta = pack(np.diff(indices, prepend=np.int32(0)))
    return position, normal, color, uv, delta, groups


def matrix(obj):
    return list(np.asarray(obj.matrix_world, dtype=float).T.ravel())


meshes, objects, moving, views = {}, [], [], []
for obj in scene.objects:
    if obj.type != 'MESH':
        continue
    group = int(obj.users_collection[0].name[:2])
    if obj.data.name not in meshes:
        meshes[obj.data.name] = geometry(obj.data)
    if obj.get('Layer'):
        views.append(obj)
    animated = group in (4, 8) or (group == 10 and obj.animation_data)
    objects.append([obj.name, obj.data.name, group, matrix(obj), len(moving) if animated else -1])
    if animated:
        moving.append(obj)

frames = []
transforms = np.empty((1440, len(moving), 16), dtype='<f4')
for frame in range(1440):
    scene.frame_set(frame + 1)
    frames.append([matrix(scene.camera), scene.camera.data.lens, [o.name for o in views if not o.hide_render]])
    transforms[frame] = np.array([o.matrix_world for o in moving], dtype=np.float32).transpose(0, 2, 1).reshape(-1, 16)

# Pack each object's contiguous active frames only. Many officials stand still.
tracks = []
for track in transforms.transpose(1, 0, 2):
    changes = np.flatnonzero(np.any(track[1:] != track[:-1], axis=1))
    a, b = (int(changes[0]), int(changes[-1]) + 2) if changes.size else (0, 1)
    tracks.append([a, pack(track[a:b])])
manifest = dict(objects=objects, meshes=meshes, camera=frames, tracks=tracks)
header = json.dumps(manifest, separators=(',', ':'), ensure_ascii=False).encode()
header += b' ' * (-len(header) % 4)
with gzip.GzipFile(out / 'palace.bin', 'wb', compresslevel=6, mtime=0) as dest:
    dest.write(len(header).to_bytes(4, 'little'))
    dest.write(header)
    dest.write(blob)

# Keep the master's box-projected materials independent of the painted UV atlases.
detail = {
    'rock_face_03_diff_2k.jpg': ('stone', 1024),
    'wood_table_001_diff_2k.jpg': ('pine', 768),
    'Woven yarns': ('weave', 512),
}
for image in bpy.data.images:
    if not image.packed_file:
        continue
    if image.name in detail:
        key, width = detail[image.name]
    elif image.name.endswith(('.png', '.jpg')):
        key = Path(image.name).stem
        width = min(image.size[0], 2048 if key in ('summit','grove','north','screen','village','granite','west') else 1280)
    else:
        continue
    with NamedTemporaryFile(suffix=Path(image.name).suffix) as source:
        source.write(image.packed_file.data)
        source.flush()
        subprocess.run(['cwebp', '-quiet', '-q', '88', '-resize', str(width), '0',
                        '-o', str(out / (key + '.webp')), source.name], check=True)
print('Exported', len(objects), 'objects and', len(frames), 'camera frames')

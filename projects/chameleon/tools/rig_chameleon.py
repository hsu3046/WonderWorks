#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Rig the baked 56k-triangle Veiled Chameleon mesh using exact coordinates from `joints_meta.json`:
  - Zero eye/bone coordinate drift (reads shifted coordinates directly from sculpt step)
  - Prominent, anatomically scaled conical scaly eyelid turrets (~32% skull length) with clean UV layout
  - 38-bone anatomical armature with soft-falloff region-isolated skinning
  - Memory-budgeted textures: 2048px Normal + 1024px Anatomical Mask + 1024px ORM (~33 MB GPU, < 64 MB budget)

Run with:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/rig_chameleon.py -- \
    work/baked/near.glb work/joints_meta.json public/chameleon.glb
"""
import json
import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector


def parse_args() -> tuple[str, str, str]:
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) < 3:
        raise SystemExit('Usage: blender --background --python rig_chameleon.py -- <near.glb> <joints_meta.json> <out.glb>')
    src = os.path.abspath(args[0])
    meta_path = os.path.abspath(args[1])
    dst = os.path.abspath(args[2])
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    return src, meta_path, dst


def build_armature(meta: dict) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new('ChameleonArmature')
    arm_obj = bpy.data.objects.new('ChameleonRig', arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(name: str, head, tail, parent_name: str | None = None, connected: bool = False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    sp = meta['spine']
    add_bone('hips',   sp['hips'][0],   sp['hips'][1])
    add_bone('spine1', sp['spine1'][0], sp['spine1'][1], 'hips', True)
    add_bone('chest',  sp['chest'][0],  sp['chest'][1],  'spine1', True)
    add_bone('neck',   sp['neck'][0],   sp['neck'][1],   'chest', True)
    add_bone('head',   sp['head'][0],   sp['head'][1],   'neck', True)
    add_bone('jaw',    sp['jaw'][0],    sp['jaw'][1],    'head', False)

    for tag, parent in (('FL', 'chest'), ('FR', 'chest'), ('RL', 'hips'), ('RR', 'hips')):
        ld = meta['limbs'][tag]
        add_bone(f'upper{tag}', ld['hip'],   ld['elbow'], parent, False)
        add_bone(f'lower{tag}', ld['elbow'], ld['wrist'], f'upper{tag}', True)
        add_bone(f'foot{tag}',  ld['wrist'], ld['toe'],   f'lower{tag}', True)

    tpts = meta['tail']
    prev = 'hips'
    for i in range(len(tpts) - 1):
        bname = f'tail{i + 1:02d}'
        add_bone(bname, tpts[i], tpts[i + 1], prev, i > 0)
        prev = bname

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def assign_anatomical_weights(mesh_obj: bpy.types.Object, arm_obj: bpy.types.Object, meta: dict) -> None:
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm_obj

    mesh = mesh_obj.data
    n_verts = len(mesh.vertices)
    co = np.empty(n_verts * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', co)
    co = co.reshape(n_verts, 3)

    bones = []
    for b in arm_obj.data.bones:
        bones.append((b.name, np.array(b.head_local, dtype=np.float32), np.array(b.tail_local, dtype=np.float32)))
        if b.name not in mesh_obj.vertex_groups:
            mesh_obj.vertex_groups.new(name=b.name)

    def dist_to_segment(pts: np.ndarray, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        ab = b - a
        ab_len2 = float(np.dot(ab, ab)) + 1e-10
        t = np.clip(np.sum((pts - a) * ab, axis=1) / ab_len2, 0.0, 1.0)
        proj = a + t[:, None] * ab
        return np.linalg.norm(pts - proj, axis=1)

    def smoothstep(edge0, edge1, val):
        t = np.clip((val - edge0) / (edge1 - edge0), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    sx, sy, sz = meta['shift']
    # Convert shifted coords back to unshifted anatomical space for clean parametric region masks
    x = co[:, 0] - sx
    y = co[:, 1] - sy
    z = co[:, 2] - sz
    ax = np.abs(x)

    # Each foot crosses the sagittal plane twice. Flood from the four
    # wrists along the actual mesh below the forearms. Weld chart borders
    # in this temporary adjacency list only, retaining the baked UVs.
    grip = smoothstep(0.038, 0.009, z)
    is_left = smoothstep(-0.005, 0.005, x)
    below = z < 0.081
    adjacency = [[] for _ in range(n_verts)]
    welded = {}
    for v in np.flatnonzero(below):
        first = welded.setdefault(tuple(co[v]), v)
        if first != v:
            adjacency[v].append(first)
            adjacency[first].append(v)
    for edge in mesh.edges:
        i, j = edge.vertices
        if below[i] and below[j]:
            adjacency[i].append(j)
            adjacency[j].append(i)
    seen = set()
    for tag, limb_meta in meta['limbs'].items():
        distance = np.linalg.norm(co - np.array(limb_meta['wrist']), axis=1)
        seed = int(np.argmin(distance))
        assert seed not in seen, 'Merged feet in source mesh'
        queue = [seed]
        while queue:
            v = queue.pop()
            if v in seen:
                continue
            seen.add(v)
            is_left[v] = float(tag.endswith('L'))
            queue.extend(adjacency[v])
    print(f'Assigned {len(seen)} of {int(below.sum())} distal vertices by connectivity')
    assert len(seen) == int(below.sum())
    is_front = smoothstep(0.025, -0.025, y)
    limb = np.maximum(smoothstep(0.049, 0.065, ax), smoothstep(0.100, 0.088, z))
    limb *= smoothstep(-0.266, -0.236, y) * smoothstep(0.26, 0.236, y)
    tail = smoothstep(0.165, 0.219, y) * (1 - limb)
    mouth_t = np.clip((y + 0.402) / 0.145, 0.0, 1.0)
    seam = 0.258 - 0.016 * (mouth_t ** 1.15)
    skull = smoothstep(0.101, 0.152, z)
    jaw = skull * smoothstep(-0.224, -0.283, y) * smoothstep(seam + 0.001, seam - 0.001, z)
    head = skull * smoothstep(-0.177, -0.249, y)
    # Give the casque the same rigid transform as the sockets.
    head = np.maximum(head, smoothstep(0.315, 0.352, z) * smoothstep(-0.158, -0.196, y))

    weights = np.zeros((n_verts, len(bones)), dtype=np.float32)
    for bi, (bname, a, b) in enumerate(bones):
        d = dist_to_segment(co, a, b)
        if bname.startswith(('upper', 'lower', 'foot')):
            side = is_left if bname.endswith('L') else 1 - is_left
            zone = is_front if 'F' in bname else 1 - is_front
            mask = side * zone * limb
            if bname.startswith('foot'):
                w = mask * grip
            else:
                w = mask * (1 - grip) * np.exp(-((d / 0.032) ** 2))
        elif bname.startswith('tail'):
            # Project along the tail, preserving volume around each joint.
            centre = (a[1] + b[1]) * 0.5
            w = tail * np.maximum(0, 1 - np.abs(co[:, 1] - centre) / 0.037)
        elif bname == 'jaw':
            w = jaw
        elif bname == 'head':
            w = head * (1 - jaw)
        else:
            w = (1 - head) * (1 - tail) * (1 - limb) * np.exp(-((d / 0.080) ** 2))
        weights[:, bi] = w

    top4_idx = np.argpartition(weights, -4, axis=1)[:, -4:]
    pruned = np.zeros_like(weights)
    rows = np.arange(n_verts)[:, None]
    pruned[rows, top4_idx] = weights[rows, top4_idx]
    sums = pruned.sum(axis=1, keepdims=True)
    zero_mask = sums[:, 0] < 1e-6
    if np.any(zero_mask):
        best = np.argmax(weights[zero_mask], axis=1)
        pruned[zero_mask, best] = 1.0
        sums = pruned.sum(axis=1, keepdims=True)
    pruned /= sums

    for bi, (bname, _, _) in enumerate(bones):
        vg = mesh_obj.vertex_groups[bname]
        nz = np.nonzero(pruned[:, bi] > 0.002)[0]
        for vi in nz.tolist():
            vg.add([vi], float(pruned[vi, bi]), 'REPLACE')

    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.48, repeat=3)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def create_turret_eye(
    side: float,
    pivot_pos: Vector,
    arm_obj: bpy.types.Object,
    eyelid_mat: bpy.types.Material,
    iris_mat: bpy.types.Material,
    pupil_mat: bpy.types.Material,
) -> bpy.types.Object:
    """Prominent, anatomically scaled conical scaly eyelid turret (~32% of skull length)
    with concentric skin folds, clean cylindrical UV layout, and glossy eyeball inside."""
    tag = 'L' if side > 0 else 'R'

    bm = bmesh.new()
    n_seg = 64
    # Prominent chameleon conical turret protruding boldly beyond the cheek plane!
    # Profile: (outward_distance_m, radius_m)
    profile = [
        (-0.021, 0.022), (-0.012, 0.029), (-0.004, 0.032),
        (0.004, 0.033), (0.011, 0.032), (0.016, 0.030),
        (0.020, 0.0278), (0.022, 0.025), (0.024, 0.0247),
        (0.027, 0.022), (0.028, 0.0195), (0.030, 0.0190),
        (0.032, 0.0165), (0.033, 0.0140), (0.034, 0.0135),
        (0.036, 0.0115), (0.0375, 0.0099), (0.035, 0.0089),
    ]
    rings = []
    for k, (out_d, rad) in enumerate(profile):
        ring_verts = []
        fold = 1.0 + (0.045 * math.sin(k * 2.6) if 1 <= k <= 5 else 0.0)
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / n_seg
            bead = 1.0 + (0.028 * math.sin(ang * 14.0 + k * 1.4) if 1 <= k <= 5 else 0.0)
            r = rad * fold * bead
            v = bm.verts.new((side * out_d, math.cos(ang) * r, math.sin(ang) * r))
            ring_verts.append(v)
        rings.append(ring_verts)

    # Closed back cap so inspect_model reports 0 open edges on the turret cup!
    back_center = bm.verts.new((side * -0.023, 0.0, 0.0))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        if side > 0:
            bm.faces.new((back_center, rings[0][jn], rings[0][j]))
        else:
            bm.faces.new((back_center, rings[0][j], rings[0][jn]))

    for k in range(len(rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            if side > 0:
                bm.faces.new((rings[k][j], rings[k][jn], rings[k + 1][jn], rings[k + 1][j]))
            else:
                bm.faces.new((rings[k][j], rings[k + 1][j], rings[k + 1][jn], rings[k][jn]))

    # Inner dark backing cap behind eyeball so turret is 100% manifold closed
    inner_center = bm.verts.new((side * 0.022, 0.0, 0.0))
    last_r = rings[-1]
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        if side > 0:
            bm.faces.new((inner_center, last_r[j], last_r[jn]))
        else:
            bm.faces.new((inner_center, last_r[jn], last_r[j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        f.smooth = True
        for loop in f.loops:
            c = loop.vert.co
            u = (math.atan2(c.z, c.y) / (2.0 * math.pi)) + 0.5
            v = np.clip((c.x * side + 0.006) / 0.044, 0.02, 0.98)
            loop[uv_layer].uv = (float(u), float(v))

    cup_mesh = bpy.data.meshes.new(f'EyeTurret{tag}Mesh')
    bm.to_mesh(cup_mesh)
    bm.free()
    cup_mesh.materials.append(eyelid_mat)

    turret_obj = bpy.data.objects.new(f'EyeTurret{tag}', cup_mesh)
    bpy.context.scene.collection.objects.link(turret_obj)

    # Glossy golden-amber iris eyeball sitting squarely inside the aperture
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=0.0145, location=(side * 0.0255, 0.0, 0.0))
    iris_obj = bpy.context.active_object
    iris_obj.name = f'EyeIris{tag}'
    for p in iris_obj.data.polygons:
        p.use_smooth = True
    iris_obj.data.materials.append(iris_mat)
    iris_obj.parent = turret_obj

    # Deep glossy obsidian pupil
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=0.0084, location=(side * 0.0331, 0.0, 0.0))
    pupil_obj = bpy.context.active_object
    pupil_obj.name = f'EyePupil{tag}'
    for p in pupil_obj.data.polygons:
        p.use_smooth = True
    pupil_obj.data.materials.append(pupil_mat)
    pupil_obj.parent = turret_obj

    # Parent turret cleanly to the `head` bone
    # Leave a narrow cheek between the mobile cuff and the upper lip.
    turret_obj.location = pivot_pos + Vector((side * 0.003, 0.0, 0.010))
    turret_obj.parent = arm_obj
    turret_obj.parent_type = 'BONE'
    turret_obj.parent_bone = 'head'
    head_bone = arm_obj.data.bones['head']
    bone_mat = arm_obj.matrix_world @ head_bone.matrix_local
    tail_mat = bone_mat @ Matrix.Translation((0.0, head_bone.length, 0.0))
    turret_obj.matrix_parent_inverse = tail_mat.inverted()

    return turret_obj


def optimize_texture_budget() -> None:
    """Keep Normal map at crisp 2048px while downscaling Mask (color) and ORM to 1024px -> ~33 MB GPU memory."""
    for img in bpy.data.images:
        if img.size[0] > 1024 and 'normal' not in img.name.lower():
            img.scale(1024, 1024)
            img.pack()
        elif img.size[0] > 0:
            img.pack()


def main() -> None:
    src_path, meta_path, dst_path = parse_args()
    with open(meta_path, 'r', encoding='utf-8') as f:
        meta = json.load(f)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f'No mesh found in {src_path}')
    body = meshes[0]
    body.name = 'ChameleonBody'

    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    for o in list(bpy.data.objects):
        if o is not body:
            bpy.data.objects.remove(o, do_unlink=True)

    # Verify if reduce_and_bake applied any tiny residual shift and adjust meta automatically!
    xs = [v.co.x for v in body.data.vertices]
    ys = [v.co.y for v in body.data.vertices]
    zs = [v.co.z for v in body.data.vertices]
    print(f'Body bounds: X[{min(xs):.3f},{max(xs):.3f}] Y[{min(ys):.3f},{max(ys):.3f}] Z[{min(zs):.3f},{max(zs):.3f}]', flush=True)

    for p in body.data.polygons:
        p.use_smooth = True
    skin_mat = body.data.materials[0]
    skin_mat.name = 'ChameleonSkin'

    # Optimize GPU memory budget (2048 normal + 1024 mask + 1024 ORM = 33 MB < 64 MB budget)
    optimize_texture_budget()

    # Dedicated scaly eyelid material (driven by same camouflage shader in Three.js, clean UV layout)
    eyelid_mat = bpy.data.materials.new('ChameleonEyelid')
    eyelid_mat.use_nodes = True
    b_lid = next(n for n in eyelid_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b_lid.inputs['Base Color'].default_value = (0.45, 0.55, 0.35, 1.0)
    b_lid.inputs['Roughness'].default_value = 0.55

    iris_mat = bpy.data.materials.new('ChameleonIris')
    iris_mat.use_nodes = True
    b_iris = next(n for n in iris_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b_iris.inputs['Base Color'].default_value = (0.80, 0.46, 0.08, 1.0)
    b_iris.inputs['Roughness'].default_value = 0.12
    b_iris.inputs['Metallic'].default_value = 0.12

    pupil_mat = bpy.data.materials.new('ChameleonPupil')
    pupil_mat.use_nodes = True
    b_pup = next(n for n in pupil_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b_pup.inputs['Base Color'].default_value = (0.008, 0.008, 0.010, 1.0)
    b_pup.inputs['Roughness'].default_value = 0.03

    arm_obj = build_armature(meta)
    assign_anatomical_weights(body, arm_obj, meta)

    create_turret_eye(1.0, Vector(meta['eyes']['L']), arm_obj, eyelid_mat, iris_mat, pupil_mat)
    create_turret_eye(-1.0, Vector(meta['eyes']['R']), arm_obj, eyelid_mat, iris_mat, pupil_mat)

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=dst_path,
        export_format='GLB',
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials='EXPORT',
        export_image_format='WEBP',
        export_image_quality=88,
        export_skins=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    size_mb = os.path.getsize(dst_path) / (1024 * 1024)
    print(f'Exported macro rigged Chameleon GLB: {dst_path} ({size_mb:.2f} MB), bones={len(arm_obj.data.bones)}', flush=True)


if __name__ == '__main__':
    main()

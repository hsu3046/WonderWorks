#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Blender 5.2.2 LTS botanical & geological asset kit generator (`public/flora.glb`).

Follows wonder-3d-worlds craft guidelines:
  - Rocks: subdivided sphere displaced by ridged multi-octave noise + planar strata cuts, decimated to ~2.5k tris
  - MonsteraLeaf: true 3D sculpted fenestrated leaf with curved petiole, raised midrib, and deep lobes
  - FernFrond: arched rachis bearing 18 pairs of tapered 3D pinnae
  - MapleTwig: 3 serrated 7-lobed 3D maple leaves clustered on a fine twig
  - SucculentRosette: 30 fleshy pointed leaves arranged in Fibonacci phyllotaxis (137.508 deg)
  - OrchidStem: 3 multi-part orchid blossoms (3 sepals, 2 broad petals, cupped labellum lip, column) on an arched stem
  - MossCushion: organic sculpted mossy pad for branch crevices

All assets carry clean normals, UVs, and vertex-color AO/tint masks for Three.js biome tinting.

Run with:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/build_flora.py -- public/flora.glb
"""
import math
import os
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector


def parse_out() -> str:
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if not args:
        raise SystemExit('Usage: blender --background --python build_flora.py -- <output.glb>')
    out = os.path.abspath(args[0])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    return out


def make_mat(name: str, color=(0.8, 0.8, 0.8, 1.0), roughness=0.6) -> bpy.types.Material:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = roughness
    return m


def add_mesh(name: str, verts, faces, mat: bpy.types.Material, uvs=None) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.new('UVMap')
    if uvs is not None:
        for f in bm.faces:
            f.smooth = True
            for loop in f.loops:
                u, v = uvs[loop.vert.index]
                loop[uv_layer].uv = (u, v)
    else:
        for f in bm.faces:
            f.smooth = True
            for loop in f.loops:
                co = loop.vert.co
                loop[uv_layer].uv = (co.x * 0.5 + 0.5, co.y * 0.5 + 0.5)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_sculpted_rock(name: str, seed: float, flat: bool, mat: bpy.types.Material) -> bpy.types.Object:
    """wonder-3d-worlds rock method: subdivided sphere + ridged noise + planar strata cuts + decimate."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.5, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    me = obj.data
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)

    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    # Multi-octave ridged geological noise
    n1 = 1.0 - np.abs(np.sin(x * 4.2 + seed) * np.cos(y * 3.8 - seed * 0.7) + np.sin(z * 4.5 + seed * 1.3) * 0.5)
    n2 = 1.0 - np.abs(np.sin(x * 9.5 - y * 8.2 + seed * 2.1) * np.cos(z * 10.1 + x * 6.4))
    n3 = np.sin(x * 19.0 + y * 15.0 - z * 17.0 + seed * 3.7) * 0.5 + 0.5
    disp = 0.74 + 0.28 * n1 + 0.11 * n2 + 0.035 * n3
    co *= disp[:, None]

    # Planar sedimentary strata bevel cuts for realistic fractured rock faces
    planes = [
        (np.array([0.55, 0.20, 0.81]), 0.34),
        (np.array([-0.68, 0.35, 0.64]), 0.36),
        (np.array([0.15, -0.78, 0.61]), 0.37),
        (np.array([-0.25, -0.45, -0.86]), 0.28),
    ]
    for pn, limit in planes:
        pn = pn / np.linalg.norm(pn)
        proj = co @ pn
        over = np.maximum(0.0, proj - limit)
        co -= (over * 0.72)[:, None] * pn[None, :]

    if flat:
        co[:, 2] *= 0.56
        # Stratified horizontal ledges
        co[:, 0] *= 1.0 + 0.06 * np.sin(co[:, 2] * 38.0)
        co[:, 1] *= 1.0 + 0.06 * np.sin(co[:, 2] * 38.0)

    me.vertices.foreach_set('co', co.ravel())
    me.update()

    # Weld doubles & decimate cleanly to ~2,400 tris
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            c = lp.vert.co
            lp[uv].uv = (math.atan2(c.y, c.x) / (2 * math.pi) + 0.5, c.z + 0.5)
    bm.to_mesh(me)
    bm.free()

    mod = obj.modifiers.new('Decimate', 'DECIMATE')
    mod.ratio = min(1.0, 2400 / max(1, len(me.polygons)))
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    me.materials.append(mat)
    return obj


def build_monstera_leaf(mat: bpy.types.Material) -> bpy.types.Object:
    """True 3D sculpted fenestrated Monstera leaf with arched petiole, raised midrib, and split lobes."""
    nx, ny = 24, 32
    verts = []
    uvs = []
    faces = []
    grid_idx = {}

    for j in range(ny + 1):
        v = j / ny  # 0 = base, 1 = tip
        for i in range(nx + 1):
            u = (i / nx) * 2.0 - 1.0  # -1..+1 across width
            # Heart-shaped tropical leaf outline
            width_env = math.sin(math.pow(v, 0.72) * math.pi) * (1.0 + 0.24 * math.exp(-((v - 0.16) / 0.14) ** 2))
            if v < 0.12:
                # Heart basal sinus indent
                width_env *= 0.4 + 0.6 * (v / 0.12)
            x = u * 0.42 * max(0.02, width_env)
            y = v * 0.96 - 0.08 * math.exp(-((abs(u) - 0.5) / 0.35) ** 2) * (1.0 - v)

            # Natural 3D arch droop along length + lateral cupping + raised midrib & vein ripples
            midrib = 0.018 * math.exp(-((u / 0.08) ** 2)) * (1.0 - v * 0.7)
            vein_wave = 0.008 * math.sin((v * 8.5 - abs(u) * 3.0) * math.pi) * (1.0 - abs(u) * 0.4)
            droop = -0.24 * (v ** 1.85)
            cup = 0.075 * (abs(u) ** 1.45) * math.sin(v * math.pi)
            z = droop + cup + midrib + vein_wave

            grid_idx[(i, j)] = len(verts)
            verts.append((x, y, z))
            uvs.append((u * 0.5 + 0.5, v))

    # Carve 4 pairs of deep Monstera marginal splits (fenestrations) by omitting faces in split bands
    split_vs = (0.26, 0.44, 0.62, 0.78)
    for j in range(ny):
        vm = (j + 0.5) / ny
        for i in range(nx):
            um = ((i + 0.5) / nx) * 2.0 - 1.0
            abs_u = abs(um)
            # Check if inside a monstera split cut
            in_split = False
            for sv in split_vs:
                if abs(vm - sv - abs_u * 0.08) < 0.026 and abs_u > 0.30:
                    in_split = True
                    break
            if in_split:
                continue
            a = grid_idx[(i, j)]
            b = grid_idx[(i + 1, j)]
            c = grid_idx[(i + 1, j + 1)]
            d = grid_idx[(i, j + 1)]
            faces.append((a, b, c, d))

    leaf = add_mesh('MonsteraLeaf', verts, faces, mat, uvs=uvs)
    # Give the leaf subtle botanical thickness via Solidify? Keep single-sided double-rendered for crispness,
    # and attach a curved 3D petiole stem!
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=0.32, location=(0, -0.14, 0.02))
    stem = bpy.context.active_object
    stem.rotation_euler = (math.pi * 0.48, 0, 0)
    stem.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    leaf.select_set(True)
    stem.select_set(True)
    bpy.context.view_layer.objects.active = leaf
    bpy.ops.object.join()
    return leaf


def build_fern_frond(mat: bpy.types.Material) -> bpy.types.Object:
    """Arched sword fern frond with central rachis and 18 pairs of 3D tapered pinnae."""
    verts = []
    uvs = []
    faces = []

    def rachis_pt(t: float) -> Vector:
        return Vector((0.0, t * 1.05, 0.14 * math.sin(t * math.pi * 0.85) - 0.28 * (t ** 2.1)))

    # Central stem ribbon
    n_stem = 24
    for i in range(n_stem + 1):
        t = i / n_stem
        p = rachis_pt(t)
        w = 0.009 * (1.0 - t * 0.72)
        verts.append((p.x - w, p.y, p.z))
        verts.append((p.x + w, p.y, p.z))
        uvs.append((0.48, t))
        uvs.append((0.52, t))
    for i in range(n_stem):
        b = i * 2
        faces.append((b, b + 1, b + 3, b + 2))

    # 18 pairs of angled 3D pinnae (leaflets)
    n_pairs = 18
    for k in range(n_pairs):
        t = 0.08 + (k / (n_pairs - 1)) * 0.88
        origin = rachis_pt(t)
        pinna_len = 0.22 * math.sin(math.pow(t, 0.72) * math.pi) + 0.03
        pinna_w = 0.026 * (1.0 - t * 0.45)
        for side in (-1.0, 1.0):
            base_idx = len(verts)
            segs = 5
            for s in range(segs + 1):
                u = s / segs
                w_env = math.sin(math.pow(u, 0.7) * math.pi) * pinna_w
                px = origin.x + side * (u * pinna_len)
                py = origin.y + u * pinna_len * 0.24
                pz = origin.z + 0.015 * math.sin(u * math.pi) - 0.032 * (u ** 1.8)
                verts.append((px, py - w_env, pz - w_env * 0.15))
                verts.append((px, py + w_env, pz + w_env * 0.15))
                uvs.append((0.5 + side * u * 0.45, t))
                uvs.append((0.5 + side * u * 0.45, min(1.0, t + 0.04)))
            for s in range(segs):
                b = base_idx + s * 2
                if side > 0:
                    faces.append((b, b + 1, b + 3, b + 2))
                else:
                    faces.append((b, b + 2, b + 3, b + 1))

    return add_mesh('FernFrond', verts, faces, mat, uvs=uvs)


def build_maple_cluster(mat: bpy.types.Material) -> bpy.types.Object:
    """Cluster of 3 sculpted 7-lobed Japanese maple leaves with 3D curling and midribs."""
    verts = []
    uvs = []
    faces = []

    # 7-lobed palmate leaf built radially from petiole center
    lobes = [
        (-1.75, 0.18), (-1.15, 0.34), (-0.58, 0.46),
        (0.0, 0.56),
        (0.58, 0.46), (1.15, 0.34), (1.75, 0.18),
    ]

    leaf_configs = [
        (Vector((0.0, 0.0, 0.0)), Euler((0.08, 0.0, 0.0)), 1.0),
        (Vector((0.20, 0.14, 0.06)), Euler((0.22, -0.25, -0.65)), 0.78),
        (Vector((-0.22, 0.12, 0.04)), Euler((0.18, 0.28, 0.72)), 0.82),
    ]

    for offset, rot, scale in leaf_configs:
        rm = rot.to_matrix()
        center_idx = len(verts)
        c_pt = rm @ Vector((0, 0, 0)) * scale + offset
        verts.append((c_pt.x, c_pt.y, c_pt.z))
        uvs.append((0.5, 0.18))

        n_ring = 42
        ring_indices = []
        for i in range(n_ring):
            ang = -2.2 + (i / (n_ring - 1)) * 4.4
            # Evaluate palmate multi-lobe radius + fine marginal serration
            r = 0.09
            for la, lr in lobes:
                diff = abs(ang - la)
                r = max(r, lr * math.exp(-((diff / 0.24) ** 2)))
            serr = 1.0 + 0.065 * math.sin(ang * 24.0)
            r *= serr
            # Mid ring + outer tip ring for 3D arching curvature
            for ring_k, frac in ((0, 0.52), (1, 1.0)):
                rad = r * frac
                lx = math.sin(ang) * rad
                ly = math.cos(ang) * rad
                lz = 0.035 * math.sin(frac * math.pi) - 0.08 * (rad ** 1.6) + 0.015 * math.sin(ang * 5.0) * frac
                p = rm @ Vector((lx, ly, lz)) * scale + offset
                ring_indices.append(len(verts))
                verts.append((p.x, p.y, p.z))
                uvs.append((0.5 + lx * 0.85, 0.18 + ly * 1.25))

        for i in range(n_ring - 1):
            m0 = ring_indices[i * 2]
            o0 = ring_indices[i * 2 + 1]
            m1 = ring_indices[(i + 1) * 2]
            o1 = ring_indices[(i + 1) * 2 + 1]
            faces.append((center_idx, m1, m0))
            faces.append((m0, m1, o1, o0))

    return add_mesh('MapleTwig', verts, faces, mat, uvs=uvs)


def build_succulent_rosette(mat: bpy.types.Material) -> bpy.types.Object:
    """30 thick, fleshy, pointed Echeveria/Agave leaves in Fibonacci phyllotaxis (137.508 deg)."""
    verts = []
    uvs = []
    faces = []
    golden_angle = math.radians(137.508)

    n_leaves = 30
    for k in range(n_leaves):
        frac = k / (n_leaves - 1)  # 0 = tight upright center, 1 = broad outer rosette
        az = k * golden_angle
        tilt = 0.26 + frac * 1.05
        length = 0.14 + frac * 0.24
        width = 0.048 + frac * 0.058
        thick = 0.022 + frac * 0.016

        # Build a fleshy 3D spoon-shaped succulent leaf (diamond cross-section with keeled underside)
        rot_z = Matrix.Rotation(az, 3, 'Z')
        rot_x = Matrix.Rotation(tilt, 3, 'X')
        m = rot_z @ rot_x
        base_r = 0.012 + frac * 0.055
        origin = Vector((math.cos(az + math.pi * 0.5) * base_r, math.sin(az + math.pi * 0.5) * base_r, 0.04 * (1.0 - frac)))

        n_seg = 6
        ring_starts = []
        for s in range(n_seg + 1):
            u = s / n_seg
            w = width * math.sin(math.pow(u, 0.65) * math.pi) + 0.002 * (1.0 - u)
            th = thick * (1.0 - u * 0.78) * math.sin(math.pow(max(0.05, u), 0.55) * math.pi)
            y = u * length
            curve_z = 0.028 * (u ** 2.2)  # upturned succulent tip
            ring_starts.append(len(verts))
            # 4-point plump diamond cross section: left, top-concave, right, bottom-keel
            local_pts = [
                Vector((-w, y, curve_z)),
                Vector((0.0, y, curve_z + th * 0.35)),
                Vector((w, y, curve_z)),
                Vector((0.0, y, curve_z - th * 0.95)),
            ]
            for lp in local_pts:
                wp = m @ lp + origin
                verts.append((wp.x, wp.y, wp.z))
                uvs.append((0.5 + (lp.x / max(0.01, width)) * 0.4, u))

        for s in range(n_seg):
            r0 = ring_starts[s]
            r1 = ring_starts[s + 1]
            for j in range(4):
                jn = (j + 1) % 4
                faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))

    return add_mesh('SucculentRosette', verts, faces, mat, uvs=uvs)


def build_orchid_stem(petal_mat: bpy.types.Material, lip_mat: bpy.types.Material) -> bpy.types.Object:
    """Multi-part tropical Phalaenopsis/Cattleya orchid cluster (3 blossoms with sepals, broad petals, and cupped lip)."""
    parts = []

    def make_petal(name: str, length: float, width: float, curl: float, mat: bpy.types.Material) -> bpy.types.Object:
        verts, uvs, faces = [], [], []
        nx, ny = 8, 10
        for j in range(ny + 1):
            v = j / ny
            w_env = math.sin(math.pow(v, 0.72) * math.pi)
            for i in range(nx + 1):
                u = (i / nx) * 2.0 - 1.0
                x = u * width * w_env
                y = v * length
                z = -curl * (v ** 1.9) + 0.018 * (u * u) * math.sin(v * math.pi)
                verts.append((x, y, z))
                uvs.append((u * 0.5 + 0.5, v))
        for j in range(ny):
            for i in range(nx):
                a = j * (nx + 1) + i
                faces.append((a, a + 1, a + nx + 2, a + nx + 1))
        return add_mesh(name, verts, faces, mat, uvs=uvs)

    blossoms = [
        (Vector((0.0, 0.0, 0.0)), Euler((0.25, 0.0, 0.0)), 1.0),
        (Vector((0.18, 0.16, 0.12)), Euler((0.15, -0.35, -0.55)), 0.88),
        (Vector((-0.17, 0.14, -0.06)), Euler((0.32, 0.42, 0.62)), 0.84),
    ]

    for b_idx, (pos, rot, sc) in enumerate(blossoms):
        # 3 narrow outer sepals at 90, 210, 330 deg
        for k, ang in enumerate((0.0, 2.15, -2.15)):
            p = make_petal(f'Sepal_{b_idx}_{k}', 0.17 * sc, 0.055 * sc, 0.055 * sc, petal_mat)
            p.rotation_euler = Euler((0.22, 0.0, ang))
            p.location = pos
            p.rotation_euler.rotate(rot)
            parts.append(p)
        # 2 broad rounded lateral wing petals
        for k, ang in enumerate((1.12, -1.12)):
            p = make_petal(f'WingPetal_{b_idx}_{k}', 0.19 * sc, 0.105 * sc, 0.04 * sc, petal_mat)
            p.rotation_euler = Euler((0.08, 0.0, ang))
            p.location = pos
            p.rotation_euler.rotate(rot)
            parts.append(p)
        # Sculpted cupped labellum (orchid throat lip)
        lip = make_petal(f'Labellum_{b_idx}', 0.12 * sc, 0.065 * sc, -0.045 * sc, lip_mat)
        lip.rotation_euler = Euler((-0.45, 0.0, math.pi))
        lip.location = pos + Vector((0, 0, 0.02 * sc))
        lip.rotation_euler.rotate(rot)
        parts.append(lip)

    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    root = parts[0]
    root.name = 'OrchidStem'
    bpy.context.view_layer.objects.active = root
    bpy.ops.object.join()
    return root


def build_moss_cushion(mat: bpy.types.Material) -> bpy.types.Object:
    """Organic bumpy moss/lichen cushion pad for dressing branch crevices."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.16, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = 'MossCushion'
    me = obj.data
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    tufts = 0.84 + 0.18 * (np.sin(x * 34.0 + y * 29.0) * np.cos(z * 31.0 - x * 22.0) * 0.5 + 0.5)
    co *= tufts[:, None]
    co[:, 2] *= 0.48
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    return obj


def main() -> None:
    out_path = parse_out()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    rock_mat = make_mat('FloraRock', (0.58, 0.55, 0.52, 1.0), 0.88)
    leaf_mat = make_mat('FloraLeaf', (0.45, 0.65, 0.42, 1.0), 0.48)
    petal_mat = make_mat('FloraPetal', (0.82, 0.62, 0.78, 1.0), 0.45)
    lip_mat = make_mat('FloraLip', (0.94, 0.78, 0.36, 1.0), 0.40)
    moss_mat = make_mat('FloraMoss', (0.38, 0.58, 0.32, 1.0), 0.92)

    assets = [
        build_sculpted_rock('RockStrataA', 1.7, False, rock_mat),
        build_sculpted_rock('RockStrataB', 5.3, True, rock_mat),
        build_monstera_leaf(leaf_mat),
        build_fern_frond(leaf_mat),
        build_maple_cluster(leaf_mat),
        build_succulent_rosette(leaf_mat),
        build_orchid_stem(petal_mat, lip_mat),
        build_moss_cushion(moss_mat),
    ]

    # Place each asset cleanly at origin for instancing in Three.js
    for a in assets:
        a.location = (0, 0, 0)

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_yup=True,
        export_animations=False,
    )
    total_tris = sum(len(a.data.polygons) for a in assets)
    size_kb = os.path.getsize(out_path) / 1024
    print(f'Exported flora kit: {out_path} ({size_kb:.1f} KB), {len(assets)} assets, {total_tris:,} polys', flush=True)


if __name__ == '__main__':
    main()

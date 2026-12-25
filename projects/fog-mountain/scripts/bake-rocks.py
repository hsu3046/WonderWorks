# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Reduce the scanned crags to a few thousand triangles each. Their textures are converted apart.
# blender -b --python scripts/bake-rocks.py -- <folder of Poly Haven glTF models> <output .glb>
import bmesh, bpy, sys
from mathutils import Matrix, Vector

models, out = sys.argv[sys.argv.index('--') + 1:][:2]
# model, triangles kept, name in the file
WANTED = [('rock_face_01', 9000, 'crag'), ('rock_face_02', 9000, 'slab'), ('boulder_01', 3600, 'boulder')]
bpy.ops.wm.read_factory_settings(use_empty=True)
kept = []
for model, triangles, name in WANTED:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{models}/{model}/{model}.gltf')
    fresh = [o for o in bpy.data.objects if o not in before]
    chosen = max((o for o in fresh if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    chosen.data = chosen.data.copy()
    chosen.data.transform(chosen.matrix_world)
    chosen.parent, chosen.matrix_world = None, Matrix()
    for o in fresh:
        if o is not chosen:
            bpy.data.objects.remove(o)
    # The file splits every vertex along a texture seam, and a split edge cannot collapse.
    work = bmesh.new()
    work.from_mesh(chosen.data)
    bmesh.ops.remove_doubles(work, verts=work.verts, dist=1e-5)
    work.to_mesh(chosen.data)
    work.free()
    chosen.data.calc_loop_triangles()
    m = chosen.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1, triangles / len(chosen.data.loop_triangles))
    m.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = chosen
    for o in bpy.data.objects:
        o.select_set(o is chosen)
    bpy.ops.object.modifier_apply(modifier='d')
    corners = [Vector(c) for c in chosen.bound_box]
    low, high = (Vector([f(c[i] for c in corners) for i in range(3)]) for f in (min, max))
    # Centre it and make its longest side two units, so a scene can size it by radius.
    wide = max(high - low) / 2
    chosen.data.transform(Matrix.Scale(1 / wide, 4) @ Matrix.Translation(-(low + high) / 2))
    for p in chosen.data.polygons:
        p.use_smooth = True
    chosen.data.materials.clear()
    chosen.name = chosen.data.name = name
    kept.append(chosen)
    # From far away a tenth of the triangles draws the same outline.
    far = chosen.copy()
    far.data = chosen.data.copy()
    far.name = far.data.name = name + '-far'
    bpy.context.collection.objects.link(far)
    m = far.modifiers.new('d', 'DECIMATE')
    m.ratio = .11
    m.use_collapse_triangulate = True
    kept.append(far)
    front = sum((p.normal * p.area for p in chosen.data.polygons), Vector())
    print('ROCK', name, len(chosen.data.polygons), [round(v / wide, 2) for v in high - low], 'faces', [round(v, 2) for v in front])
for o in bpy.data.objects:
    o.select_set(o in kept)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_materials='NONE', export_apply=True, export_yup=True)

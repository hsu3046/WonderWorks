# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Reduce the scanned rocks to a few thousand triangles each. Their textures are converted apart.
# blender -b --python scripts/bake-rocks.py -- <folder of Poly Haven glTF models> <output .glb>
import bmesh, bpy, sys
from mathutils import Matrix, Vector

models, out = sys.argv[sys.argv.index('--') + 1:][:2]
# model, object name contains (None takes the first mesh), triangles kept, name in the file
WANTED = [
    ('boulder_01', None, 5200, 'boulder'), ('namaqualand_boulder_04', None, 5200, 'dome'),
    ('rock_moss_set_02', 'rock08', 1700, 'stone-a'), ('rock_moss_set_02', 'rock10', 1700, 'stone-b'),
    ('rock_moss_set_02', 'rock12', 1700, 'stone-c'), ('rock_moss_set_02', 'rock13', 1700, 'stone-d'),
]
bpy.ops.wm.read_factory_settings(use_empty=True)
kept = []
for model, part, triangles, name in WANTED:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{models}/{model}/{model}.gltf')
    fresh = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in fresh if o.type == 'MESH']
    chosen = next((o for o in meshes if part and part in o.name.lower()), None if part else meshes[0])
    assert chosen, (part, [o.name for o in meshes])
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
    m.ratio = triangles / len(chosen.data.loop_triangles)
    m.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = chosen
    for o in bpy.data.objects:
        o.select_set(o is chosen)
    bpy.ops.object.modifier_apply(modifier='d')
    corners = [Vector(c) for c in chosen.bound_box]
    low, high = (Vector([f(c[i] for c in corners) for i in range(3)]) for f in (min, max))
    # Centre it, stand it on zero and make its wider side two units, so a scene can size it by radius.
    wide = max(high.x - low.x, high.y - low.y) / 2
    chosen.data.transform(Matrix.Scale(1 / wide, 4) @ Matrix.Translation(-Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))))
    for p in chosen.data.polygons:
        p.use_smooth = True
    chosen.data.materials.clear()
    chosen.name = chosen.data.name = name
    kept.append(chosen)
    print('ROCK', name, len(chosen.data.polygons), [round(v / wide, 2) for v in high - low])
for o in bpy.data.objects:
    o.select_set(o in kept)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_materials='NONE', export_apply=True, export_yup=True)

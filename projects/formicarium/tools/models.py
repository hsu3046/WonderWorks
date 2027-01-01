"""Blender 4.3+. Import licensed GLBs, keep the UVs and make one small geometry library.
blender -b --factory-startup -t 3 -P tools/models.py -- <sources> <output.glb>
"""

import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

base, dest = (Path(s).resolve() for s in sys.argv[sys.argv.index("--") + 1 :])
bpy.ops.wm.read_factory_settings(use_empty=True)
out = []
# Maps from the Blender frame to the eventual three.js frame, X along the
# length, top toward Z. Blender's importer has already made Z vertical.
bug = "-y,x,z"
plant = "x,z,-y"
jobs = [
    ("wheat", 950, "z,-y,x", 30),
    ("fennel", 1500, "x,y,z", None),
    ("sunflower", 1350, "z,x,y", None),
    ("acorn", 3700, "z,x,y", None),
    ("weevil", 9700, bug, None),
    ("common-housefly", 7900, bug, None),
    ("dung-beetle", 8500, bug, None),
    ("ladybug", 7000, bug, None),
    ("root2", 2700, "-y,x,z", None),
    ("root", 4800, "x,z,-y", None),
    ("clover", 1350, plant, "a"),
    ("clover", 1350, plant, "c"),
    ("moss", 400, plant, "a"),
    ("moss", 400, plant, "c"),
]
for key, count, axes, part in jobs:
    name = key if not isinstance(part, str) else key + "-" + part
    path = base / (key + ".glb")
    if not path.exists():
        path = base / "plants" / key / (key + ".gltf")
    existing = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in existing]
    meshes = [o for o in new if o.type == "MESH"]
    if isinstance(part, int):
        meshes = [o for o in meshes if o.data.name == "Object_" + str(part)]
    if isinstance(part, str):
        meshes = [o for o in meshes if "_" + part + "_LOD" in o.name]
    assert meshes, (key, [(o.name, o.data.name) for o in new][:8])
    basis = Matrix(
        [
            Vector([(-1 if a.startswith("-") else 1) if k == a[-1] else 0 for k in "xyz"])
            for a in axes.split(",")
        ]
    )
    assert basis.determinant() > 0
    merged = bmesh.new()
    for o in meshes:
        data = o.data.copy()
        data.transform(basis.to_4x4() @ o.matrix_world)
        merged.from_mesh(data)
        bpy.data.meshes.remove(data)
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    xs = [v.co for v in merged.verts]
    low = Vector(min(v[i] for v in xs) for i in range(3))
    high = Vector(max(v[i] for v in xs) for i in range(3))
    size = high - low
    print("source", name, len(merged.faces), tuple(round(t, 4) for t in size), flush=True)
    for v in merged.verts:
        v.co -= (low + high) * 0.5
        v.co /= max(size)
    bmesh.ops.remove_doubles(merged, verts=merged.verts[:], dist=0.00002)
    mesh = bpy.data.meshes.new(name)
    merged.to_mesh(mesh)
    merged.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    if len(mesh.polygons) > count:
        d = obj.modifiers.new("Reduce", "DECIMATE")
        d.ratio = count / len(mesh.polygons)
        d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=d.name)
    for p in obj.data.polygons:
        p.use_smooth = True
    out.append(obj)
bpy.ops.object.select_all(action="DESELECT")
for obj in out:
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(dest),
    export_format="GLB",
    use_selection=True,
    export_yup=False,
    export_materials="NONE",
    export_normals=True,
    export_texcoords=True,
    export_animations=False,
)

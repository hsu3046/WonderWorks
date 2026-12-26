# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Headless round trip. Invoke in a fresh, disposable Blender background process."""
from pathlib import Path
import json
import sys
import hashlib
import bpy
import numpy as np

if not bpy.app.background:
    raise RuntimeError("This verifier must run in Blender's background mode.")
root = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
spec = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
meta = {row["id"]: row for row in spec["models"]}
scene = bpy.data.scenes.new("AI_Skyline_Verification")
bpy.context.window.scene = scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
units = scene.unit_settings.scale_length
report = {"blender": bpy.app.version_string, "units": scene.unit_settings.system,
          "metresPerUnit": units, "individual": [], "combined": []}
print("SKYLINE", bpy.app.version_string, bpy.context.mode, bpy.context.view_layer.name, units, flush=True)

def measure(obj, source):
    mesh = obj.data
    xyz = np.empty(len(mesh.vertices)*3, dtype=np.float32)
    mesh.vertices.foreach_get("co", xyz)
    mat = np.array(obj.matrix_world, dtype=np.float64)
    pts = (xyz.reshape((-1,3)) @ mat[:3,:3].T + mat[:3,3]) * units
    assert np.isfinite(pts).all()
    z_min = float(pts[:,2].min())
    z_max = float(pts[:,2].max())
    x_limits = [float(pts[:,0].min()), float(pts[:,0].max())]
    error = max(abs(z_min), abs(z_max-source["metresToTip"]))
    if error > 0.001:
        raise ValueError((obj.name, z_min, z_max, source["metresToTip"], error))
    assert mesh.materials and not any(m is None for m in mesh.materials)
    assert len(mesh.polygons) > 0
    images = [node.image for mat in mesh.materials if mat.node_tree for node in mat.node_tree.nodes
              if node.type == "TEX_IMAGE" and node.image]
    assert all(im.size[0] > 0 and im.size[1] > 0 for im in images)
    assert images and mesh.uv_layers, f"Missing material maps on {source['id']}"
    assert any(n.type=="NORMAL_MAP" for m in mesh.materials if m.node_tree for n in m.node_tree.nodes), source["id"]
    assert all(im.packed_file for im in images)
    return {"id":source["id"],"mesh":obj.name,"zMin":z_min,"zMax":z_max,"xRange":x_limits,
            "errorMetres":error,"materials":len(mesh.materials),"imageNodes":len(images),
            "vertices":len(mesh.vertices),"polygons":len(mesh.polygons)}

def read(row, mode):
    path = root / row["file"]
    assert hashlib.sha256(path.read_bytes()).hexdigest() == row["sha256"]
    existing = set(bpy.data.objects)
    assets = (bpy.data.meshes,bpy.data.materials,bpy.data.images)
    previous = [set(data) for data in assets]
    result = bpy.ops.import_scene.gltf(filepath=str(path),import_pack_images=True)
    assert "FINISHED" in result
    bpy.context.view_layer.update()
    new_meshes = [obj for obj in bpy.data.objects if obj not in existing and obj.type == "MESH"]
    assert len(new_meshes) == (20 if mode == "combined" else 1), (path,new_meshes)
    for obj in new_meshes:
        tag = obj.get("id")
        if mode == "individual":
            assert tag == row["id"]
        record = measure(obj, meta[tag])
        report[mode].append(record)
        print("VERIFIED",mode,tag,round(record["zMax"],5),record["polygons"],flush=True)
    # Release only the just-imported data in this unsaved verification scene.
    # Each individual file must be self-contained even with no prior images.
    for obj in new_meshes:
        bpy.data.objects.remove(obj,do_unlink=True)
    for catalog,old in zip(assets,previous):
        for block in set(catalog)-old:
            if not block.users:catalog.remove(block)

read(spec["all"],"combined")
for item in spec["models"]:
    read(item,"individual")
for key in ["combined","individual"]:
    assert sorted(r["id"] for r in report[key]) == sorted(meta.keys())
combined = sorted(report["combined"],key=lambda r:r["xRange"][0])
assert all(abs(b["xRange"][0]-a["xRange"][1]-spec["gap"]) < 0.001 for a,b in zip(combined,combined[1:]))
report["peakErrorMetres"] = max(r["errorMetres"] for key in ["combined","individual"] for r in report[key])
(root / "blender-check.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("SKYLINE PASS",len(combined),len(report["individual"]),report["peakErrorMetres"],flush=True)

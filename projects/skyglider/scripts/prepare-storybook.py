# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
"""Clean one generated model for the valley. Run by prepare-storybook.mjs inside Blender.

Decimates, seats the model on y=0, gives it readable normals and stores the lit
window panes in the alpha channel of its colour picture (1 = ordinary surface,
.25 = lamplight), so night needs no second texture.
"""
import bpy, sys, json, os
import numpy as np

job = json.loads(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=job['source'])
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects:
    o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Weld the split seams first; otherwise the reduction opens cracks along them.
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=max(o.dimensions) * 1e-5)
bpy.ops.object.mode_set(mode='OBJECT')
if o.data.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()

me = o.data
if job.get('cut') is not None:
    # Drop a display base that came with the picture, below the given height fraction.
    import bmesh
    lo = min(v.co.z for v in me.vertices); span = max(v.co.z for v in me.vertices) - lo
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, lo + span * job['cut']), plane_no=(0, 0, 1), clear_inner=True)
    # Keep only what still stands on the cut: the rim of the base is wide and flat.
    bm.to_mesh(me); bm.free(); me.update()

triangles = sum(len(p.vertices) - 2 for p in me.polygons)
if triangles > job['triangles']:
    m = o.modifiers.new('reduce', 'DECIMATE'); m.ratio = job['triangles'] / triangles; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
me = o.data
for p in me.polygons:
    p.use_smooth = True
me.set_sharp_from_angle(angle=np.radians(job.get('sharp', 52)))

co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
if job.get('turn'):
    a = np.radians(job['turn']); co[:, :2] = co[:, :2] @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
lo, hi = co.min(0), co.max(0)
co -= [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]
me.vertices.foreach_set('co', co.ravel()); me.update()

# The largest picture used as base colour.
image = None
for mat in me.materials:
    for node in mat.node_tree.nodes:
        if node.type == 'BSDF_PRINCIPLED':
            for link in node.inputs['Base Color'].links:
                n = link.from_node
                while n.type != 'TEX_IMAGE' and n.inputs and any(i.links for i in n.inputs):
                    n = next(i.links[0].from_node for i in n.inputs if i.links)
                if n.type == 'TEX_IMAGE':
                    image = image or n.image
# Unlit exports carry the picture without a surface shader.
image = image or next(n.image for mat in me.materials for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
w, h = image.size
px = np.empty(w * h * 4, dtype=np.float32); image.pixels.foreach_get(px); px = px.reshape(h, w, 4)
r, g, b = px[..., 0], px[..., 1], px[..., 2]
lit = np.zeros((h, w), dtype=np.float32)
if job.get('windows'):
    k = job['windows']
    lit = np.clip((r - k.get('red', .90)) / .05, 0, 1) * np.clip((r - b - k.get('warm', .34)) / .10, 0, 1) * np.clip((g - k.get('green', .58)) / .08, 0, 1)
    if 'below' in k:
        # Only faces under this height fraction can hold a window, which keeps thatch out of the mask.
        allowed = np.zeros((h, w), dtype=bool); top = co[:, 2].max()
        uv = me.uv_layers.active.data; me.calc_loop_triangles()
        for t in me.loop_triangles:
            z = sum(co[v][2] for v in t.vertices) / 3 / top
            if not k.get('above', 0) <= z <= k['below']:
                continue
            q = np.array([uv[i].uv[:] for i in t.loops]) * [w, h]
            x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int)
            allowed[max(0, y0):min(h, y1 + 1), max(0, x0):min(w, x1 + 1)] = True
        lit *= allowed
def spread(a, steps, pick):
    for _ in range(steps):
        a = pick.reduce([a, np.roll(a, 1, 0), np.roll(a, -1, 0), np.roll(a, 1, 1), np.roll(a, -1, 1)])
    return a
if lit.any():
    # Trim lit edges of planks and tiles, then grow the panes back into their pale centres.
    lit = spread(spread(lit, 5, np.minimum), 7, np.maximum) * np.clip((r - k.get('red', .90)) / .05, 0, 1) * np.clip((r - b - .10) / .08, 0, 1)
px[..., 3] = 1 - .75 * lit
out = bpy.data.images.new('colour', w, h, alpha=True); out.alpha_mode = 'CHANNEL_PACKED'
out.pixels.foreach_set(px.ravel()); out.filepath_raw = job['picture']; out.file_format = 'PNG'; out.save()

plain = bpy.data.materials.new(job['name'])
me.materials.clear(); me.materials.append(plain)
bpy.ops.export_scene.gltf(filepath=job['geometry'], export_format='GLB', export_yup=True, export_materials='PLACEHOLDER', export_animations=False, use_selection=True)
print('PREPARED', job['name'], 'triangles', sum(len(p.vertices) - 2 for p in me.polygons), 'lit', round(float(lit.mean()), 4), 'size', [round(float(v), 3) for v in (hi - lo)[[0, 2, 1]]])

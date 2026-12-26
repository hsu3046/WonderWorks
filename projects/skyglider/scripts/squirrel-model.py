# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
"""Offline cleanup of the generated squirrel, run inside Blender:

  blender -b --factory-startup -P scripts/squirrel-model.py -- <generated.glb> <rig.json> <work folder>

Welds, decimates (dense face, light belly), unwraps, bakes colour and relief from the dense surface and
solves the skin weights. scripts/build-squirrel.mjs calls it and packs the result for the browser.
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector

source, rig_file, work = sys.argv[sys.argv.index('--') + 1:][:3]
rig = json.load(open(rig_file))
SCALE, SOLE, OFFSET = rig['scale'], rig['sole'], rig['offset']
TEXTURE = rig['texture']
to_blender = lambda p: Vector((p[0], -p[2], p[1]))  # glTF Y-up to Blender Z-up

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
scene = bpy.context.scene
high = [o for o in scene.objects if o.type == 'MESH'][0]
mesh = high.data
matrix = np.array(high.matrix_world)
co = np.empty(len(mesh.vertices) * 3); mesh.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
co = co @ matrix[:3, :3].T + matrix[:3, 3]
# The generator looks along +X with Z up; the game looks along -Z with Y up (+Y in Blender).
co = np.stack([-co[:, 1] * SCALE, co[:, 0] * SCALE - OFFSET, (co[:, 2] - co[:, 2].min()) * SCALE + SOLE], 1)
high.parent = None; high.matrix_world.identity()
mesh.vertices.foreach_set('co', co.ravel()); mesh.update()
bpy.context.view_layer.objects.active = high; high.select_set(True)
if mesh.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
for o in list(scene.objects):
    if o is not high: bpy.data.objects.remove(o)

# --- light copy -----------------------------------------------------------
low = high.copy(); low.data = high.data.copy(); low.name = 'low'; scene.collection.objects.link(low)
high.select_set(False); low.select_set(True); bpy.context.view_layer.objects.active = low
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6)
bpy.ops.object.mode_set(mode='OBJECT')
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def coords(o):
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def reduce(ratio, weight):
    group = low.vertex_groups.new(name='density')
    for i, w in enumerate(weight): group.add([i], float(w), 'REPLACE')
    mod = low.modifiers.new('d', 'DECIMATE'); mod.ratio = ratio; mod.vertex_group = 'density'; mod.vertex_group_factor = 1; mod.use_symmetry = False
    bpy.ops.object.modifier_apply(modifier='d'); low.vertex_groups.remove(low.vertex_groups['density'])
c = coords(low)
face = smooth(.62, .92, c[:, 1]) * smooth(.36, .46, c[:, 2])
fine = np.maximum(face, .55 * smooth(.92, 1.05, c[:, 2])); fine = np.maximum(fine, .75 * smooth(-.36, -.42, c[:, 2]))
reduce(rig['triangles'] / len(low.data.polygons), 1 - fine * .52)
# Flat areas collapse to long triangles that would crease when the legs open: split those again.
import bmesh
bm = bmesh.new(); bm.from_mesh(low.data)
for _ in range(3):
    long = [e for e in bm.edges if e.calc_length() > .085]
    if not long: break
    bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, smooth=.25); bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(low.data); bm.free()
bpy.ops.object.shade_smooth()
print('LOW', len(low.data.vertices), 'verts', len(low.data.polygons), 'faces')

# --- unwrap and bake -------------------------------------------------------
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=.004, area_weight=.3)
bpy.ops.object.mode_set(mode='OBJECT')
# The face reads from closest, so its charts take a larger share of the sheet.
uv = low.data.uv_layers.active
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 4; scene.render.threads_mode = 'FIXED'; scene.render.threads = 5
bake = scene.render.bake; bake.use_selected_to_active = True; bake.cage_extrusion = .022; bake.max_ray_distance = .06; bake.margin = 12
material = bpy.data.materials.new('coat'); material.use_nodes = True; low.data.materials.clear(); low.data.materials.append(material)
# Bake unlit colour: route the generated texture straight to emission.
hm = high.data.materials[0]; nodes = hm.node_tree.nodes; links = hm.node_tree.links
image = [n for n in nodes if n.type == 'TEX_IMAGE'][0]; out = [n for n in nodes if n.type == 'OUTPUT_MATERIAL'][0]
emit = nodes.new('ShaderNodeEmission'); links.new(image.outputs['Color'], emit.inputs['Color']); links.new(emit.outputs[0], out.inputs['Surface'])
def run(name, kind, colour, size, quality):
    target = bpy.data.images.new(name, size, size, float_buffer=False); target.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    node = material.node_tree.nodes.new('ShaderNodeTexImage'); node.image = target; material.node_tree.nodes.active = node
    high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type=kind)
    pixels = np.array(target.pixels[:]).reshape(size, size, 4)[:, :, :3]
    target.file_format = 'WEBP'; target.save(filepath=os.path.join(work, name + '.webp'), quality=quality)
    return pixels
def position_map():
    # The same bake with the surface position as colour tells every texel where it sits on the body.
    geometry = nodes.new('ShaderNodeNewGeometry'); shift = nodes.new('ShaderNodeVectorMath'); shift.operation = 'MULTIPLY_ADD'
    shift.inputs[1].default_value = (.25, .25, .25); shift.inputs[2].default_value = (.5, .5, .5)
    links.new(geometry.outputs['Position'], shift.inputs[0]); links.new(shift.outputs[0], emit.inputs['Color'])
    target = bpy.data.images.new('position', TEXTURE, TEXTURE, float_buffer=True); target.colorspace_settings.name = 'Non-Color'
    node = material.node_tree.nodes.new('ShaderNodeTexImage'); node.image = target; material.node_tree.nodes.active = node
    bpy.ops.object.bake(type='EMIT'); links.new(image.outputs['Color'], emit.inputs['Color'])
    raw = np.array(target.pixels[:], np.float32).reshape(TEXTURE, TEXTURE, 4)[:, :, :3]; p = (raw - .5) * 4
    return np.stack([p[:, :, 0], p[:, :, 2], -p[:, :, 1]], 2), raw.max(2) < .02

plain_coat = None
def stripe(colour, where):
    global plain_coat
    # The generator scattered several caramel marks over the back; the design has one broad stripe a side.
    x, y, z = np.abs(where[:, :, 0]), where[:, :, 1], where[:, :, 2]
    around = np.arctan2(x, np.maximum(y - .12, 1e-4))
    trunk = smooth(-.34, -.24, z) * smooth(1.62, 1.42, around) * smooth(.72, .62, y) * (y > .12)
    luma = colour @ np.array([.30, .59, .11]); back = (trunk > .9) & (luma < .36)
    chestnut = np.median(colour[back], 0); fleck = np.clip(luma / luma[back].mean(), .82, 1.12)[:, :, None]
    plain = chestnut * fleck; mark = smooth(.33, .40, luma) * trunk
    colour = colour + (plain - colour) * mark[:, :, None]
    # Occlusion baked between the ruff tufts reads as soot under a real light.
    ruff = smooth(-.82, -.74, z) * smooth(-.30, -.36, z) * smooth(.76, .70, y) * smooth(.26, .32, x)
    colour = colour * (1 + (np.clip(.235 / np.maximum(luma, .05), 1, 2.2) - 1) * ruff)[:, :, None]
    # Stray pale smears behind the elbows and on the outer thighs.
    smear = smooth(.15, .21, x) * smooth(-.44, -.38, z) * smooth(-.42, -.36, y) * smooth(.29, .34, luma)
    colour = colour + (plain - colour) * smear[:, :, None]
    along = np.clip((z + .16) / .90, 0, 1)
    centre = .60 + .10 * np.sin(along * math.pi * 1.5) + .42 * smooth(.62, 1, along)
    half = .150 * smooth(0, .16, along) * smooth(1, .70, along) + .004
    ripple = .016 * np.sin(z * 23 + x * 9)
    band = (1 - smooth(.62, 1.12, np.abs(around - centre + ripple) / half)) * (y > .12) * (z > -.16) * (z < .74)
    print('CHESTNUT', chestnut.round(3), 'stripe texels', int((band > .5).sum()))
    # Deepen the generated orange-brown to the picture's mahogany chestnut; creams, eyes and mouth stay.
    r, g, b = colour[:, :, 0], colour[:, :, 1], colour[:, :, 2]
    fur = smooth(.10, .22, r - b) * smooth(.62, .46, r) * smooth(.10, .20, r) * smooth(.74, .60, g / np.maximum(r, .01))
    shade = 1 - fur[:, :, None] * (1 - np.array([.90, .80, .82]) * (1 - .10 * smooth(.25, .5, y) * smooth(-.4, -.2, z))[:, :, None])
    colour = colour * shade; plain_coat = colour  # follicles take the plain coat; the browser paints their stripe analytically
    return colour + (np.array([.76, .445, .195]) * fleck - colour) * (band * .92)[:, :, None]

def heal(pixels, missing):
    # Rays that found no dense surface leave holes; let the surrounding fur grow over them.
    # The outermost texel of every chart is half background; regrow it too, or seams show as dark lines from afar.
    pixels = pixels.copy(); known = ~missing; inner = known.copy()
    for shift in ((0, 1), (0, -1), (1, 0), (-1, 0)): inner &= np.roll(known, shift, (0, 1))
    known = inner
    for _ in range(48):
        if known.all(): break
        total = np.zeros_like(pixels); count = np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            k = np.roll(known, (dy, dx), (0, 1)); total += np.roll(pixels, (dy, dx), (0, 1)) * k[:, :, None]; count += k
        grow = ~known & (count > 0); pixels[grow] = total[grow] / count[grow][:, None]; known |= grow
    return pixels

def save(name, pixels, quality):
    target = bpy.data.images.new(name + '-final', len(pixels), len(pixels)); target.colorspace_settings.name = 'sRGB' if name == 'coat' else 'Non-Color'
    full = np.ones((len(pixels), len(pixels), 4), np.float32); full[:, :, :3] = np.clip(pixels, 0, 1)
    target.pixels.foreach_set(full.ravel()); target.file_format = 'WEBP'; target.save(filepath=os.path.join(work, name + '.webp'), quality=quality)

colour = run('coat', 'EMIT', True, TEXTURE, 84); where, missing = position_map(); print('MISSED', int((missing & (colour.max(2) < .02)).sum()))
colour = heal(stripe(heal(colour, missing), where), missing); plain_coat = heal(plain_coat, missing)
relief = run('relief', 'NORMAL', False, TEXTURE // 2, 76); 
# Where two surfaces nearly touch (instep and shin, armpit) a ray can land on the wrong one and turn the relief inside out.
sound = smooth(.74, .88, relief[:, :, 2])[:, :, None]; print('STEEP relief texels', int((sound < .5).sum()))
relief = np.array([.5, .5, 1]) + (relief - np.array([.5, .5, 1])) * sound; save('relief', relief, 78)

# --- weights ----------------------------------------------------------------
armature = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); scene.collection.objects.link(armature)
bpy.ops.object.select_all(action='DESELECT'); armature.select_set(True); bpy.context.view_layer.objects.active = armature
bpy.ops.object.mode_set(mode='EDIT')
for b in rig['bones']:
    e = armature.data.edit_bones.new(b['name']); e.head = to_blender(b['head']); e.tail = to_blender(b['tail'])
bpy.ops.object.mode_set(mode='OBJECT')
low.select_set(True); bpy.context.view_layer.objects.active = armature
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names = [b['name'] for b in rig['bones']]
n = len(low.data.vertices); weights = np.zeros((n, len(names)))
index = {g.index: names.index(g.name) for g in low.vertex_groups if g.name in names}
for v in low.data.vertices:
    for g in v.groups:
        if g.group in index: weights[v.index, index[g.group]] = g.weight
print('UNWEIGHTED', int((weights.sum(1) < 1e-4).sum()))

m = low.data; m.calc_loop_triangles()
tri = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', tri)
loops = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', loops)
uvs = np.empty(len(m.loops) * 2); m.uv_layers.active.data.foreach_get('uv', uvs); uvs = uvs.reshape(-1, 2)[loops]
no = np.empty(n * 3); m.vertices.foreach_get('normal', no); no = no.reshape(-1, 3); c = coords(low)
game = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
# Average colour around every vertex drives the groom.
def sample(q):
    x = np.clip((q[:, 0] * TEXTURE).astype(int), 0, TEXTURE - 1); y = np.clip((q[:, 1] * TEXTURE).astype(int), 0, TEXTURE - 1); return plain_coat[y, x]
centre = uvs.reshape(-1, 3, 2).mean(1).repeat(3, 0); near = uvs * .8 + centre * .2
total = np.zeros((n, 3)); count = np.zeros(n); np.add.at(total, tri, sample(near)); np.add.at(count, tri, 1)
# A texel must lie where its vertex lies. Where the bake went astray, take the colour of the nearest sound vertex.
px = np.clip((near * TEXTURE).astype(int), 0, TEXTURE - 1); astray = np.linalg.norm(where[px[:, 1], px[:, 0]] - game(c)[tri], axis=1) > .045
total = np.zeros((n, 3)); count = np.zeros(n); np.add.at(total, tri[~astray], sample(near)[~astray]); np.add.at(count, tri[~astray], 1)
lost = np.flatnonzero(count == 0); sound = np.flatnonzero(count > 0)
for i in lost: k = sound[np.argmin(((c[sound] - c[i]) ** 2).sum(1))]; total[i] = total[k]; count[i] = count[k]
# Those triangles share texels with another chart (the projection folded over itself). Seat each on a sound spot of its own.
home = {}
for k in np.flatnonzero(~astray): home.setdefault(int(tri[k]), k)
for t in np.flatnonzero(astray.reshape(-1, 3).any(1)):
    for k in (t * 3, t * 3 + 1, t * 3 + 2):
        if int(tri[k]) in home: spot = near[home[int(tri[k])]].copy(); break
    uvs[t * 3:t * 3 + 3] = spot + np.array([[0, 0], [1, 0], [0, 1]]) / TEXTURE
save('coat', colour, 86)
print('ASTRAY corners', int(astray.sum()), 'of', len(tri), 'vertices repaired', len(lost))
for name, a in dict(position=game(c).astype('<f4'), normal=game(no).astype('<f4'), corner=tri.astype('<u4'), uv=uvs.astype('<f4'), weight=weights.astype('<f4'), colour=(total / np.maximum(count, 1)[:, None]).astype('<f4')).items():
    a.tofile(os.path.join(work, name + '.bin'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(work, 'squirrel.blend'))

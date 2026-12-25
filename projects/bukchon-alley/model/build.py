"""Build, preview or bake the lane.

blender -b -P model/build.py -- preview <camera json> <out dir> [views…]
blender -b -P model/build.py -- bake <out.npz> [samples]
blender -b -P model/build.py -- pack <baked.npz> <out dir>
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import json
import os
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import kit
from kit import MEAN

args = sys.argv[sys.argv.index('--')+1:]


def mesh_from(name, a):
    me = bpy.data.meshes.new(name)
    v, t = a['p'], a['i']
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', v.astype('f4').ravel())
    me.loops.add(len(t)*3)
    me.loops.foreach_set('vertex_index', t.astype('i4').ravel())
    me.polygons.add(len(t))
    me.polygons.foreach_set('loop_start', np.arange(0, len(t)*3, 3, dtype='i4'))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(len(t), bool))
    me.normals_split_custom_set_from_vertices(a['n'].astype('f4'))
    colour = np.clip(a['c']*MEAN[a['m']], 0, .92)
    tone = me.attributes.new('albedo', 'FLOAT_COLOR', 'POINT')
    tone.data.foreach_set('color', np.c_[colour, np.ones(len(v))].astype('f4').ravel())
    glow = me.attributes.new('glow', 'FLOAT', 'POINT')
    glow.data.foreach_set('value', np.maximum(a['a']-2, 0).astype('f4'))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def lambert():
    m = bpy.data.materials.new('lane')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out, d, e, add = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfDiffuse'), n.new('ShaderNodeEmission'), n.new('ShaderNodeAddShader')
    a, g = n.new('ShaderNodeAttribute'), n.new('ShaderNodeAttribute')
    a.attribute_name, g.attribute_name = 'albedo', 'glow'
    l.new(a.outputs['Color'], d.inputs['Color'])
    l.new(a.outputs['Color'], e.inputs['Color'])
    gain = n.new('ShaderNodeMath')
    gain.name, gain.operation = 'gain', 'MULTIPLY'
    gain.inputs[1].default_value = 1
    l.new(g.outputs['Fac'], gain.inputs[0]), l.new(gain.outputs[0], e.inputs['Strength'])
    l.new(d.outputs[0], add.inputs[0]), l.new(e.outputs[0], add.inputs[1]), l.new(add.outputs[0], out.inputs[0])
    if os.environ.get('FACES'):
        # Magenta marks anything seen from behind.
        geo, mix, bad = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeEmission')
        bad.inputs[0].default_value = 1, 0, 1, 1
        l.new(geo.outputs['Backfacing'], mix.inputs[0]), l.new(add.outputs[0], mix.inputs[1]), l.new(bad.outputs[0], mix.inputs[2])
        # Only the camera sees the marker, so it does not tint its neighbours.
        path = n.new('ShaderNodeLightPath')
        l.new(path.outputs['Is Camera Ray'], bad.inputs[1])
        l.new(mix.outputs[0], out.inputs[0])
    return m


def gpu(samples):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = d.type != 'CPU'
    # CPU=1 leaves the graphics card to whoever is using it; for one small part that is quick enough.
    cpu = bool(os.environ.get('CPU'))
    s.cycles.device, s.cycles.samples = 'CPU' if cpu else 'GPU', samples
    if cpu:
        s.render.threads_mode, s.render.threads = 'FIXED', 6
    s.cycles.max_bounces, s.cycles.diffuse_bounces = 5, 5
    return s


def sky(colour, strength):
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*colour, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = strength


def assemble():
    import parts
    start = time.time()
    parts.build()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = lambert()
    total = [0, 0]
    objects = {}
    for name, c in kit.chunks.items():
        a = c.arrays()
        o = mesh_from(name, a)
        o.data.materials.append(m)
        objects[name] = (o, a)
        total[0] += len(a['p'])
        total[1] += len(a['i'])
        print(f'{name:14s} {len(a["p"]):8d} vertices {len(a["i"]):8d} triangles', flush=True)
    print('total', total, f'{time.time()-start:.1f}s', flush=True)
    return objects


GLASS = {'sky': (.12, .15, .18), 'dark': (.015, .017, .02), 'frost': (.55, .57, .56), 'warm': (.75, .55, .30)}


def show_panes():
    """Stand-ins for the glass shader."""
    from union import panes
    for k, (kind, q) in enumerate(panes):
        if kind not in GLASS:
            continue
        me = bpy.data.meshes.new(f'pane{k}')
        me.from_pydata([tuple(v) for v in q], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new(f'pane{k}', me)
        bpy.context.collection.objects.link(o)
        m = bpy.data.materials.new(f'pane{k}')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*GLASS[kind], 1)
        b.inputs['Roughness'].default_value = .03
        me.materials.append(m)


def show_leaves(shine):
    """Leaves as plain quads that carry their own computed light."""
    import tree
    if not tree.cards:
        return
    d, q = tree.leaves(), tree.shades()
    me = bpy.data.meshes.new('leaves')
    k = len(q)
    me.from_pydata([tuple(v) for v in q.reshape(-1, 3)], [], [tuple(range(i*4, i*4+4)) for i in range(k)])
    c = np.array([.085, .115, .040])*d['tint']*(np.array([.62, .72, .86])*d['sky'][:, None]*shine[0]+d['lamp']*shine[1])
    tone = me.attributes.new('albedo', 'FLOAT_COLOR', 'POINT')
    tone.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype('f4').ravel())
    o = bpy.data.objects.new('leaves', me)
    bpy.context.collection.objects.link(o)
    m = bpy.data.materials.new('leaves')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    a, e, u = n.new('ShaderNodeAttribute'), n.new('ShaderNodeEmission'), n.new('ShaderNodeOutputMaterial')
    a.attribute_name = 'albedo'
    l.new(a.outputs['Color'], e.inputs['Color']), l.new(e.outputs[0], u.inputs[0])
    me.materials.append(m)


def place_lamps(gain=1.):
    """Artificial lights, gathered from every module, in world space.

    A lamp with `only` shines on those chunks alone; what they return still reaches everything.
    """
    groups = {}
    from hanok import lights
    for k, d in enumerate(lights):
        p, z = np.asarray(d['p'], float), np.array([0, 0, 1.])
        for o, axes in reversed(d.get('frame', [])):
            p, z = o+p@axes, z@axes
        aim = d['aim'] if 'aim' in d else [0, 0, -1.] if d.get('down') else [0, 0, 1.] if d.get('up') else None
        lamp = bpy.data.lights.new(f'lamp{k}', 'POINT' if aim is None else 'SPOT')
        lamp.energy, lamp.color, lamp.shadow_soft_size = d['w']*gain, d['c'][:3], d['r']
        o = bpy.data.objects.new(lamp.name, lamp)
        o.location = p
        if aim is not None:
            lamp.spot_size, lamp.spot_blend = np.radians(d.get('cone', 165)), .6
            o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(o)
        if 'only' in d:
            if d['only'] not in groups:
                g = groups[d['only']] = bpy.data.collections.new('+'.join(d['only']))
                for name in (*d['only'], 'blockers', 'leaves', 'probes only'):
                    if name in bpy.data.objects:
                        g.objects.link(bpy.data.objects[name])
            o.light_linking.receiver_collection = groups[d['only']]
    print('lamps', len(lights))


def preview(cameras, out, views):
    assemble()
    show_panes()
    s = gpu(40)
    dusk = bool(os.environ.get('DUSK'))
    show_leaves((.35, 1.) if dusk else (1., 0.))
    sky((.62, .72, .86), .35 if dusk else 1.)
    if dusk:
        place_lamps()
    s.cycles.use_denoising = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = .35
    data = json.loads(Path(cameras).read_text())
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.collection.objects.link(cam)
    s.camera = cam
    from mathutils import Matrix
    for v in views:
        c = data[v]
        w, h = c['size']
        k = 960/w if w > 960 else 1
        s.render.resolution_x, s.render.resolution_y = int(w*k), int(h*k)
        cam.data.sensor_fit, cam.data.sensor_width = 'HORIZONTAL', 36
        cam.data.lens, cam.data.clip_start = c['f']/w*36, .05
        R = np.array(c['R'])
        m = np.eye(4)
        m[:3, :3] = (R*np.array([[1], [-1], [-1]])).T
        m[:3, 3] = c['C']
        cam.matrix_world = Matrix(m.tolist())
        s.render.filepath = f'{out}/{v}.png'
        bpy.ops.render.render(write_still=True)


if args[0] == 'preview':
    preview(args[1], args[2], args[3:])
elif args[0] == 'bake':
    from bake import bake
    bake(assemble(), gpu, args[1:], sky, place_lamps)
elif args[0] == 'pack':
    from pack import pack
    pack(args[1], args[2])

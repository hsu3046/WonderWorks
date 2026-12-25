"""Bake sky light and lamp light to every vertex with Cycles, on the GPU.

Each vertex gets a tiny probe triangle that lies just off the surface, a little inside its faces, so corners
that touch another part do not turn black. The probes are invisible to every ray except their own.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import os
import time

import bpy
import numpy as np

from kit import ID


def fields(objects):
    """All chunks in one set of arrays, with the vertex range of each."""
    span, at, out = {}, 0, {k: [] for k in 'pnmcai'}
    uv = []
    for name, (_, a) in objects.items():
        k = len(a['p'])
        span[name] = (at, at+k)
        for key in 'pnmca':
            out[key].append(a[key])
        uv.append(a['uv'])
        out['i'].append(a['i']+at)
        at += k
    a = {k: np.concatenate(v) for k, v in out.items()}
    a['uv'] = np.concatenate(uv)
    return a, span


def probes(a, name, own):
    """A probe for each vertex that `own` selects."""
    p, n, i = a['p'].astype(float), a['n'].astype(float), a['i']
    size = np.linalg.norm(n, axis=1, keepdims=True)
    print('flat normals', int((size < .5).sum()))
    n = np.where(size < .5, [0, 0, 1.], n/np.maximum(size, 1e-9))
    centre = p[i].mean(1)
    pull, hits = np.zeros_like(p), np.zeros(len(p))
    for k in range(3):
        for c in range(3):
            pull[:, c] += np.bincount(i[:, k], centre[:, c]-p[i[:, k], c], len(p))
        hits += np.bincount(i[:, k], minlength=len(p))
    pull /= np.maximum(hits, 1)[:, None]
    pull -= n*np.sum(pull*n, 1, keepdims=True)
    far = np.linalg.norm(pull, axis=1)
    o = p+pull*np.minimum(.35, .025/np.maximum(far, 1e-6))[:, None]+n*.0012
    u = np.cross(n, np.where(np.abs(n[:, 2:3]) < .9, [0., 0, 1], [1., 0, 0]))
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(n, u)
    r = .0008
    q = np.stack([o+u*r, o-u*r*.5+v*r*.866, o-u*r*.5-v*r*.866], 1)
    q = q[own]
    me = bpy.data.meshes.new(name)
    k = len(q)
    me.vertices.add(k*3)
    me.vertices.foreach_set('co', q.astype('f4').ravel())
    me.loops.add(k*3)
    me.loops.foreach_set('vertex_index', np.arange(k*3, dtype='i4'))
    me.polygons.add(k)
    me.polygons.foreach_set('loop_start', np.arange(0, k*3, 3, dtype='i4'))
    me.update(calc_edges=True)
    me.color_attributes.new('light', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = me.color_attributes['light']
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for ray in ('camera', 'diffuse', 'glossy', 'transmission', 'shadow'):
        setattr(o, f'visible_{ray}', False)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    d, e = t.nodes.new('ShaderNodeBsdfDiffuse'), t.nodes.new('ShaderNodeOutputMaterial')
    d.inputs[0].default_value = 1, 1, 1, 1
    t.links.new(d.outputs[0], e.inputs[0])
    me.materials.append(m)
    return o


def blockers():
    """Shade cards of the juniper and the opaque panes; neither is exported from here."""
    import tree
    from union import panes
    q, c = [], []
    if tree.cards:
        s = tree.shades()
        q.append(s), c.append(np.broadcast_to([.075, .10, .035], (len(s), 3)))
    s = np.array([v for kind, v in panes if kind not in ('cafe', 'clear')])
    if len(s):
        q.append(s), c.append(np.broadcast_to([.05, .055, .06], (len(s), 3)))
    if not q:
        return
    q, c = np.concatenate(q), np.concatenate(c)
    k = len(q)
    me = bpy.data.meshes.new('blockers')
    me.from_pydata(q.reshape(-1, 3).tolist(), [], np.arange(k*4).reshape(-1, 4).tolist())
    tone = me.attributes.new('albedo', 'FLOAT_COLOR', 'POINT')
    tone.data.foreach_set('color', np.c_[np.repeat(c, 4, 0), np.ones(k*4)].astype('f4').ravel())
    me.attributes.new('glow', 'FLOAT', 'POINT')
    o = bpy.data.objects.new('blockers', me)
    bpy.context.collection.objects.link(o)
    me.materials.append(bpy.data.materials['lane'])


def run(o):
    start = time.time()
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    done = bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    d = o.data.color_attributes['light'].data
    v = np.empty(len(d)*4, 'f4')
    d.foreach_get('color', v)
    print(f'bake {done} {time.time()-start:.1f}s', flush=True)
    v = v.reshape(-1, 3, 4)[..., :3].mean(1)
    if not v.any():
        raise RuntimeError('The GPU gave up and left everything black. Bake again.')
    return v


def heal(v, a, dark, rounds=40):
    """Vertices buried in another part take the light of their neighbours along the mesh."""
    i = a['i']
    e = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    v, bad = v.copy(), dark.copy()
    for _ in range(rounds):
        use = bad[e[:, 0]] & ~bad[e[:, 1]]
        if not use.any():
            break
        s, t = e[use].T
        w = np.bincount(s, minlength=len(v))
        for c in range(v.shape[1]):
            total = np.bincount(s, v[t, c], len(v))
            v[:, c] = np.where(w > 0, total/np.maximum(w, 1), v[:, c])
        bad &= w == 0
    return v


def mend(v, a, grey, night):
    """Roof tiles pushed under a ridge keep black corners. Give those the light of open tiles beside them."""
    from mathutils import kdtree
    clay = a['m'] == ID['clay']
    bad = clay & (grey < .045) & (night < .03)
    # Still a little shaded: the seam between two tiles is where the eye expects a shadow.
    v = np.where(bad[:, None], np.maximum(v, heal(v, a, bad, 3)*.42), v)
    i = a['i']
    # Pieces that lie wholly under a ridge have no lit corner of their own: ask the nearest open tile.
    whole = np.zeros(len(bad), bool)
    whole[i[bad[i].all(1)].ravel()] = True
    good = np.flatnonzero(clay & ~bad)
    if not len(good) or not whole.any():
        return v
    tree = kdtree.KDTree(len(good))
    for k in good:
        tree.insert(a['p'][k], int(k))
    tree.balance()
    for k in np.flatnonzero(whole):
        near = [j for _, j, far in tree.find_n(a['p'][k], 4) if far < .4]
        if near:
            v[k] = v[near].mean(0)*.8
    print('mended', int(bad.sum()), 'tile corners')
    return v


def known(a, span, path):
    """Light from an earlier bake for every chunk whose vertices have not moved, and which vertices those are."""
    d = np.load(path)
    old = {str(name): slice(*v) for name, v in zip(d['names'], d['span'])}
    kept, light = np.zeros(len(a['p']), bool), np.zeros((len(a['p']), 7), 'f4')
    p, n, both = d['p'], d['n'], np.c_[d['sky'], d['lamp'], d['dark']]
    for name, (lo, hi) in span.items():
        far = np.abs(p[old[name]]-a['p'][lo:hi]).max() if name in old and len(p[old[name]]) == hi-lo else np.inf
        # A face that was turned over sees another half of the world.
        if far < .025 and (np.einsum('ij,ij->i', n[old[name]], a['n'][lo:hi]) < -.5).any():
            far = np.inf
        if far < .025:
            kept[lo:hi], light[lo:hi] = True, both[old[name]]
        print(f"{'keep' if far < .025 else 'bake'} {name} {far:.4f}", flush=True)
    return kept, light


def bake(objects, gpu, args, sky, place_lamps):
    """args: output, samples, and optionally an earlier output whose light still holds for unchanged chunks."""
    out = args[0]
    samples = int(args[1]) if len(args) > 1 else 192
    a, span = fields(objects)
    # The seventh column says whether the vertex was buried.
    kept, light = known(a, span, args[2]) if len(args) > 2 else (np.zeros(len(a['p']), bool), None)
    s = gpu(samples)
    s.cycles.use_denoising = False
    s.cycles.sample_clamp_indirect = 6
    blockers()
    # Lamps may be linked to a few chunks; the probes of those are an object of their own.
    from tree import LIT
    own = np.zeros(len(a['p']), bool)
    for name in LIT:
        if name in span:
            own[slice(*span[name])] = True
    sets = [(probes(a, name, pick), pick) for name, pick in (('probes', ~own & ~kept), ('probes only', own & ~kept)) if pick.any()]

    def every():
        v = np.zeros((len(own), 3), 'f4')
        for o, pick in sets:
            v[pick] = run(o)
        return v
    glow = bpy.data.materials['lane'].node_tree.nodes['gain'].inputs[1]
    sky((1, 1, 1), 1.)
    glow.default_value = 0
    day = every()
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    glow.default_value = 1
    place_lamps()
    night = every()
    grey = day.mean(1)
    dark = (grey < .006) & (night.mean(1) < .004) & ~kept
    print('buried', int(dark.sum()), 'of', len(dark), 'mean sky', grey.mean().round(3))
    both = mend(heal(np.c_[day, night], a, dark), a, grey, night.mean(1))
    if light is not None:
        both[kept], dark[kept] = light[kept, :6], light[kept, 6] > 0
    np.savez(out, p=a['p'].astype('f4'), n=a['n'].astype('f4'), uv=a['uv'].astype('f4'), m=a['m'].astype('u1'), c=a['c'].astype('f4'), a=a['a'].astype('f4'), i=a['i'].astype('u4'),
             dark=dark, sky=both[:, :3].astype('f4'), lamp=both[:, 3:].astype('f4'), names=np.array(list(span)), span=np.array(list(span.values())))
    print('saved', out, os.path.getsize(out)//1000000, 'MB')

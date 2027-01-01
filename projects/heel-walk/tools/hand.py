# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Takes the left hand off "Body Female - Realistic" by Dan Ulrich, a scanned and sculpted body in Blender Studio's Human
# Base Meshes (CC0), and gives it joints, weights, colours and varnished nails.
#   blender --background --factory-startup human_base_meshes_bundle.blend --python tools/hand.py -- src/hand.json work/hand.glb
# The hand is written in millimetres of the sample: x runs from the wrist to the knuckle of the middle finger, y towards
# the thumb, z out of the palm.
import json, struct, sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

plan, target = sys.argv[sys.argv.index('--') + 1:]
BODY, FINE, FORM, SHARE = 'GEO-body_female_realistic', 3, 2, .62
# Where the joints lie, measured in the sample from the middle line of every digit: a finger bends most at its second
# joint, and the lengths of human finger bones give the others. The last point of each is the tip.
WRIST = (345, -30, 857)
JOINTS = {
    'thumb': [(338.7, -44.6, 850.1), (344.3, -91.7, 827.8), (349.4, -120.2, 806.8), (354.5, -145, 793.7)],
    'index': [(382.5, -84.5, 796.8), (401.2, -110.1, 763), (403.3, -122.8, 742.7), (409.8, -134.7, 722.2)],
    'middle': [(388, -65.4, 787.8), (411, -84.7, 747.6), (413.9, -97, 721), (420.5, -105.5, 698.8)],
    'ring': [(385.4, -44.3, 784.3), (407.6, -56.3, 745), (409, -64.9, 719.4), (413.4, -73.7, 696)],
    'little': [(381, -24, 779.3), (396.3, -23.6, 746.4), (399.7, -24.8, 729), (406.3, -26.9, 706.5)],
}
# Half the thickness at the joints and near the tip.
THICK = {'thumb': (15, 11, 9, 7.5), 'index': (11, 8.8, 7, 6), 'middle': (11, 8.8, 7, 6), 'ring': (10.5, 8.3, 6.6, 5.7), 'little': (9.5, 7.2, 5.7, 5)}
# The nails of the sample: which way they look, how long they are and half their width.
NAIL = {'thumb': ((.11, -.45, .89), 12.6, 6.1), 'index': (None, 10.6, 4.35), 'middle': (None, 11, 4.5), 'ring': (None, 10.6, 4.2), 'little': (None, 8.8, 3.4)}
# How far the varnished nails reach over the tips.
FREE = {'thumb': 1.6, 'index': 2.6, 'middle': 2.6, 'ring': 2.6, 'little': 2.2}

smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)

body = bpy.data.objects[BODY]
if BODY not in bpy.context.scene.objects: bpy.context.scene.collection.objects.link(body)
body.hide_viewport = False


def level(n):
    """Points, normals and faces of the left arm from the middle of the forearm on, at one level of detail."""
    for m in body.modifiers: m.levels = n
    bpy.context.view_layer.update(); shape = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = shape.to_mesh()
    v, normal, q = np.empty(len(me.vertices) * 3), np.empty(len(me.vertices) * 3), np.empty(len(me.polygons) * 4, int)
    me.vertices.foreach_get('co', v); me.vertex_normals.foreach_get('vector', normal); me.polygons.foreach_get('vertices', q); shape.to_mesh_clear()
    m = np.array(body.matrix_world); v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]; normal = unit(normal.reshape(-1, 3) @ m[:3, :3].T); q = q.reshape(-1, 4)
    v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) / 2; v *= 1000
    keep = (v[:, 0] > 200) & (v[:, 2] < 960) & (v[:, 2] > 690); q = q[keep[q].all(1)]; used = np.unique(q); to = np.full(len(v), -1); to[used] = np.arange(len(used))
    return v[used], normal[used], to[q]


# ---- the frame of the hand
wrist, joints = np.array(WRIST, float), {k: np.array(p, float) for k, p in JOINTS.items()}
X = unit(joints['middle'][0] - wrist); across = joints['index'][0] - joints['little'][0]; Z = unit(np.cross(X, across)); Y = np.cross(Z, X); FRAME = np.stack([X, Y, Z])
turn = lambda p: (np.asarray(p, float) - wrist) @ FRAME.T
joints = {k: turn(p) for k, p in joints.items()}


def straight(p, n=None):
    """The forearm lies in one line with the hand, and is no wider than a slim wrist."""
    share = smooth((14 - p[:, 0]) / 44)[:, None]; way = unit(np.array([(322.6, -10, 909.8)]) - np.array([(340.6, -24.9, 867.3)]))[0] @ FRAME.T; axis = np.cross(way, (-1, 0, 0)); angle = np.arcsin(np.linalg.norm(axis)); axis = unit(axis)
    a = angle * share; spin = lambda v: v * np.cos(a) + np.cross(axis, v) * np.sin(a) + axis * (v @ axis)[:, None] * (1 - np.cos(a))
    q = spin(p); slim = 1 - .13 * smooth((22 - q[:, 0]) / 46) - .1 * smooth((-18 - q[:, 0]) / 46); q[:, 1:] *= slim[:, None]
    return q if n is None else (q, unit(spin(n)))


high, highN, highQ = level(FINE); high, highN = straight(turn(high), highN @ FRAME.T)
form, _, formQ = level(FORM); form = straight(turn(form))

# ---- fewer points where the skin is even
me = bpy.data.meshes.new('hand'); me.from_pydata(form.tolist(), [], formQ.tolist()); ob = bpy.data.objects.new('hand', me); bpy.context.scene.collection.objects.link(ob)
less = ob.modifiers.new('less', 'DECIMATE'); less.ratio = SHARE; less.use_collapse_triangulate = True
bpy.context.view_layer.update(); done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); done.calc_loop_triangles()
P = np.array([v.co[:] for v in done.vertices]); F = np.array([t.vertices[:] for t in done.loop_triangles])
stay = (P[F][:, :, 0] > -150).all(1); F = F[stay]; used = np.unique(F); to = np.full(len(P), -1); to[used] = np.arange(len(used)); P, F = P[used], to[F]
# Light sees the finest level: normals, and how deep a point lies in a crease.
tree = KDTree(len(high)); [tree.insert(p, i) for i, p in enumerate(high)]; tree.balance()
edge = np.concatenate([highQ[:, [0, 1]], highQ[:, [1, 2]], highQ[:, [2, 3]], highQ[:, [3, 0]]]); around, count = np.zeros_like(high), np.zeros(len(high))
for a, b in ((0, 1), (1, 0)): np.add.at(around, edge[:, a], high[edge[:, b]]); np.add.at(count, edge[:, a], 1)
crease = ((around / count[:, None] - high) * highN).sum(1)
for _ in range(3):
    s = np.zeros(len(high)); [np.add.at(s, edge[:, a], crease[edge[:, b]]) for a, b in ((0, 1), (1, 0))]; crease = .5 * crease + .5 * s / count
N, dent = np.empty_like(P), np.empty(len(P))
for i, p in enumerate(P):
    found = tree.find_n(p, 4); w = np.array([1 / (d + .05) for _, _, d in found]); w /= w.sum(); ids = [k for _, k, _ in found]; N[i] = w @ highN[ids]; dent[i] = w @ crease[ids]
N = unit(N)

# ---- which bones hold a point: 0 the forearm, 1 the hand, then three for every digit
names = list(joints)


def near(p, name):
    """Distance to the skin around the bones of a digit."""
    best = np.full(len(p), 1e9)
    for k in range(3):
        a, b, ra, rb = joints[name][k], joints[name][k + 1], THICK[name][k], THICK[name][k + 1]; d = b - a; h = np.clip((p - a) @ d / (d @ d), 0, 1); best = np.minimum(best, np.linalg.norm(p - a - h[:, None] * d, axis=1) - ra - (rb - ra) * h)
    return best


def along(p, name, k): d = joints[name][k + 1] - joints[name][k]; return (p - joints[name][k]) @ (d / np.linalg.norm(d))


def hold(p):
    w = np.zeros((len(p), 2 + 3 * len(names))); far = np.stack([near(p, n) for n in names[1:]], 1); part = np.exp(-(far - far.min(1, keepdims=True)) / 1.8); part /= part.sum(1, keepdims=True)
    for i, n in enumerate(names):
        own = part[:, i - 1] * smooth((along(p, n, 0) + 15) / 32) * smooth(1 - (far.min(1) - 6) / 8) if i else smooth((along(p, n, 0) + 2) / 40) * smooth(1 - (near(p, n) + 1) / 13)
        second, third = smooth((along(p, n, 1) + 9) / 18), smooth((along(p, n, 2) + 7) / 14); w[:, 2 + i * 3] = own * (1 - second); w[:, 3 + i * 3] = own * second * (1 - third); w[:, 4 + i * 3] = own * second * third
    rest = np.clip(1 - w.sum(1), 0, 1); arm = smooth((12 - p[:, 0]) / 34); w[:, 0] = rest * arm; w[:, 1] = rest * (1 - arm); return w / w.sum(1, keepdims=True)


weight = hold(P); links = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); count = np.bincount(links.ravel(), minlength=len(P))
for _ in range(6):
    s = np.zeros_like(weight); [np.add.at(s, links[:, a], weight[links[:, b]]) for a, b in ((0, 1), (1, 0))]; weight = .5 * weight + .5 * s / count[:, None]

# ---- colours: paler in the palm, blood at the joints and in the tips, darker in every crease
linear = lambda h: np.array([(lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)])
tone, pale, warm = linear('a8705a'), linear('b98570'), linear('a85f4c'); C = tone + (pale - tone) * (.7 * smooth((N[:, 2] - .1) / .7))[:, None]; red = np.zeros(len(P))
for i, n in enumerate(names):
    for k, (most, reach) in enumerate(((.16 if i else 0, 20), (.3, 15), (.2, 12), (.7, 15))): red = np.maximum(red, most * smooth(1 - np.linalg.norm(P - joints[n][k], axis=1) / reach))
C += (warm - C) * red[:, None]; C *= (1 - np.clip(dent * 5.5, -.12, .42))[:, None]; print('crease', np.percentile(dent, [1, 10, 50, 90, 99]).round(4))

# ---- nails: a smooth plate through the sculpted one, whose sides go under the skin
ball = BVHTree.FromPolygons([Vector(p) for p in high], highQ.tolist()); nails = {'p': [], 'n': [], 'w': [], 'f': []}; ACROSS, ALONG = 12, 16
for i, n in enumerate(names):
    a, b = joints[n][2], joints[n][3]; way = unit(b - a); look, long, half = NAIL[n]
    back = FRAME @ np.array(look) if look else np.cross(np.cross(joints[n][1] - joints[n][0], way), way); back = unit(back - (back @ way) * way); back = back if look or back[2] < 0 else -back
    # Turn it until both sides of the plate lie equally deep.
    top = lambda x, y, up, side: (lambda hit: None if hit[0] is None else float((np.array(hit[0]) - b) @ up))(ball.ray_cast(Vector(b - way * x + side * y + up * 30), Vector(-up)))
    for _ in range(12):
        side = np.cross(way, back); l, r = (np.mean([top(x, s * half * .6, back, side) or 0 for x in (long * .4, long * .6)]) for s in (-1, 1)); back = unit(back + side * (r - l) / (1.2 * half) * -.5)
    side = np.cross(way, back)
    row, line = [], []
    for x in np.linspace(1.6, long - 1.5, 12):
        for y in np.linspace(-.62, .62, 9) * half:
            h = top(x, y, back, side)
            if h is not None: row.append([1, x, x * x, y * y, y * y * x]); line.append(h)
    fit, *_ = np.linalg.lstsq(np.array(row), np.array(line), rcond=None); print(n, 'nail', back.round(2), fit.round(3), 'off by', np.abs(np.array(row) @ fit - line).max().round(2))
    start = len(nails['p']) and sum(len(p) for p in nails['p']); grid = np.empty((ALONG + 1, ACROSS + 1, 3))
    for k in range(ALONG + 1):
        for c in range(ACROSS + 1):
            u = c / ACROSS * 2 - 1; root, end = long - 2.6 * u * u, -FREE[n] + (3.6 if i else 2.6) * u * u; x = root + (end - root) * k / ALONG; over = np.clip(-x / FREE[n], 0, 1); y = u * half * 1.04 * (1 - .13 * over ** 1.5) * (1 - .1 * smooth(1 - (long - x) / 3) * abs(u))
            on = max(x, .6); h = fit @ [1, on, on * on, y * y, y * y * on] + (on - x) * -.1 + .28; grid[k, c] = b - way * x + side * y + back * h
    n1 = np.cross(np.gradient(grid, axis=0), np.gradient(grid, axis=1)); n1 = unit(n1); n1 *= np.sign((n1 @ back))[..., None]; flat = grid.reshape(-1, 3); up = n1.reshape(-1, 3); m = len(flat); w = np.zeros((2 * m, weight.shape[1])); w[:, 4 + i * 3] = 1
    nails['p'].append(np.concatenate([flat, flat - up * .5])); nails['n'].append(np.concatenate([up, -up])); nails['w'].append(w); at = lambda under, k, c: start + under * m + k * (ACROSS + 1) + c; flip = np.cross(grid[1, 1] - grid[0, 1], grid[0, 2] - grid[0, 1]) @ back > 0
    for k in range(ALONG):
        for c in range(ACROSS):
            for under in (0, 1): p, q, r, s = at(under, k, c), at(under, k, c + 1), at(under, k + 1, c), at(under, k + 1, c + 1); nails['f'] += [(p, r, q), (q, r, s)] if flip != bool(under) else [(p, q, r), (q, s, r)]
    for c in range(ACROSS): p, q, r, s = at(0, ALONG, c), at(0, ALONG, c + 1), at(1, ALONG, c), at(1, ALONG, c + 1); nails['f'] += [(p, r, q), (q, r, s)] if flip else [(p, q, r), (q, s, r)]
NP, NN, NW = (np.concatenate(nails[k]) for k in 'pnw')

# ---- one file for the page, and the joints for whoever only moves
blob, gltf = bytearray(), {'asset': {'version': '2.0', 'generator': 'tools/hand.py'}, 'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': [], 'meshes': [], 'materials': [{'name': 'skin'}, {'name': 'varnish'}], 'accessors': [], 'bufferViews': []}


def put(data, kind, form, whole=False):
    while len(blob) % 4: blob.append(0)
    gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': data.nbytes}); blob.extend(data.tobytes()); a = {'bufferView': len(gltf['bufferViews']) - 1, 'componentType': form, 'count': len(data), 'type': kind}
    if kind == 'VEC3' and form == 5126: a.update(min=data.min(0).tolist(), max=data.max(0).tolist())
    if whole: a['normalized'] = True
    gltf['accessors'].append(a); return len(gltf['accessors']) - 1


for k, (name, p, normal, colour, w, f) in enumerate((('skin', P, N, C, weight, F), ('nails', NP, NN, np.ones_like(NP), NW, np.array(nails['f'])))):
    best = np.argsort(-w, axis=1)[:, :4]; share = np.take_along_axis(w, best, 1); share /= share.sum(1, keepdims=True); best = np.where(share > 0, best, 0)
    attributes = {'POSITION': put(p.astype('<f4'), 'VEC3', 5126), 'NORMAL': put(normal.astype('<f4'), 'VEC3', 5126), 'JOINTS_0': put(best.astype('u1'), 'VEC4', 5121), 'WEIGHTS_0': put(share.astype('<f4'), 'VEC4', 5126)}
    if k == 0: attributes['COLOR_0'] = put(np.concatenate([np.clip(colour, 0, 1), np.ones((len(p), 1))], 1).astype('<f4'), 'VEC4', 5126)
    gltf['meshes'].append({'name': name, 'primitives': [{'attributes': attributes, 'indices': put(f.astype('<u2').reshape(-1, 1), 'SCALAR', 5123), 'material': k}]}); gltf['nodes'].append({'name': name, 'mesh': k}); print(name, len(p), 'points', len(f), 'triangles')
gltf['buffers'] = [{'byteLength': len(blob)}]; text = json.dumps(gltf).encode(); text += b' ' * (-len(text) % 4); blob += b'\0' * (-len(blob) % 4)
with open(target, 'wb') as file: file.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))
with open(plan, 'w') as file: file.write('{\n' + ',\n'.join(f'  "{n}": {json.dumps(joints[n].round(1).tolist())}' for n in names) + '\n}\n')
for n in names: print(n, joints[n].round(1).tolist())

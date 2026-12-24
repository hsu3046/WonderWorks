# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Photograph leaf clusters into one atlas. The forest is built from these cards.
# blender -b --python scripts/bake-foliage.py -- <folder of Poly Haven glTF models> <output folder>
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector

models, out = sys.argv[sys.argv.index('--') + 1:][:2]
SIZE = 2048
os.makedirs(out, exist_ok=True)

# name: (x, y, width, height) in the atlas, measured from the top left
TILES = {
    'palm': (0, 0, 1024, 512), 'treefern': (1024, 0, 1024, 512),
    'broad': (0, 512, 512, 512), 'broad2': (512, 512, 512, 512), 'fine': (1024, 512, 512, 512), 'fine2': (1536, 512, 512, 512),
    'spiky': (0, 1024, 512, 512), 'spiky2': (512, 1024, 512, 512), 'anthurium': (1024, 1024, 512, 512), 'calathea': (1536, 1024, 512, 512),
    'fern': (0, 1536, 512, 512), 'fine3': (512, 1536, 512, 512), 'vine': (1024, 1536, 512, 512), 'reed': (1536, 1536, 512, 512),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def bring(name, wanted):
    reset()
    bpy.ops.import_scene.gltf(filepath=f'{models}/{name}/{name}.gltf')
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        if not any(w in o.name for w in wanted):
            bpy.data.objects.remove(o)
    return [o for o in bpy.data.objects if o.type == 'MESH']


def lump(o, centre, radius, seed):
    """Keep one bough of a tree: every face near `centre`, with an uneven edge."""
    rng = random.Random(seed)
    waves = [(Vector([rng.uniform(-1, 1) for _ in range(3)]).normalized(), rng.uniform(3, 7), rng.uniform(0, 6)) for _ in range(5)]
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    doomed = []
    for f in b.faces:
        p = o.matrix_world @ f.calc_center_median() - centre
        d = p.normalized() if p.length else Vector((0, 0, 1))
        edge = 1 + .13 * sum(math.sin(d.dot(w) * k + a) for w, k, a in waves)
        if p.length > radius * edge:
            doomed.append(f)
    bmesh.ops.delete(b, geom=doomed, context='FACES')
    b.to_mesh(o.data)
    b.free()


def material(name, hue):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    bsdf = n.nodes['Principled BSDF']
    colour = n.nodes.new('ShaderNodeVertexColor')
    colour.layer_name = 'Col'
    n.links.new(colour.outputs[0], bsdf.inputs['Base Color'])
    return m


def mesh(name, verts, faces, colours):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    layer = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(colours):
        layer.data[i].color = (*c, 1)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material(name, 0))
    return o


def blade(verts, faces, cols, base, along, side, up, length, width, droop, colour, folds=5, fold=.35):
    """One leaflet: a folded strip that tapers and hangs."""
    start = len(verts)
    for i in range(folds + 1):
        t = i / folds
        p = base + along * (length * t) - Vector((0, 0, 1)) * (droop * length * t * t)
        w = width * (math.sin(math.pi * min(1, .12 + t * .88)) ** .8) * (1 - .35 * t)
        shade = .72 + .4 * t
        for s in (-1, 0, 1):
            verts.append(p + side * (w * s) + up * (abs(s) * w * fold))
            cols.append(tuple(c * shade * (1.18 if s == 0 else 1) for c in colour))
    for i in range(folds):
        for s in range(2):
            a = start + i * 3 + s
            faces.append((a, a + 1, a + 4, a + 3))


def frond(kind, seed):
    """A palm or tree-fern frond lying along +x, seen from above."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    up = Vector((0, 0, 1))
    pairs = 52 if kind == 'palm' else 34
    spine = lambda t: Vector((-1 + 2 * t, .05 * math.sin(t * 2.4), .1 * math.sin(t * 2.2) - .22 * t * t))
    for i in range(24):
        a, b = spine(i / 24), spine((i + 1) / 24)
        w = .011 * (1 - .8 * i / 24)
        k = len(verts)
        verts += [a + Vector((0, -w, .01)), a + Vector((0, w, .01)), b + Vector((0, w, .01)), b + Vector((0, -w, .01))]
        cols += [(.10, .09, .03)] * 4
        faces.append((k, k + 1, k + 2, k + 3))
    for i in range(pairs):
        t = .1 + .9 * i / (pairs - 1)
        base = spine(t)
        for s in (-1, 1):
            green = rng.uniform(.75, 1.2)
            if kind == 'palm':
                length = .46 * (math.sin(math.pi * (.14 + .82 * t)) ** .7) * rng.uniform(.88, 1.08)
                angle = math.radians(66 - 42 * t + rng.uniform(-6, 6))
                along = Vector((math.cos(angle), s * math.sin(angle), rng.uniform(-.1, .2))).normalized()
                side = along.cross(up).normalized()
                blade(verts, faces, cols, base, along, side, up, length, .0125, rng.uniform(.05, .4), (.045 * green, .10 * green, .022 * green))
            else:
                length = .4 * (math.sin(math.pi * (.12 + .86 * t)) ** .8) * rng.uniform(.93, 1.05)
                angle = math.radians(78 - 22 * t)
                along = Vector((math.cos(angle), s * math.sin(angle), rng.uniform(-.05, .08))).normalized()
                side = along.cross(up).normalized()
                count = max(5, int(26 * length / .4))
                for j in range(count):
                    u = (j + .5) / count
                    p = base + along * (length * u) - up * (.12 * length * u * u)
                    size = .036 * (1 - u) ** .6 + .005
                    for q in (-1, 1):
                        d = (side * q + along * .35).normalized()
                        blade(verts, faces, cols, p, d, d.cross(up).normalized(), up, size, .0062 * (1 - .5 * u), .25, (.05 * green, .115 * green, .024 * green), folds=2)
    return [mesh(kind, verts, faces, cols)]


def hanging(seed):
    """Vines and aerial roots that hang from the bank."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(26):
        x, y, z = rng.uniform(-.85, .85), rng.uniform(-.1, .1), 1.0
        length, sway = rng.uniform(.6, 1.9), rng.uniform(-.12, .12)
        steps = int(length / .045)
        for i in range(steps):
            t = i / steps
            p = Vector((x + sway * math.sin(t * 3 + x * 9), y, z - length * t))
            w = .004
            k = len(verts)
            verts += [p + Vector((-w, 0, 0)), p + Vector((w, 0, 0)), p + Vector((w, 0, -.05)), p + Vector((-w, 0, -.05))]
            cols += [(.05, .045, .02)] * 4
            faces.append((k, k + 1, k + 2, k + 3))
            if rng.random() < .78:
                a = rng.uniform(0, 2 * math.pi)
                along = Vector((math.cos(a), math.sin(a) * .5, rng.uniform(-.8, -.1))).normalized()
                side = along.cross(Vector((0, -1, 0))).normalized()
                g = rng.uniform(.6, 1.25)
                blade(verts, faces, cols, p, along, side, Vector((0, -1, 0)), rng.uniform(.05, .105) * (1 - .4 * t), .022, .2, (.05 * g, .105 * g, .02 * g), folds=3, fold=.15)
    return [mesh('vine', verts, faces, cols)]


def reeds(seed):
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(120):
        a, r = rng.uniform(0, 2 * math.pi), rng.uniform(0, .16)
        base = Vector((r * math.cos(a), r * math.sin(a), -.95))
        lean = Vector((math.cos(a), math.sin(a), 0)) * rng.uniform(.05, .75) + Vector((rng.uniform(-.2, .2), 0, 1))
        along = lean.normalized()
        side = along.cross(Vector((rng.uniform(-.4, .4), -1, 0))).normalized()
        g = rng.uniform(.6, 1.2)
        blade(verts, faces, cols, base, along, side, side.cross(along).normalized(), rng.uniform(.9, 1.95), .012, rng.uniform(.05, .45), (.075 * g, .105 * g, .03 * g), folds=8, fold=.3)
    return [mesh('reed', verts, faces, cols)]


def shoot(objects, view, box, size, margin=1.04):
    """Colour, normal and depth of cover, each as floats from 0 to 1."""
    points = np.array([o.matrix_world @ v.co for o in objects for v in o.data.vertices])
    back = Vector(view).normalized()
    right = (Vector((0, 1, 0)) if abs(back.z) > .99 else Vector((0, 0, 1))).cross(back).normalized()
    up = back.cross(right)
    if box is None:
        u, v = points @ np.array(right), points @ np.array(up)
        centre = right * float((u.min() + u.max()) / 2) + up * float((v.min() + v.max()) / 2)
        scale = max(np.ptp(u), np.ptp(v) * size[0] / size[1]) * margin
    else:
        centre, scale = box
        centre = right * right.dot(centre) + up * up.dot(centre)
    depth = points @ np.array(back)
    camera = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    camera.data.type, camera.data.ortho_scale, camera.data.clip_end = 'ORTHO', scale, 100
    camera.matrix_world = Matrix.Translation(centre + back * (float(depth.max()) + 5)) @ Matrix((right, up, back)).transposed().to_4x4()
    bpy.context.collection.objects.link(camera)
    scene = bpy.context.scene
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.transparent_max_bounces = 24, False, 64
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = 'Raw'
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode, scene.render.image_settings.color_depth = 'RGBA', '32'
    result = []
    done = set()
    for m in {m for o in objects for m in o.data.materials}:
        nodes, links = m.node_tree.nodes, m.node_tree.links
        bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        colour = bsdf.inputs['Base Color'].links[0].from_socket
        alpha = bsdf.inputs['Alpha'].links[0].from_socket if bsdf.inputs['Alpha'].links else None
        light, clear, blend = (nodes.new(t) for t in ('ShaderNodeEmission', 'ShaderNodeBsdfTransparent', 'ShaderNodeMixShader'))
        output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
        geometry, shift, cover = nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeVectorMath'), nodes.new('ShaderNodeAmbientOcclusion')
        shift.operation = 'MULTIPLY_ADD'
        links.new(geometry.outputs['Normal'], shift.inputs[0])
        shift.inputs[1].default_value = shift.inputs[2].default_value = (.5, .5, .5)
        cover.inputs['Distance'].default_value = scale * .16
        cover.samples = 8
        blend.inputs[0].default_value = 1
        if alpha:
            links.new(alpha, blend.inputs[0])
        links.new(clear.outputs[0], blend.inputs[1])
        links.new(light.outputs[0], blend.inputs[2])
        links.new(blend.outputs[0], output.inputs[0])
        m['light'] = light.name
        done.add((m, light, colour, shift.outputs[0], cover.outputs['AO']))
    for pick in range(3):
        for m, light, *sources in done:
            m.node_tree.links.new(sources[pick], light.inputs[0])
        scene.render.filepath = f'{out}/_tile.exr'
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(f'{out}/_tile.exr')
        image.colorspace_settings.name = 'Non-Color'
        pixels = np.empty(size[0] * size[1] * 4, np.float32)
        image.pixels.foreach_get(pixels)
        bpy.data.images.remove(image)
        result.append(pixels.reshape(size[1], size[0], 4)[::-1])
    colour, normal, cover = result
    a = np.maximum(colour[..., 3:], 1e-4)
    n = (normal[..., :3] / a) * 2 - 1
    n = np.stack([n @ np.array(right), n @ np.array(up), n @ np.array(back)], -1)
    n *= np.where(n[..., 2:] < 0, -1, 1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4)
    return colour[..., :3] / a, colour[..., 3], n, cover[..., 0] / a[..., 0]


def spread(image, alpha, rounds=48):
    """Push leaf colour out into the empty pixels, so that smaller mip levels keep no dark rim."""
    image, known = image.copy(), alpha > .4
    for _ in range(rounds):
        total, weight = np.zeros_like(image), np.zeros(known.shape, np.float32)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = np.roll(known, (dy, dx), (0, 1))
            total += np.roll(image, (dy, dx), (0, 1)) * k[..., None]
            weight += k
        grow = ~known & (weight > 0)
        image[grow] = total[grow] / weight[grow][:, None]
        known |= grow
    if known.any():
        image[~known] = image[known].mean(0)
    return image


def tree(name, wanted, view=(0, -1, .25), lumps=None):
    objects = bring(name, wanted)
    if lumps:
        for o in objects:
            lump(o, Vector(lumps[0]), lumps[1], lumps[2])
    return objects, view


JOBS = {
    'palm': lambda: (frond('palm', 3), (0, 0, 1)),
    'treefern': lambda: (frond('treefern', 5), (0, 0, 1)),
    'broad': lambda: tree('pachira_aquatica_01', ['leaves_d'], (0, -1, .35)),
    'broad2': lambda: tree('pachira_aquatica_01', ['leaves_c'], (.5, -1, .6)),
    'fine': lambda: tree('island_tree_02', ['island'], (0, -1, .3), ((-1.1, -.6, 1.9), .8, 1)),
    'fine2': lambda: tree('island_tree_02', ['island'], (.3, -1, .5), ((.9, -.9, 2.1), .85, 2)),
    'fine3': lambda: tree('island_tree_02', ['island'], (-.4, -.6, 1), ((0, .2, 2.6), .9, 3)),
    'spiky': lambda: tree('shrub_02', ['shrub_02_a']),
    'spiky2': lambda: tree('shrub_02', ['shrub_02_c'], (0, -1, .7)),
    'anthurium': lambda: tree('anthurium_botany_01', ['anthurium_botany_01_a'], (0, -1, .9)),
    'calathea': lambda: tree('calathea_orbifolia_01', ['calathea_orbifolia_01_a'], (0, -1, .9)),
    'fern': lambda: tree('fern_02', ['fern'], (0, -.35, 1)),
    'vine': lambda: (hanging(8), (0, -1, 0)),
    'reed': lambda: (reeds(4), (0, -1, 0)),
}
FIXED = {'palm': (Vector((0, 0, 0)), 2.04), 'treefern': (Vector((0, 0, 0)), 2.04), 'vine': (Vector((0, 0, 0)), 2.0)}

colour = np.zeros((SIZE, SIZE, 4), np.float32)
detail = np.zeros((SIZE, SIZE, 4), np.float32)
detail[...] = (.5, .5, 1, 1)
for name, job in JOBS.items():
    x, y, w, h = TILES[name]
    objects, view = job()
    # Keep a clear border, or neighbouring clusters bleed into each other far away.
    border = 8
    rgb, alpha, normal, cover = shoot(objects, view, FIXED.get(name), (w - 2 * border, h - 2 * border))
    pad = lambda a, value=0: np.pad(a, ((border, border), (border, border)) + ((0, 0),) * (a.ndim - 2), constant_values=value)
    alpha = pad(alpha)
    rgb, normal, cover = (spread(pad(a), alpha) for a in (rgb, normal, cover[..., None]))
    colour[y:y + h, x:x + w, :3], colour[y:y + h, x:x + w, 3] = rgb, alpha
    detail[y:y + h, x:x + w, :2], detail[y:y + h, x:x + w, 2] = normal[..., :2] * .5 + .5, cover[..., 0]
    print('TILE', name, 'mean', [round(float(v), 3) for v in rgb[alpha > .5].mean(0)], 'cover', round(float((alpha > .5).mean()), 3))


def save(name, pixels):
    image = bpy.data.images.new(name, SIZE, SIZE, alpha=True, float_buffer=False)
    image.colorspace_settings.name = 'Non-Color'
    image.alpha_mode = 'CHANNEL_PACKED'
    image.pixels.foreach_set(np.clip(pixels[::-1], 0, 1).astype(np.float32).ravel())
    image.filepath_raw, image.file_format = f'{out}/{name}.png', 'PNG'
    image.save()


rgb = np.clip(colour[..., :3], 0, 1)
colour[..., :3] = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)
save('leaves', colour)
save('leaves-detail', detail)
os.remove(f'{out}/_tile.exr')

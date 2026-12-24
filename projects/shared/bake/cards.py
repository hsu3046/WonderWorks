# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Photographs plants in Blender and packs the pictures into one atlas: colour with a cut-out in one
# file, surface direction and light that gets this deep in the other. Works build trees from it.
# Run a work's own bake-foliage.py; it names the plants and calls pack().
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector

models, out = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(out, exist_ok=True)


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
    # Blender measures the longer side of the picture, `scale` its width.
    camera.data.type, camera.data.ortho_scale, camera.data.clip_end = 'ORTHO', scale * max(1, size[1] / size[0]), 100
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


def save(name, pixels):
    size = pixels.shape[0]
    image = bpy.data.images.new(name, size, size, alpha=True, float_buffer=False)
    image.colorspace_settings.name = 'Non-Color'
    image.alpha_mode = 'CHANNEL_PACKED'
    image.pixels.foreach_set(np.clip(pixels[::-1], 0, 1).astype(np.float32).ravel())
    image.filepath_raw, image.file_format = f'{out}/{name}.png', 'PNG'
    image.save()


def pack(tiles, jobs, fixed, size=2048):
    """`tiles` gives each picture its place, `jobs` returns the objects and the view for it."""
    colour = np.zeros((size, size, 4), np.float32)
    detail = np.zeros((size, size, 4), np.float32)
    detail[...] = (.5, .5, 1, 1)
    for name, job in jobs.items():
        x, y, w, h = tiles[name]
        objects, view = job()
        # Keep a clear border, or neighbouring clusters bleed into each other far away.
        border = 8
        rgb, alpha, normal, cover = shoot(objects, view, fixed.get(name), (w - 2 * border, h - 2 * border))
        pad = lambda a, value=0: np.pad(a, ((border, border), (border, border)) + ((0, 0),) * (a.ndim - 2), constant_values=value)
        alpha = pad(alpha)
        rgb, normal, cover = (spread(pad(a), alpha) for a in (rgb, normal, cover[..., None]))
        colour[y:y + h, x:x + w, :3], colour[y:y + h, x:x + w, 3] = rgb, alpha
        detail[y:y + h, x:x + w, :2], detail[y:y + h, x:x + w, 2] = normal[..., :2] * .5 + .5, cover[..., 0]
        print('TILE', name, 'mean', [round(float(v), 3) for v in rgb[alpha > .5].mean(0)], 'cover', round(float((alpha > .5).mean()), 3))

    rgb = np.clip(colour[..., :3], 0, 1)
    colour[..., :3] = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)
    save('leaves', colour)
    save('leaves-detail', detail)
    os.remove(f'{out}/_tile.exr')

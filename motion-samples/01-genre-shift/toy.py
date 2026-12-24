"""Scene 2, toy commercial. A bouncing ball sings the line. Frames 0-162, one beat is 27 frames."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import bl  # noqa: E402

o = bl.arguments()
scene = bl.reset(o, bounces=6)
cam = bl.camera(scene)
runs = bl.glyphs()
QUESTION = o["mode"] == "question"
BEAT = 27
RADIUS = 0.78
PALETTE = ["#FF4B3E", "#FFF6E5", "#18A8F0", "#FF7DB8", "#12B886", "#FF8A1E", "#7A5CFF"]


def plastic(name, color):
    m = bl.material(name, bl.srgb(color), rough=0.30, coat=0.6)
    return m


paints = [plastic(f"plastic {i}", c) for i, c in enumerate(PALETTE)]
red = plastic("ball", "#E5261F")


EYE = Vector((0, -23.2, 6.2))
AIM = Vector((0, 0, -0.55))
if not QUESTION:
    cam.location = EYE
    bl.look_at(cam, AIM)
VIEW = cam.rotation_euler.to_matrix()


def at_camera(sx, sy, pixels):
    """World position where the ball shows this screen radius around a pixel."""
    d = bl.DISTANCE * RADIUS * 100 / pixels
    k = d / bl.DISTANCE / 100
    return EYE + VIEW @ Vector(((sx - 960) * k, (540 - sy) * k, -d))


# Backdrop: a sweep with a turning sunburst.
profile = [(-40, -12.0), (3.2, -12.0)]
for i in range(1, 17):
    a = i / 16 * math.pi / 2
    profile.append((3.2 + 3.2 * math.sin(a), -12.0 + 3.2 * (1 - math.cos(a))))
profile.append((6.4, 24))
verts, faces = [], []
for x in (-40, 40):
    verts += [(x, y, z) for y, z in profile]
n = len(profile)
for i in range(n - 1):
    faces.append((i, i + 1, n + i + 1, n + i))
mesh = bpy.data.meshes.new("sweep")
mesh.from_pydata(verts, [], faces)
for polygon in mesh.polygons:
    polygon.use_smooth = True
sweep = bpy.data.objects.new("sweep", mesh)
scene.collection.objects.link(sweep)
burst = bl.material("sunburst", rough=0.62)
tree = burst.node_tree
nodes, link = tree.nodes, tree.links.new
where = nodes.new("ShaderNodeNewGeometry")
split = nodes.new("ShaderNodeSeparateXYZ")
link(where.outputs["Position"], split.inputs["Vector"])
angle = nodes.new("ShaderNodeMath")
angle.operation = "ARCTAN2"
link(split.outputs["Z"], angle.inputs[0])
link(split.outputs["X"], angle.inputs[1])
turn = nodes.new("ShaderNodeMath")
turn.operation = "ADD"
link(angle.outputs["Value"], turn.inputs[0])
wave = nodes.new("ShaderNodeMath")
wave.operation = "MULTIPLY"
wave.inputs[1].default_value = 9
link(turn.outputs["Value"], wave.inputs[0])
sine = nodes.new("ShaderNodeMath")
sine.operation = "SINE"
link(wave.outputs["Value"], sine.inputs[0])
hard = nodes.new("ShaderNodeMapRange")
hard.inputs["From Min"].default_value, hard.inputs["From Max"].default_value = -0.03, 0.03
link(sine.outputs["Value"], hard.inputs["Value"])
blend = nodes.new("ShaderNodeMix")
blend.data_type = "RGBA"
blend.inputs[6].default_value = (*bl.srgb("#FFC21F"), 1)
blend.inputs[7].default_value = (*bl.srgb("#FFB100"), 1)
link(hard.outputs["Result"], blend.inputs[0])
link(blend.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
mesh.materials.append(burst)
for f in (0, 162):
    turn.inputs[1].default_value = f / 162 * 0.55
    turn.inputs[1].keyframe_insert("default_value", frame=f)


def slab(name, z, y, width, depth, height, color):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y, z - height / 2))
    box = bpy.context.object
    box.scale = (width, depth, height)
    bpy.ops.object.transform_apply(scale=True)
    m = box.modifiers.new("round", "BEVEL")
    m.width, m.segments = 0.22, 8
    for polygon in box.data.polygons:
        polygon.use_smooth = True
    box.data.materials.append(plastic(name, color))
    return box


def soft(letter, paint):
    bl.soften(letter, voxel=0.028, rounds=9, factor=0.6, keep=0.22)
    letter.data.materials.clear()
    letter.data.materials.append(paint)


words = []
if QUESTION:
    mark = bl.letters(scene, runs["noirq"], 1240, 960, 975, depth=0.60, extrude=0.60, resolution=12)
    for letter in mark:
        soft(letter, paints[0])
else:
    top_y, top_z = 1.6, 0.35
    low_y, low_z = -1.5, -2.75
    slab("step high", top_z, top_y + 0.3, 19.2, 2.6, 6, "#FF7DB8")
    slab("step low", low_z, low_y - 0.1, 24, 3.6, 6, "#18A8F0")
    # No orange in front of the sunburst and no pink in front of the pink step.
    rows = (("toy1", 236, top_y, top_z, (0, 1), (0, 1, 2, 3, 4, 6)),
            ("toy2", 184, low_y, low_z, (2, 3), (6, 0, 1, 2, 4, 5)))
    for name, size, y, z, order, colors in rows:
        count = 0
        glyphs = bl.letters(scene, runs[name], size, 960, 540, depth=y, extrude=0.30, resolution=10)
        for letter in glyphs:
            letter.location.z = z
            soft(letter, paints[colors[count % len(colors)]])
            # Every letter stands on its own lowest point, so the q keeps its tail above the step.
            low = min(v.co.y for v in letter.data.vertices)
            for v in letter.data.vertices:
                v.co.y -= low
            count += 1
        for w, number in enumerate(order):
            members = [g for g in glyphs if g["word"] == w]
            top = max(z + v.co.y for g in members for v in g.data.vertices)
            x0 = min(g.location.x + min(v.co.x for v in g.data.vertices) for g in members)
            x1 = max(g.location.x + max(v.co.x for v in g.data.vertices) for g in members)
            words.append({"letters": members, "center": (x0 + x1) / 2, "top": top, "y": y, "half": (x1 - x0) / 2})

bpy.ops.mesh.primitive_uv_sphere_add(radius=RADIUS, segments=96, ring_count=48)
ball = bpy.context.object
ball.data.polygons.foreach_set("use_smooth", [True] * len(ball.data.polygons))
ball.data.materials.append(red)

# Softboxes.
for at, size, power, color in (
    ((-9, -13, 12), 9, 2600, (1, 0.97, 0.92)),
    ((11, -10, 5), 7, 900, (0.93, 0.96, 1)),
    ((0, -16, -3), 12, 420, (1, 0.9, 0.85)),
):
    data = bpy.data.lights.new("softbox", "AREA")
    data.shape, data.size, data.energy, data.color = "DISK", size, power, color
    box = bpy.data.objects.new("softbox", data)
    scene.collection.objects.link(box)
    box.location = at
    bl.look_at(box, (0, 0, 0))
world = bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 0.93, 0.82, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55

if QUESTION:
    ball.hide_render = True
    letter = mark[0]
    for f in range(-1, 166):
        # A small jelly wobble when the bands lock. The outline must rest exactly on its neighbors.
        t = max(0, f - 20)
        w = 0.05 * math.exp(-t / 10) * math.sin(t * 0.55)
        bl.key(letter, f, scale=(1 + w, 1 - w, 1))
    bl.render(scene, o)
    raise SystemExit

HITS = [BEAT, BEAT * 2, BEAT * 3, BEAT * 4]
POPS = [4, HITS[0] + 5, HITS[1] + 5, HITS[2] + 5]
G = 0.0125  # units per frame squared at a one-beat hop, adjusted per hop below


def squash(word, letter, f, hit):
    """Springy flattening that travels outward from the ball."""
    delay = abs(letter.location.x - word["center"]) / max(0.5, word["half"]) * 4
    t = f - hit - delay
    if t < 0:
        return 0.0
    return 0.46 * math.exp(-t / 7.5) * math.cos(2 * math.pi * t / 15)


contact = [Vector((w["center"], w["y"], w["top"] + RADIUS)) for w in words]
start = at_camera(960, 440, 130)
finish = at_camera(1240, 540, 330)


def ball_at(f):
    if f <= HITS[0]:
        p = f / HITS[0]
        a, b = start, contact[0]
        lift = 0.9
    elif f <= HITS[3]:
        i = min(2, int((f - HITS[0]) // BEAT))
        p = (f - HITS[i]) / BEAT
        a, b = contact[i], contact[i + 1]
        lift = 2.3
    else:
        p = (f - HITS[3]) / (162 - HITS[3])
        a, b = contact[3], finish
        lift = 4.4
    across = a.lerp(b, p)
    if f > HITS[3]:
        # Fly at the lens: depth accelerates, the screen position eases to its mark.
        q = p ** 2.1
        across = a.lerp(b, q)
        lift *= (1 - p) ** 0.8
    if f <= HITS[0]:
        across = a.lerp(b, bl.mix(p, 1 - (1 - p) ** 2.2, 0.75))
        across.z = bl.mix(a.z, b.z, p ** 2.4)
        lift = 0.0 if p > 1 else lift * math.sin(p * math.pi) * 0.4
        return across + Vector((0, 0, lift))
    return across + Vector((0, 0, lift * 4 * p * (1 - p)))


random.seed(7)
bits = []
shapes = []
for kind in range(3):
    if kind == 0:
        bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.055)
    elif kind == 1:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, segments=24, ring_count=12)
    else:
        bpy.ops.mesh.primitive_cube_add(size=0.2)
        edge = bpy.context.object.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments = 0.05, 4
        bpy.ops.object.modifier_apply(modifier="edge")
    shapes.append(bpy.context.object.data)
    bpy.data.objects.remove(bpy.context.object)
for shape in shapes:
    shape.polygons.foreach_set("use_smooth", [True] * len(shape.polygons))
for i, hit in enumerate(HITS):
    for j in range(16):
        mesh = shapes[j % 3].copy()
        mesh.materials.append(paints[(i + j) % len(paints)])
        bit = bpy.data.objects.new("bit", mesh)
        scene.collection.objects.link(bit)
        a = j / 16 * 2 * math.pi + random.uniform(-0.15, 0.15)
        speed = random.uniform(0.10, 0.22)
        bits.append((bit, hit, contact[i] - Vector((0, 0.3, RADIUS)),
                     Vector((math.cos(a) * speed, -abs(random.uniform(0.02, 0.12)), 0.13 + abs(math.sin(a)) * speed * 0.8)),
                     Vector([random.uniform(-0.2, 0.2) for _ in range(3)])))

for f in range(-1, 164):
    position = ball_at(max(0, min(162, f)))
    before, after = ball_at(max(0, min(162, f - 0.5))), ball_at(max(0, min(162, f + 0.5)))
    stretch = min(0.20, abs((after - before).z) * 0.55)
    flat = max((0.21 * max(0.0, 1 - abs(f - h) / 3.0) for h in HITS), default=0)
    s = 1 + stretch - flat
    if f > 146 or f < 2:
        s = 1.0
    bl.key(ball, f, loc=position - Vector((0, 0, RADIUS * flat)), scale=(s ** -0.5, s ** -0.5, s))
    for number, word in enumerate(words):
        for k, letter in enumerate(word["letters"]):
            grow = bl.spring(f, POPS[number] + k * 1.6, period=22, decay=6.5)
            tall = grow * (1 - squash(word, letter, f, HITS[number]))
            jump = 0.0
            if f > 116:  # everybody celebrates, left to right
                t = f - 117 - (letter.location.x + 9) * 0.75
                if 0 <= t <= 20:
                    jump = 0.85 * 4 * (t / 20) * (1 - t / 20)
                elif t > 20:
                    tall *= 1 - 0.20 * math.exp(-(t - 20) / 5) * math.cos((t - 20) * 0.55)
            wide = max(0.001, tall) ** -0.45 if tall > 0.05 else 0.001
            wide = min(wide, 1.5) * min(1.0, max(0.0, f - POPS[number] - k * 1.6) / 3) + 0.001
            base = word["base"] = word.get("base", {})
            home = base.setdefault(k, letter.location.copy())
            bl.key(letter, f, loc=home + Vector((0, 0, jump)), scale=(wide, max(0.001, tall), wide))
    for bit, hit, origin, velocity, spin in bits:
        t = f - hit
        live = 0 <= t <= 44
        size = min(1.0, t / 2) * (1 - bl.smooth(t, 30, 44)) if live else 0.0001
        place = origin + velocity * t + Vector((0, 0, -0.0052 * t * t)) if live else Vector((0, 60, 0))
        bl.key(bit, f, loc=place, rot=tuple(spin * t), scale=(size + 0.0001,) * 3)
bl.render(scene, o)

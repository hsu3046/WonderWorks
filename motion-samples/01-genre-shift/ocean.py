"""Scene 4, romance. A low sun, two boats that find each other, petals on the air. Frames 0-162."""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import bl  # noqa: E402

o = bl.arguments()
scene = bl.reset(o, bounces=5)
cam = bl.camera(scene)
HEIGHT = 2.2
HORIZON = 620  # pixel row
FOCAL = 2400  # pixels: 24 units of distance show 1 unit as 100 px
cam.location = (0, 0, HEIGHT)
pitch = math.atan((HORIZON - 540) / FOCAL)
cam.rotation_euler = (math.pi / 2 + pitch, 0, 0)
cam.data.clip_start = 0.05
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 90
cam.data.dof.aperture_fstop = 0.9
cam.data.dof.aperture_blades = 7


def elevation(row):
    return pitch + math.atan((540 - row) / FOCAL)


# Sky and sun live in the world shader so the water reflects exactly what we see.
world = bpy.data.worlds.new("evening")
scene.world = world
world.use_nodes = True
world.cycles.sampling_method = "MANUAL"
world.cycles.sample_map_resolution = 2048
tree = world.node_tree
nodes, link = tree.nodes, tree.links.new
view = nodes.new("ShaderNodeTexCoord")
split = nodes.new("ShaderNodeSeparateXYZ")
link(view.outputs["Generated"], split.inputs["Vector"])
rise = nodes.new("ShaderNodeMapRange")
rise.inputs["From Min"].default_value, rise.inputs["From Max"].default_value = -0.02, 0.9
link(split.outputs["Z"], rise.inputs["Value"])
sky = nodes.new("ShaderNodeValToRGB")
sky.color_ramp.interpolation = "EASE"
stops = [(0.0, "#FF9A5A"), (0.045, "#FFA66B"), (0.11, "#FF8F7E"), (0.19, "#E87A97"),
         (0.29, "#A9689F"), (0.45, "#5C4C8C"), (1.0, "#20244F")]
while len(sky.color_ramp.elements) < len(stops):
    sky.color_ramp.elements.new(0.5)
for element, (position, color) in zip(sky.color_ramp.elements, stops):
    element.position = position
    element.color = (*bl.srgb(color), 1)
link(rise.outputs["Result"], sky.inputs["Fac"])
toward = nodes.new("ShaderNodeCombineXYZ")
facing = nodes.new("ShaderNodeVectorMath")
facing.operation = "DOT_PRODUCT"
link(view.outputs["Generated"], facing.inputs[0])
link(toward.outputs["Vector"], facing.inputs[1])
RADIUS = math.atan(150 / FOCAL)
disc = nodes.new("ShaderNodeMapRange")
disc.inputs["From Min"].default_value = math.cos(RADIUS * 1.006)
disc.inputs["From Max"].default_value = math.cos(RADIUS * 0.994)
link(facing.outputs["Value"], disc.inputs["Value"])
halo = nodes.new("ShaderNodeMath")
halo.operation = "POWER"
halo.inputs[1].default_value = 160
link(facing.outputs["Value"], halo.inputs[0])
wide = nodes.new("ShaderNodeMath")
wide.operation = "POWER"
wide.inputs[1].default_value = 14
link(facing.outputs["Value"], wide.inputs[0])
# The sun is yellow at the top and ember at the bottom, like haze near the horizon.
warm = nodes.new("ShaderNodeMapRange")
link(split.outputs["Z"], warm.inputs["Value"])
ember = nodes.new("ShaderNodeValToRGB")
ember.color_ramp.elements[0].color = (*bl.srgb("#FF5A2C"), 1)
ember.color_ramp.elements[1].color = (*bl.srgb("#FFE08A"), 1)
link(warm.outputs["Result"], ember.inputs["Fac"])


def layer(color_socket, strength_socket=None, strength=1.0):
    n = nodes.new("ShaderNodeBackground")
    if isinstance(color_socket, tuple):
        n.inputs["Color"].default_value = (*color_socket, 1)
    else:
        link(color_socket, n.inputs["Color"])
    if strength_socket is not None:
        gain = nodes.new("ShaderNodeMath")
        gain.operation = "MULTIPLY"
        gain.inputs[1].default_value = strength
        link(strength_socket, gain.inputs[0])
        link(gain.outputs["Value"], n.inputs["Strength"])
    else:
        n.inputs["Strength"].default_value = strength
    return n.outputs["Background"]


def add(a, b):
    n = nodes.new("ShaderNodeAddShader")
    link(a, n.inputs[0])
    link(b, n.inputs[1])
    return n.outputs["Shader"]


air = add(layer(sky.outputs["Color"], strength=0.62),
          add(layer(bl.srgb("#FFB56B"), halo.outputs["Value"], 0.75),
              layer(bl.srgb("#FF7A5C"), wide.outputs["Value"], 0.18)))
behind = nodes.new("ShaderNodeMixShader")
link(disc.outputs["Result"], behind.inputs[0])
link(air, behind.inputs[1])
link(layer(ember.outputs["Color"], strength=2.3), behind.inputs[2])
link(behind.outputs["Shader"], nodes["World Output"].inputs["Surface"])

# One ocean tile, instanced to the horizon.
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
tile = bpy.context.object
sea = tile.modifiers.new("sea", "OCEAN")
SIZE = 70
sea.geometry_mode = "GENERATE"
sea.spatial_size = SIZE
sea.size = 1.0
sea.resolution = sea.viewport_resolution = 18
sea.wave_scale = 0.55
sea.wave_scale_min = 0.02
sea.choppiness = 1.0
sea.wind_velocity = 5.5
sea.wave_alignment = 0.35
sea.wave_direction = math.radians(75)
sea.random_seed = 4
water = bl.material("water", (0.010, 0.020, 0.045), rough=0.045)
water.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.34
tile.data.materials.append(water)
source = bpy.data.collections.new("tile")
scene.collection.objects.unlink(tile)
source.objects.link(tile)
for row in range(0, 26):
    for column in range(-1 - row // 4, 2 + row // 4):
        copy = bpy.data.objects.new("sea", None)
        copy.instance_type = "COLLECTION"
        copy.instance_collection = source
        copy.location = (column * SIZE, 20 + row * SIZE, 0)
        scene.collection.objects.link(copy)
bpy.ops.mesh.primitive_plane_add(size=60000, location=(0, 26 * SIZE + 30000, -0.4))
bpy.context.object.data.materials.append(water)

# Two small sails, silhouettes against the sun.
dark = bl.material("silhouette", (0.012, 0.008, 0.016), rough=0.9)


def boat(flip):
    parts = [
        [(-3.6, 0.0), (3.4, 0.0), (4.4, 1.05), (-4.2, 0.85)],
        [(0.25, 1.5), (0.25, 11.6), (-4.1, 1.7)],
        [(0.75, 1.5), (0.6, 10.2), (4.2, 1.35)],
        [(0.32, 0.6), (0.62, 0.6), (0.55, 12.2), (0.38, 12.2)],
    ]
    verts, faces = [], []
    for outline in parts:
        n = len(verts)
        verts += [(x * flip, 0, z) for x, z in outline]
        faces.append(tuple(range(n, n + len(outline))))
    mesh = bpy.data.meshes.new("boat")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(dark)
    obj = bpy.data.objects.new("boat", mesh)
    scene.collection.objects.link(obj)
    return obj


left, right = boat(1), boat(-1)
right.scale = (0.84,) * 3
AWAY = 250.0

# Petals drifting through the foreground, lit from behind.
petal = bpy.data.materials.new("petal")
petal.use_nodes = True
p_tree = petal.node_tree
shader = p_tree.nodes["Principled BSDF"]
shader.inputs["Base Color"].default_value = (*bl.srgb("#FFC4CE"), 1)
shader.inputs["Roughness"].default_value = 0.55
shader.inputs["Emission Color"].default_value = (*bl.srgb("#FF9DB0"), 1)
shader.inputs["Emission Strength"].default_value = 0.55
leaf = p_tree.nodes.new("ShaderNodeBsdfTranslucent")
leaf.inputs["Color"].default_value = (*bl.srgb("#FF9FA8"), 1)
both = p_tree.nodes.new("ShaderNodeMixShader")
both.inputs[0].default_value = 0.6
p_tree.links.new(shader.outputs["BSDF"], both.inputs[1])
p_tree.links.new(leaf.outputs["BSDF"], both.inputs[2])
p_tree.links.new(both.outputs["Shader"], p_tree.nodes["Material Output"].inputs["Surface"])
verts, faces = [], []
U, V = 12, 14
for j in range(V + 1):
    v = j / V
    half = 0.5 * math.sin(math.pi * min(1, v * 0.93 + 0.05)) ** 0.75
    for i in range(U + 1):
        u = i / U * 2 - 1
        notch = 0.10 * max(0, 1 - abs(u) * 3) * (v > 0.9)
        verts.append((u * half, (v - notch) * 1.15 - 0.55, 0.32 * (u * half) ** 2 * 3 + 0.22 * (v - 0.4) ** 2))
for j in range(V):
    for i in range(U):
        a = j * (U + 1) + i
        faces.append((a, a + 1, a + U + 2, a + U + 1))
shape = bpy.data.meshes.new("petal")
shape.from_pydata(verts, [], faces)
for polygon in shape.polygons:
    polygon.use_smooth = True
shape.materials.append(petal)
random.seed(21)
petals = []
for i in range(22):
    d = random.choice([random.uniform(0.7, 1.2), random.uniform(1.4, 3.2), random.uniform(3, 6)])
    spread = d * 0.46
    start = Vector((random.uniform(-1.5, 1.0) * spread, d, HEIGHT + random.uniform(-0.4, 1.0) * d * 0.30))
    obj = bpy.data.objects.new("petal", shape)
    scene.collection.objects.link(obj)
    drift = Vector((random.uniform(0.16, 0.30), random.uniform(-0.05, 0.05), random.uniform(-0.17, -0.07))) * d ** 0.6
    petals.append((obj, start, drift, random.uniform(0.040, 0.058), [random.uniform(0, 6.28) for _ in range(6)]))

glow = bpy.data.lights.new("sun fill", "SUN")
glow.energy = 1.6
glow.color = bl.srgb("#FFC08A")
glow.angle = math.radians(7)
lamp = bpy.data.objects.new("sun fill", glow)
scene.collection.objects.link(lamp)
lamp.rotation_euler = (math.radians(-86), 0, 0)
lamp.visible_glossy = False

for f in range(-1, 164):
    row = bl.mix(430, 470, bl.phase(f, 0, 162) ** 1.2)
    e = elevation(row)
    toward.inputs["Y"].default_value = math.cos(e)
    toward.inputs["Z"].default_value = math.sin(e)
    toward.inputs["Y"].keyframe_insert("default_value", frame=f)
    toward.inputs["Z"].keyframe_insert("default_value", frame=f)
    warm.inputs["From Min"].default_value = math.sin(e - RADIUS)
    warm.inputs["From Max"].default_value = math.sin(e + RADIUS)
    warm.inputs["From Min"].keyframe_insert("default_value", frame=f)
    warm.inputs["From Max"].keyframe_insert("default_value", frame=f)
    sea.time = 3 + f / 60 * 1.15
    sea.keyframe_insert("time", frame=f)
    seconds = f / 60
    meet = 1 - bl.smooth(f, -40, 175)
    for ship, side, phase in ((left, -1, 0.0), (right, 1, 1.7)):
        x = side * (2.9 + 26 * meet)
        z = -0.35 + 0.22 * math.sin(seconds * 1.7 + phase)
        bl.key(ship, f, loc=(x, AWAY + side * 3, z), rot=(0, 0.045 * math.sin(seconds * 1.3 + phase * 2), 0))
    for obj, start, drift, size, a in petals:
        swing = Vector((math.sin(seconds * 2.1 + a[0]) * 0.06, 0, math.cos(seconds * 2.7 + a[1]) * 0.03)) * start.y ** 0.6
        bl.key(obj, f, loc=start + drift * seconds + swing,
               rot=(a[2] + seconds * 1.6, a[3] + seconds * 2.2 * math.cos(a[0]), a[4] + seconds * 0.9),
               scale=(size * (1 + start.y * 0.10),) * 3)

bl.render(scene, o)

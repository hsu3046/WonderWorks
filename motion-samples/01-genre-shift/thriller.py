"""Scene 1, thriller. One torch, concrete, and somebody else in the room. Frames 0-162."""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import bl  # noqa: E402

o = bl.arguments()
scene = bl.reset(o, bounces=4)
cam = bl.camera(scene)
runs = bl.glyphs()
QUESTION = o["mode"] == "question"


def concrete():
    m = bpy.data.materials.new("concrete")
    m.use_nodes = True
    tree = m.node_tree
    n, link = tree.nodes, tree.links.new
    shader = n["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.86
    where = n.new("ShaderNodeTexCoord")
    big, fine, pores = (n.new("ShaderNodeTexNoise") for _ in range(3))
    for node, scale, detail in ((big, 0.35, 8), (fine, 9.0, 10), (pores, 34.0, 3)):
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        link(where.outputs["Object"], node.inputs["Vector"])
    tone = n.new("ShaderNodeValToRGB")
    tone.color_ramp.elements[0].position, tone.color_ramp.elements[1].position = 0.32, 0.72
    tone.color_ramp.elements[0].color = (0.10, 0.105, 0.10, 1)
    tone.color_ramp.elements[1].color = (0.42, 0.42, 0.39, 1)
    link(big.outputs["Fac"], tone.inputs["Fac"])
    link(tone.outputs["Color"], shader.inputs["Base Color"])
    holes = n.new("ShaderNodeMapRange")
    holes.inputs["From Min"].default_value, holes.inputs["From Max"].default_value = 0.30, 0.42
    link(pores.outputs["Fac"], holes.inputs["Value"])
    height = n.new("ShaderNodeMath")
    height.operation = "MULTIPLY_ADD"
    height.inputs[1].default_value = 0.6
    link(fine.outputs["Fac"], height.inputs[0])
    link(holes.outputs["Result"], height.inputs[2])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.55
    bump.inputs["Distance"].default_value = 0.05
    link(height.outputs["Value"], bump.inputs["Height"])
    link(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


# Wall of poured panels: shallow seams and tie holes catch the raking light.
wall = concrete()
for column in range(-3, 4):
    for row in range(-2, 3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(column * 6.4, 1.8 if QUESTION else 1.0, row * 4.6 + 0.4))
        panel = bpy.context.object
        panel.scale = (6.36, 1.0, 4.56)
        bpy.ops.object.transform_apply(scale=True)
        edge = panel.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments = 0.05, 2
        panel.data.materials.append(wall)
        for dx in (-2.2, 2.2):
            bpy.ops.mesh.primitive_cylinder_add(
                radius=0.13, depth=0.5, location=(column * 6.4 + dx, 1.3 if QUESTION else 0.5, row * 4.6 + 1.5),
                rotation=(math.pi / 2, 0, 0))
            hole = bpy.context.object
            hole.visible_camera = False
            cut = panel.modifiers.new("tie", "BOOLEAN")
            cut.object, cut.operation = hole, "DIFFERENCE"
            hole.hide_render = True

steel = bl.material("painted steel", (0.62, 0.61, 0.56), rough=0.42)
steel.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.6
ink = []
if QUESTION:
    ink += bl.letters(scene, runs["noirq"], 1240, 960, 975, depth=0.19, extrude=0.16, bevel=0.03)
else:
    ink += bl.letters(scene, runs["noir1"], 252, 960, 640, depth=-0.75, extrude=0.16, bevel=0.018)
    first = list(ink)
    ink += bl.letters(scene, runs["noir2"], 194, 960, 622, depth=-0.75, extrude=0.16, bevel=0.014)
for letter in ink:
    letter.data.materials.clear()
    letter.data.materials.append(steel)

# The torch: a small spot with a hot center and the faint rings of a real reflector.
lamp = bpy.data.lights.new("torch", "SPOT")
lamp.shadow_soft_size = 0.035
lamp.spot_blend = 0.35
lamp.use_nodes = True
tree = lamp.node_tree
glow = tree.nodes.get("Emission") or tree.nodes.new("ShaderNodeEmission")
coords = tree.nodes.new("ShaderNodeTexCoord")
length = tree.nodes.new("ShaderNodeVectorMath")
length.operation = "LENGTH"
flat = tree.nodes.new("ShaderNodeSeparateXYZ")
tree.links.new(coords.outputs["Normal"], flat.inputs["Vector"])
ramp = tree.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.interpolation = "EASE"
stops = [(0.0, 0.10), (0.35, 0.26), (0.52, 0.17), (0.66, 0.36), (0.74, 0.30), (0.88, 0.95), (1.0, 1.6)]
while len(ramp.color_ramp.elements) < len(stops):
    ramp.color_ramp.elements.new(0.5)
for element, (position, value) in zip(ramp.color_ramp.elements, stops):
    element.position = position
    element.color = (value * 0.92, value, value * 0.86, 1)
# cos(angle) runs from the rim of the cone to 1 at its axis.
CONE = math.radians(31)
rim = tree.nodes.new("ShaderNodeMapRange")
rim.inputs["From Min"].default_value = math.cos(CONE)
rim.inputs["From Max"].default_value = 1.0
absolute = tree.nodes.new("ShaderNodeMath")
absolute.operation = "ABSOLUTE"
tree.links.new(flat.outputs["Z"], absolute.inputs[0])
tree.links.new(absolute.outputs["Value"], rim.inputs["Value"])
tree.links.new(rim.outputs["Result"], ramp.inputs["Fac"])
tree.links.new(ramp.outputs["Color"], glow.inputs["Color"])
lamp.spot_size = CONE * 2
torch = bpy.data.objects.new("torch", lamp)
scene.collection.objects.link(torch)

# Somebody else. Only the shadow is ever seen.
if not QUESTION:
    figure = []
    for shape, at, size, lean in (
        ("sphere", (0, 0, 2.50), (0.25, 0.27, 0.40), 0.0),
        ("cylinder", (0, 0, 2.10), (0.14, 0.14, 0.30), 0.0),
        ("cylinder", (0, 0, 2.74), (0.52, 0.50, 0.035), 0.10),
        ("cylinder", (0.0, 0, 2.93), (0.27, 0.28, 0.20), 0.10),
        ("sphere", (0, 0, 1.68), (0.84, 0.32, 0.34), 0.0),
        ("sphere", (0, 0, 0.75), (0.72, 0.32, 1.25), 0.0),
        ("sphere", (-0.80, 0, 0.85), (0.20, 0.19, 1.0), 0.0),
        ("sphere", (0.80, 0, 0.85), (0.20, 0.19, 1.0), 0.0),
        ("sphere", (0, 0, -1.4), (0.70, 0.32, 2.4), 0.0),
    ):
        if shape == "sphere":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=at)
        else:
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, location=at)
        part = bpy.context.object
        part.scale = size
        part.rotation_euler = (0, lean, 0)
        figure.append(part)
    bpy.ops.object.empty_add(location=(0, 0, 0))
    body = bpy.context.object
    for part in figure:
        part.parent = body
        part.visible_camera = part.visible_glossy = part.visible_diffuse = False

fill = bpy.data.worlds.new("night")
scene.world = fill
fill.use_nodes = True
fill.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.10, 0.14, 1)
fill.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.012


def shake(t, seed, amount):
    return amount * noise.noise(Vector((t * 0.045, seed, 0.0)))


def flicker(f):
    """The torch is off, dying, or on."""
    if QUESTION:
        return 1.0
    if f < 7:
        return 0.0
    if f < 10:
        return (0.35, 1.2, 0.75)[f - 7]
    if 66 <= f < 84:
        return {66: 0.4, 67: 0.05, 68: 0.8, 69: 0.6, 70: 0.0, 71: 0.0, 72: 0.35, 73: 0.1}.get(f, 0.0)
    if f == 84:
        return 1.35
    if f >= 140:
        return 1 - bl.smooth(f, 140, 153)
    return 1.0 - 0.12 * max(0.0, noise.noise(Vector((f * 0.33, 7.7, 0))))


for f in range(-1, max(163, o["stop"] + 2)):
    if QUESTION:
        sweep = f / 108
        aim = Vector((bl.mix(-2.6, 1.6, bl.smooth(f, 0, 90)), 0, 1.6 + shake(f, 2, 0.4)))
        origin = Vector((bl.mix(-9, 3.5, bl.smooth(f, 0, 108)), -7.5, 6.0))
        zoom, focus = 1.0, Vector((0, 0, 0))
    elif f < 78:
        p = bl.smooth(f, 2, 74)
        aim = Vector((bl.mix(-6.2, 4.4, p) + shake(f, 1, 0.8), 0, 0.5 + shake(f, 2, 0.9)))
        origin = Vector((bl.mix(-9.5, -2.5, p), -8.0, bl.mix(3.2, 4.4, p)))
        zoom = bl.mix(1.09, 1.17, bl.phase(f, 0, 78))
        focus = Vector((bl.mix(-0.4, 0.3, bl.smooth(f, 0, 80)), 0, 0.05))
    else:
        p = bl.smooth(f, 84, 138)
        aim = Vector((bl.mix(-1.6, 2.0, p) + shake(f, 3, 0.7), 0, 0.2 + shake(f, 4, 0.7)))
        origin = Vector((bl.mix(-4.6, -5.0, p), -9.4, bl.mix(-4.2, -3.7, p)))
        # Start on the D: nobody has read these words yet.
        aim.x -= 1.9 * (1 - bl.smooth(f, 84, 112))
        if f > 138:
            aim.x += 9 * bl.smooth(f, 138, 154)
            aim.z += 4 * bl.smooth(f, 138, 154)
        zoom = bl.mix(1.13, 1.05, bl.smooth(f, 80, 158))
        focus = Vector((bl.mix(-0.1, 0.25, bl.smooth(f, 80, 150)), 0, bl.mix(0.0, 0.35, bl.smooth(f, 84, 150))))
    torch.location = origin
    bl.look_at(torch, aim)
    bl.key(torch, f, loc=torch.location.copy(), rot=torch.rotation_euler.copy(), energy=9000 * flicker(f))
    hand = 0.0 if QUESTION else 1.0
    cam.location = Vector((focus.x + shake(f, 5, 0.10) * hand, -bl.DISTANCE / zoom, focus.z + shake(f, 6, 0.10) * hand))
    bl.look_at(cam, focus + Vector((shake(f, 8, 0.10), 0, shake(f, 9, 0.08))) * hand, roll=shake(f, 10, 0.012) * hand)
    bl.key(cam, f, loc=cam.location.copy(), rot=cam.rotation_euler.copy())
    if not QUESTION:
        near = bl.smooth(f, 88, 148)
        body.location = (bl.mix(4.6, 0.95, near), -4.3, -3.35) if f >= 78 else (40, -4, 0)
        bl.key(body, f, loc=body.location.copy(), rot=(0, 0, math.radians(8)))

# The letters are swapped while the light is out.
if not QUESTION:
    for letter in ink:
        early = letter in first
        for frame, hidden in ((0, not early), (77, not early), (78, early)):
            letter.hide_render = hidden
            letter.keyframe_insert("hide_render", frame=frame)

bl.render(scene, o)

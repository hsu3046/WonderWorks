"""Scene 5, sports broadcast. Floodlights, chrome, a ball that comes back for the lens. Frames 0-162."""

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import bl  # noqa: E402

o = bl.arguments()
scene = bl.reset(o, bounces=5)
cam = bl.camera(scene)
runs = bl.glyphs()
QUESTION = o["mode"] == "question"
BEAT = 27
BLUE, GOLD = bl.srgb("#007BFF"), bl.srgb("#FFE066")

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
w_nodes, w_link = world.node_tree.nodes, world.node_tree.links.new
where = w_nodes.new("ShaderNodeTexCoord")
up = w_nodes.new("ShaderNodeSeparateXYZ")
w_link(where.outputs["Generated"], up.inputs["Vector"])
night = w_nodes.new("ShaderNodeValToRGB")
night.color_ramp.elements[0].position, night.color_ramp.elements[1].position = 0.02, 0.34
night.color_ramp.elements[0].color = (0.012, 0.036, 0.125, 1)
night.color_ramp.elements[1].color = (0.0015, 0.003, 0.012, 1)
w_link(up.outputs["Z"], night.inputs["Fac"])
w_link(night.outputs["Color"], w_nodes["Background"].inputs["Color"])
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = bl.DISTANCE
cam.data.dof.aperture_fstop = 0.24

FLOOR = -5.0 if QUESTION else -3.6
court = bl.material("court", (0.006, 0.016, 0.045), rough=0.22)
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 60, FLOOR))
bpy.context.object.data.materials.append(court)
line = bl.material("line", (0.7, 0.8, 1.0), rough=0.5, emission=(0.35, 0.6, 1.0), strength=0.35)
for x in range(-5, 6):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x * 7, 28, FLOOR + 0.01))
    bpy.context.object.scale = (0.10, 90, 1)
    bpy.context.object.data.materials.append(line)
for y in (6, 22, 44):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, FLOOR + 0.012))
    bpy.context.object.scale = (90, 0.12 + y * 0.004, 1)
    bpy.context.object.data.materials.append(line)

# Floodlight banks. Real emitters, so chrome and floor pick up the same pattern.
lamp = bpy.data.materials.new("lamp")
lamp.use_nodes = True
lamp.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.86, 0.93, 1.0, 1)
lamp.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 42
bpy.ops.mesh.primitive_circle_add(vertices=24, radius=0.52, fill_type="NGON")
bulb = bpy.context.object.data
bulb.materials.append(lamp)
bpy.data.objects.remove(bpy.context.object)
frame_paint = bl.material("truss", (0.02, 0.025, 0.035), rough=0.6, metal=0.4)
for bx, bz, tilt in ((-23, 15.5, 0.20), (0, 18.5, 0.0), (23, 15.5, -0.20)):
    turn = Matrix.Translation((bx, 58, bz)) @ Matrix.Rotation(tilt, 4, "Y") @ Matrix.Rotation(math.radians(98), 4, "X")
    for i in range(7):
        for j in range(3):
            obj = bpy.data.objects.new("bulb", bulb)
            scene.collection.objects.link(obj)
            obj.matrix_world = turn @ Matrix.Translation(((i - 3) * 1.55, (j - 1) * 1.55, 0))
    bpy.ops.mesh.primitive_cube_add(size=1)
    back = bpy.context.object
    back.matrix_world = turn @ Matrix.Translation((0, 0, -0.5)) @ Matrix.Diagonal((11.6, 5.0, 0.4, 1))
    back.data.materials.append(frame_paint)

# The crowd is thousands of small dim points with a few camera flashes.
random.seed(5)
crowd_bm = bmesh.new()
colors = [bl.material(f"seat {i}", c, rough=0.9, emission=c, strength=s) for i, (c, s) in enumerate(
    (((0.05, 0.14, 0.42), 1.0), ((0.30, 0.36, 0.52), 0.8), ((0.45, 0.36, 0.12), 0.7), ((0.02, 0.05, 0.16), 1.2)))]
for row in range(26):
    radius = 62 + row * 1.5
    height = -2.2 + row * 0.62
    for k in range(150):
        a = math.radians(-46 + 92 * (k + random.random() * 0.8) / 150)
        if random.random() < 0.2:
            continue
        at = Vector((radius * math.sin(a), radius * math.cos(a) - 14, height + random.random() * 0.3))
        r = random.uniform(0.10, 0.20)
        v = [crowd_bm.verts.new(at + Vector((dx * r, 0, dz * r))) for dx, dz in ((0, 1), (1, 0), (0, -1), (-1, 0))]
        crowd_bm.faces.new(v).material_index = random.randrange(4)
crowd_mesh = bpy.data.meshes.new("crowd")
crowd_bm.to_mesh(crowd_mesh)
for m in colors:
    crowd_mesh.materials.append(m)
scene.collection.objects.link(bpy.data.objects.new("crowd", crowd_mesh))
flash_paint = bpy.data.materials.new("flash")
flash_paint.use_nodes = True
flash_paint.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.9, 0.95, 1, 1)
flash_paint.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 30
spark = bpy.data.meshes.new("flash")
spark.from_pydata([(0, 0, 0.2), (0.2, 0, 0), (0, 0, -0.2), (-0.2, 0, 0)], [], [(0, 1, 2, 3)])
spark.materials.append(flash_paint)
flashes = []
for i in range(70):
    row, a = random.randrange(26), math.radians(random.uniform(-32, 32))
    radius = 61 + row * 1.5
    obj = bpy.data.objects.new("flash", spark)
    scene.collection.objects.link(obj)
    obj.location = (radius * math.sin(a), radius * math.cos(a) - 14, -2 + row * 0.62)
    flashes.append((obj, random.randrange(0, 162)))

chrome = bl.material("chrome", (0.86, 0.90, 0.96), rough=0.10, metal=1.0)
gold = bl.material("gold", (1.0, 0.72, 0.22), rough=0.14, metal=1.0)
face_blue = bl.material("blue face", BLUE, rough=0.22, metal=0.25, coat=0.8, emission=BLUE, strength=0.10)
face_white = bl.material("white face", (0.92, 0.94, 0.98), rough=0.25, coat=0.6)
side = bl.material("side", (0.05, 0.09, 0.20), rough=0.22, metal=0.9)


def trophy(run, size, x, y, face, edge, depth, shear=0.20):
    made = bl.letters(scene, run, size, x, y, depth=depth, extrude=0.34, bevel=0.085, bevel_resolution=4,
                      resolution=12, shear=shear)
    for letter in made:
        mesh = letter.data
        mesh.materials.clear()
        for m in (face, edge, side):
            mesh.materials.append(m)
        for polygon in mesh.polygons:
            n = polygon.normal
            polygon.material_index = 0 if n.z > 0.98 else (2 if abs(n.z) < 0.03 else 1)
            polygon.use_smooth = polygon.material_index != 0
    return made


# A classic panelled ball: truncate an icosahedron, then blow it up to a sphere.
def football(radius):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    bmesh.ops.bevel(bm, geom=bm.verts[:], offset=100 / 3, offset_type="PERCENT", affect="VERTICES", segments=1)
    for face in bm.faces:
        face.material_index = 1 if len(face.verts) == 5 else 0
    panels = bm.faces[:]
    bmesh.ops.inset_individual(bm, faces=panels, thickness=0.022, depth=0.0)
    seam = {f for f in bm.faces} - set(panels)
    for face in seam:
        face.material_index = 2
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)
    for v in bm.verts:
        v.co = v.co.normalized() * radius
        if all(f.material_index == 2 for f in v.link_faces):
            v.co *= 0.985
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("ball")
    bm.to_mesh(mesh)
    bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    for m in (bl.material("leather", (0.86, 0.88, 0.92), rough=0.34, coat=0.4),
              bl.material("panel", BLUE, rough=0.3, coat=0.5),
              bl.material("seam", (0.02, 0.03, 0.05), rough=0.7)):
        mesh.materials.append(m)
    obj = bpy.data.objects.new("ball", mesh)
    scene.collection.objects.link(obj)
    return obj


def area(at, target, size, power, color, name="key"):
    data = bpy.data.lights.new(name, "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", size[0], size[1], power, color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = at
    bl.look_at(obj, target)
    return obj


area((-12, -14, 9), (0, 0, 0), (10, 2.2), 1500, (0.90, 0.95, 1.0))
area((13, -11, 6), (0, 0, 0), (2.0, 9), 1500, (0.55, 0.75, 1.0))
area((0, -10, -3.2), (0, 0, 1), (16, 0.6), 420, (0.4, 0.65, 1.0))
sweep = area((-18, -9, 3), (0, 0, 0), (0.8, 10), 2200, (1, 0.96, 0.85), "sweep")

if QUESTION:
    mark = trophy(runs["arenaq"], 1240, 960, 975, face_blue, chrome, 0.425, shear=0.0)
    for f in range(-1, 166):
        bl.key(sweep, f, loc=(bl.mix(-20, 20, bl.smooth(f, 0, 80)), -9, 3))
    for obj, when in flashes:
        for frame, hidden in ((0, True), (when, False), (when + 2, True)):
            obj.hide_render = hidden
            obj.keyframe_insert("hide_render", frame=frame)
    bl.render(scene, o)
    raise SystemExit

top = trophy(runs["arena1"], 250, 960, 512, face_white, chrome, 0.0)
low = trophy(runs["arena2"], 190, 960, 722, face_blue, gold, -0.3)
home = {letter: letter.location.copy() for letter in top + low}
RADIUS = 0.72
ball = football(RADIUS)


def at_screen(sx, sy, pixels):
    d = bl.DISTANCE * RADIUS * 100 / pixels
    k = d / bl.DISTANCE / 100
    return Vector(((sx - 960) * k, d - bl.DISTANCE, (540 - sy) * k))


START = at_screen(960, 470, 150)

head = bpy.data.lights.new("lens light", "POINT")
head.energy, head.shadow_soft_size, head.color = 260, 0.8, (0.85, 0.92, 1)
head_light = bpy.data.objects.new("lens light", head)
scene.collection.objects.link(head_light)
head_light.parent = cam
head_light.location = (-1.6, 1.4, 0.8)

for f in range(-1, 164):
    # Letters slam in on beats one and two, then the whole line takes the hit.
    for group, hit, sign in ((top, BEAT, -1), (low, BEAT * 2, 1)):
        for k, letter in enumerate(group):
            order = k if sign < 0 else len(group) - 1 - k
            t = f - hit + (len(group) - order) * 0.35 - 3.5
            arrive = bl.phase(t, -9, 0)
            distance = 46 * (1 - arrive) ** 1.6
            after = max(0.0, t)
            kick = 0.55 * math.exp(-after / 6) * math.cos(after * 0.75) if t >= 0 else 0
            place = home[letter] + Vector((sign * distance - sign * kick * 0.35, 0, 0))
            bl.key(letter, f, loc=place, rot=(math.pi / 2, 0, sign * kick * 0.10))
    jolt = Vector((0, 0, 0))
    for hit, power in ((BEAT, 0.20), (BEAT * 2, 0.26)):
        t = f - hit
        if t >= 0:
            jolt += Vector((noise.noise(Vector((f * 0.9, hit, 0))), 0, noise.noise(Vector((f * 0.9, hit, 5))))) * power * math.exp(-t / 5) * 2
    orbit = bl.mix(-0.30, 0.17, bl.smooth(f, 20, 158))
    near = bl.mix(1.0, 1.05, bl.smooth(f, 54, 150))
    if f < 6:
        orbit *= bl.phase(f, 0, 6)
    d = bl.DISTANCE / near
    blend = bl.smooth(f, 0, 24)
    cam.location = Vector((math.sin(orbit) * d * blend, -d * bl.mix(1, math.cos(orbit), blend), -1.1 * blend)) + jolt
    bl.look_at(cam, Vector((0, 0, 0.35 * blend)) + jolt * 0.6, roll=bl.mix(0, -0.035, blend) + 0.03 * bl.smooth(f, 60, 150))
    bl.key(cam, f, loc=cam.location.copy(), rot=cam.rotation_euler.copy())
    bl.key(sweep, f, loc=(bl.mix(-22, 22, bl.smooth(f, 62, 118)), -9, 3))
    cam.data.dof.focus_distance = bl.mix((START - Vector((0, -bl.DISTANCE, 0))).length,
                                         cam.location.length, bl.smooth(f, 4, 26))
    cam.data.dof.keyframe_insert("focus_distance", frame=f)
    # The ball leaves with the sun, then returns and takes the lens.
    if f <= 27:
        p = bl.phase(f, 0, 25)
        place = START.lerp(Vector((9.5, 40, 13)), p ** 1.7) + Vector((0, 0, 3.0 * p * (1 - p)))
    else:
        p = bl.phase(f, 104, 161)
        launch = Vector((-15, 46, 8))
        view = Matrix.LocRotScale(cam.location, cam.rotation_euler, None)
        end = view @ Vector((0, 0, -1.02))
        q = p ** 1.9
        place = launch.lerp(end, q) + Vector((0, 0, 5.0 * p * (1 - p)))
    ball.hide_render = 28 <= f < 100
    ball.keyframe_insert("hide_render", frame=f)
    bl.key(ball, f, loc=place, rot=(f * 0.16, f * 0.05, f * 0.11))
for obj, when in flashes:
    for frame, hidden in ((0, True), (when, False), (when + 2, True)):
        obj.hide_render = hidden
        obj.keyframe_insert("hide_render", frame=frame)

bl.render(scene, o)

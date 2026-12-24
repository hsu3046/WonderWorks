"""Shared helpers for scenes that run inside Blender (bpy).

Screen space: the plane y=0 is 19.2 x 10.8 units, so 100 px of the 1920x1080 frame is 1 unit.
"""

import json
import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

CACHE = Path(os.environ.get("MOTION_CACHE", Path.home() / ".cache" / "motion-samples"))
DISTANCE = 24.0


def arguments():
    """blender -b --python scene.py -- --start 0 --stop 162 --scale 50 --samples 32 --step 1"""
    given = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    options = {"start": 0, "stop": 0, "step": 1, "scale": 100, "samples": 48, "name": "take",
               "border": "", "frames": "", "mode": ""}
    for key, value in zip(given[::2], given[1::2]):
        key = key.lstrip("-")
        options[key] = type(options[key])(value)
    return options


def screen(x, y, depth=0.0):
    """Pixel position to world position on the plane y=depth (perspective is not undone)."""
    return Vector(((x - 960) / 100, depth, (540 - y) / 100))


def reset(options, *, fps=60, exposure=0.0, look="None", transparent=False, bounces=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    preferences = bpy.context.preferences
    preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    cycles_preferences = preferences.addons["cycles"].preferences
    cycles_preferences.compute_device_type = "METAL"
    cycles_preferences.get_devices()
    for device in cycles_preferences.devices:
        device.use = device.type == "METAL"
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "GPU"
    c.samples = options["samples"]
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_use_gpu = True
    c.max_bounces = bounces
    c.diffuse_bounces = min(3, bounces)
    c.glossy_bounces = min(4, bounces)
    c.transmission_bounces = bounces
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    r = scene.render
    r.resolution_x, r.resolution_y = 1920, 1080
    r.resolution_percentage = options["scale"]
    r.fps = fps
    r.film_transparent = transparent
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    r.use_persistent_data = True
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    r.image_settings.color_depth = "16"
    r.image_settings.exr_codec = "DWAA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = exposure
    if options["border"]:
        x0, y0, x1, y1 = (float(v) for v in options["border"].split(","))
        r.use_border = True
        r.use_crop_to_border = True
        r.border_min_x, r.border_max_x = x0 / 1920, x1 / 1920
        r.border_min_y, r.border_max_y = 1 - y1 / 1080, 1 - y0 / 1080
    return scene


def camera(scene, distance=DISTANCE):
    data = bpy.data.cameras.new("camera")
    data.sensor_width = 36
    data.lens = 36 * distance / 19.2
    data.clip_end = 5000
    obj = bpy.data.objects.new("camera", data)
    scene.collection.objects.link(obj)
    scene.camera = obj
    obj.location = (0, -distance, 0)
    obj.rotation_euler = (math.pi / 2, 0, 0)
    return obj


def look_at(obj, target, roll=0.0):
    direction = Vector(target) - obj.location
    q = direction.to_track_quat("-Z", "Y")
    obj.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler("XYZ", obj.rotation_euler)


def glyphs():
    return json.loads((CACHE / "work" / "01" / "glyphs.json").read_text())


def letters(scene, run, size, x, y, *, align=0.5, depth=0.0, extrude=0.1, bevel=0.0,
            bevel_resolution=3, resolution=8, offset=0.0, shear=0.0, center=False, mesh=True):
    """One object per glyph facing the camera. (x, y) is the baseline position in pixels."""
    made = []
    left = x - run["width"] * size * align
    for glyph in run["glyphs"]:
        curve = bpy.data.curves.new(f"glyph {glyph['text']}", "CURVE")
        curve.dimensions = "2D"
        curve.fill_mode = "BOTH"
        curve.resolution_u = resolution
        curve.extrude = extrude
        curve.bevel_depth = bevel
        curve.bevel_resolution = bevel_resolution
        curve.offset = offset
        l, b, r, t = glyph["box"]
        cx = (l + r) / 2
        cy = (b + t) / 2 if center else 0.0
        s = size / 100

        def local(p):
            return ((p[0] - cx + (p[1] - cy) * shear) * s, (p[1] - cy) * s, 0)

        for ring in glyph["contours"]:
            spline = curve.splines.new("BEZIER")
            spline.bezier_points.add(len(ring) - 1)
            spline.use_cyclic_u = True
            for point, (co, before, after) in zip(spline.bezier_points, ring):
                point.handle_left_type = point.handle_right_type = "FREE"
                point.co, point.handle_left, point.handle_right = local(co), local(before), local(after)
        obj = bpy.data.objects.new(curve.name, curve)
        scene.collection.objects.link(obj)
        if mesh:
            graph = bpy.context.evaluated_depsgraph_get()
            solid = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
            bpy.data.objects.remove(obj)
            obj = bpy.data.objects.new(f"glyph {glyph['text']}", solid)
            scene.collection.objects.link(obj)
        obj.location = screen(left + cx * size, y - cy * size, depth)
        obj.rotation_euler = (math.pi / 2, 0, 0)
        obj["index"], obj["word"], obj["char"] = glyph["index"], glyph["word"], glyph["text"]
        made.append(obj)
    return made


def soften(obj, voxel=0.05, rounds=8, factor=0.6, keep=1.0):
    """Remesh into an even skin and relax it: a soft, inflated look from flat outlines."""
    # Curve caps and sides arrive as separate islands. Voxel remeshing needs one closed shell.
    shell = bmesh.new()
    shell.from_mesh(obj.data)
    bmesh.ops.remove_doubles(shell, verts=shell.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(shell, faces=shell.faces)
    loose = sum(1 for e in shell.edges if not e.is_manifold)
    if loose:
        print(f"warning: {obj.name} has {loose} open edges")
    shell.to_mesh(obj.data)
    shell.free()
    remesh = obj.modifiers.new("remesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel
    remesh.use_smooth_shade = True
    smooth = obj.modifiers.new("smooth", "SMOOTH")
    smooth.factor = factor
    smooth.iterations = rounds
    if keep < 1:  # flat faces need few triangles; memory is shared with other work
        thin = obj.modifiers.new("thin", "DECIMATE")
        thin.ratio = keep
    graph = bpy.context.evaluated_depsgraph_get()
    solid = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    obj.modifiers.clear()
    obj.data = solid
    for polygon in solid.polygons:
        polygon.use_smooth = True
    return obj


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, coat=0.0, emission=None, strength=0.0,
             subsurface=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Coat Weight"].default_value = coat
    shader.inputs["Coat Roughness"].default_value = 0.06
    shader.inputs["Subsurface Weight"].default_value = subsurface
    if emission:
        shader.inputs["Emission Color"].default_value = (*emission, 1)
        shader.inputs["Emission Strength"].default_value = strength
    return m


def srgb(value):
    """'#RRGGBB' to scene-linear."""
    raw = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in raw)


def key(obj, frame, *, loc=None, rot=None, scale=None, **data):
    if loc is not None:
        obj.location = loc
        obj.keyframe_insert("location", frame=frame)
    if rot is not None:
        obj.rotation_euler = rot
        obj.keyframe_insert("rotation_euler", frame=frame)
    if scale is not None:
        obj.scale = scale
        obj.keyframe_insert("scale", frame=frame)
    for name, value in data.items():
        setattr(obj.data, name, value)
        obj.data.keyframe_insert(name, frame=frame)


def render(scene, options):
    folder = CACHE / "work" / "01" / "frames" / options["name"]
    folder.mkdir(parents=True, exist_ok=True)
    if options["frames"]:
        todo = [int(v) for v in options["frames"].split(",")]
    else:
        todo = range(options["start"], options["stop"], options["step"])
    for frame in todo:
        target = folder / f"{frame:04d}.exr"
        if target.exists():
            continue
        scene.frame_set(frame)
        scene.render.filepath = str(folder / f"{frame:04d}.part.exr")
        bpy.ops.render.render(write_still=True)
        (folder / f"{frame:04d}.part.exr").rename(target)


# Easing shared with the 2D side.
def phase(t, a, b):
    return min(1.0, max(0.0, (t - a) / (b - a)))


def smooth(t, a, b):
    x = phase(t, a, b)
    return x * x * x * (x * (x * 6 - 15) + 10)


def out(t, a, b, power=4):
    return 1 - (1 - phase(t, a, b)) ** power


def spring(t, a, *, period=16.0, decay=9.0):
    """0 -> 1 with overshoot. t in frames."""
    if t <= a:
        return 0.0
    x = t - a
    return 1 - math.exp(-x / decay) * math.cos(2 * math.pi * x / period)


def mix(a, b, p):
    return a + (b - a) * p

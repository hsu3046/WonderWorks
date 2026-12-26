# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Bake the fixed desert sky and night materials in the standalone Blender file."""
from pathlib import Path
from tempfile import TemporaryDirectory
from mathutils import Matrix, Vector
from math import atan, pi, radians
import json
import bpy
import numpy as np


def pixels(path):
    image = bpy.data.images.load(str(path), check_existing=False)
    try:
        image.colorspace_settings.name = "Non-Color"
        width, height = image.size
        assert width > 0 and height > 0, path
        a = np.empty(width * height * 4, dtype=np.float32)
        image.pixels.foreach_get(a)
        return a.reshape(height, width, 4)[::-1, :, :3]
    finally:
        bpy.data.images.remove(image)


def texture(a, u, v):
    """Linearly sample the cylindrical map with a continuous right-ascension seam."""
    h, w = a.shape[:2]
    # Wrap integer texels only. A negative subpixel coordinate can round
    # up to the width in a floating-point remainder near the meridian.
    x = w*u-.5
    y = np.clip(h*v-.5, 0, h-1)
    floor = np.floor(x)
    i, j = floor.astype(int) % w, y.astype(int)
    k, n = (i+1) % w, np.minimum(j+1, h-1)
    tx = (x-floor)[..., None]
    ty = (y-j)[..., None]
    return ((1-tx)*a[j, i] + tx*a[j, k])*(1-ty) + ((1-tx)*a[n, i] + tx*a[n, k])*ty


def smooth(x):
    t = np.clip(x, 0, 1)
    return t*t*(3.-2.*t)


def render_sky(source, metadata):
    root = source / "public/night"
    atlas = pixels(root / "sky.webp")
    lunar = pixels(root / "moon.webp")
    # Read a J2000 unit vector through the same matrix used by Heavens.
    rotation = np.asarray(metadata["equator"], dtype=np.float32).reshape(3, 3).T
    assert abs(np.linalg.det(rotation)-1) < 1e-6
    w, h = 6144, 3072
    sky = np.empty((h, w, 4), dtype=np.float32)
    sky[:, :, 3] = 1.
    # A low, dim hemisphere is useful for reflections below the horizon.
    sky[:h//2, :, :3] = (.023, .019, .028)
    lon = (np.float32(.5) - (np.arange(w, dtype=np.float32)+.5)/w)*2*pi
    moon = np.array([.219, .239, -.946], dtype=np.float32)
    moon /= np.linalg.norm(moon)
    right = np.cross(moon, [0., 1., 0.])
    right /= np.linalg.norm(right)
    up = np.cross(right, moon)
    for row in range(h//2, h, 32):
        lat = ((np.arange(row, row+32, dtype=np.float32)+.5)/h-.5)*pi
        el = np.sin(lat)[:, None]
        direction = np.empty((32, w, 3), dtype=np.float32)
        direction[..., 0] = np.cos(lat)[:, None]*np.cos(lon)
        direction[..., 1] = el
        direction[..., 2] = -np.cos(lat)[:, None]*np.sin(lon)
        eq = direction @ rotation
        belt = texture(atlas, .5-np.arctan2(eq[..., 1], eq[..., 0])/(2*pi),
                       .5-np.arcsin(np.clip(eq[..., 2], -1., 1.))/pi)
        horizon = .927*np.exp(-9.8*el)[..., None]
        zenith = smooth((el-.02)/.69)[..., None]
        color = (1.-zenith)*[.032,.078,.168] + zenith*[.009,.021,.064]
        color = color*(1.-horizon) + horizon*[.338,.312,.402]
        col = color + np.exp(-14.5*el)[..., None]*[.117,.044,.017]*(.57+.43*direction[..., 0:1])
        col += smooth((el-.008)/.275)[..., None] * (belt*[.22,.239,.262] +
                (belt @ [.22,.65,.13])[..., None]*[.083,.103,.126])
        dist = np.linalg.norm(direction - moon, axis=-1)
        halo = .38*np.exp(-6.9*dist)+.55*np.exp(-31.*dist)+.383*np.exp(-94.*dist)
        col += halo[..., None]*[.165,.214,.289]
        disk = dist < .0084
        if disk.any():
            x, y = (direction[disk] @ right)/.0084, (direction[disk] @ up)/.0084
            z = np.sqrt(np.maximum(0., 1.-x*x-y*y))
            map_color = texture(lunar, .5+np.arctan2(x, z)/(2*pi), .25-np.arcsin(y)/(2*pi))[:, 0]
            lit = smooth((.893*x-.439*y-.261*z+.048)/.191)[:, None]
            col[disk] = (.71+.25*map_color[:, None])*col[disk]*(1.-lit) + (
                .53+1.44*map_color[:, None])*[1., .954, .854]*lit
        sky[row:row+32, :, :3] = np.maximum(0., col)**2.02
    raw = (root / "catalogue.bin").read_bytes()
    assert raw[:4] == b"SKY3"
    count = int.from_bytes(raw[4:8], 'little')
    assert count == 5044
    catalogue = np.frombuffer(raw, dtype=[('ra', '<i4'), ('dec', '<i4'), ('mag', '<i2'), ('bv', '<i2')],
                              count=count, offset=16)
    ra = catalogue['ra']*(pi/1800000.)
    dec = catalogue['dec']*(pi/1800000.)
    directions = np.stack([np.cos(ra)*np.cos(dec), np.sin(ra)*np.cos(dec), np.sin(dec)], axis=1) @ rotation.T
    # Render each star once. Its angular radius is independent of the map's
    # horizontal distortion near the pole. Wrap light over the meridian.
    for d, star in zip(directions, catalogue):
        if d[1] < .01 or np.linalg.norm(d-moon) < .0085:
            continue
        cx = (.5-np.arctan2(-d[2], d[0])/(2*pi))*w-.5
        cy = (.5+np.arcsin(d[1])/pi)*h-.5
        xscale = max(.035, np.hypot(d[0], d[2]))
        extent = int(5/xscale)+1
        xx = np.arange(int(cx)-extent, int(cx)+extent+1)
        yy = np.arange(max(0, int(cy)-6), min(h, int(cy)+7))
        r2 = ((xx-cx)*xscale)**2 + (yy[:, None]-cy)**2
        mag = star['mag']*.01
        bv = star['bv']*.001
        tint = np.array([np.interp(bv, [-.25,.65,1.85], [ .57,1.,1.]),
                         np.interp(bv, [-.25,.65,1.85], [ .78,.89,.42]),
                         np.interp(bv, [-.25,.65,1.85], [1.,.72,.17])])
        intensity = min(5.1, .052*2**((6.-mag)*.992))*smooth((d[1]-.01)/.12)
        beam = np.exp(-r2/(.413 + .069*intensity)) + min(.032,.01*intensity)*np.exp(-r2/7.1)
        sky[yy[:, None], xx % w, :3] += (intensity*beam)[..., None]*tint
    assert np.isfinite(sky).all() and np.max(sky) > 1.
    image = bpy.data.images.new("Skyline   /   Orion and the winter sky", width=w, height=h, float_buffer=True, alpha=False)
    image.file_format = 'OPEN_EXR'
    image.pixels.foreach_set(sky.ravel())
    image.update()
    # Pack half precision linear EXR. Packing the generated full-float pixels
    # directly would store an uncompressed 216 MiB per copy of the sky.
    with TemporaryDirectory(prefix="skyline-exr-") as tmp:
        settings = bpy.data.scenes.new("Skyline_EXR")
        try:
            fmt = settings.render.image_settings
            fmt.file_format = "OPEN_EXR"
            fmt.color_depth = "16"
            fmt.color_mode = "RGB"
            fmt.exr_codec = "ZIP"
            file = str(Path(tmp)/"Orion.exr")
            image.save_render(filepath=file, scene=settings)
            bpy.data.images.remove(image)
            image = bpy.data.images.load(file)
            image.name = "Skyline   /   Orion and the winter sky"
            image.pack()
        finally:
            bpy.data.scenes.remove(settings)
    image.filepath_raw = "//textures/Orion.exr"
    assert image.packed_file
    print("PACKED NIGHT SKY", w, h, count, image.packed_file.size, flush=True)
    return image


def world(source, metadata):
    night = bpy.data.worlds.new("Starlight   /   25.2 N")
    nt = night.node_tree
    tex = nt.nodes.new("ShaderNodeTexEnvironment")
    tex.image = render_sky(source, metadata)
    tex.location = (-720, 40)
    bg = nt.nodes["Background"]
    bg.inputs["Strength"].default_value = 1.04
    nt.links.new(tex.outputs["Color"], bg.inputs["Color"])
    return night


def window_nodes(tree, shader, tag, door):
    # Exported facade maps cover five bays across and three storeys vertically.
    # Give each cell a stable index so occupancy never swims with the camera.
    def node(kind, x, y):
        n = tree.nodes.new("ShaderNode" + kind)
        n.location = (x+shader.location.x, y+shader.location.y)
        return n
    def link(a, b, k):
        tree.links.new(a, b.inputs[k])
    uv = node("TexCoord", -1800, -1100)
    scale = node("VectorMath", -1550, -1100)
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (5, 3, 1)
    link(uv.outputs['UV'], scale, 0)
    cell = node("VectorMath", -1310, -1070)
    cell.operation = 'FLOOR'
    link(scale.outputs[0], cell, 0)
    # Adjoining panes belong to the same office. Floor and building offsets
    # break the repeating grid even where different facades share the same UV.
    bay = node("VectorMath", -1620, -840)
    bay.operation = "MULTIPLY"
    bay.inputs[1].default_value = (.5 if door else 1/3, 1., 0.)
    link(cell.outputs[0], bay, 0)
    storey = node("VectorMath", -1620, -590)
    storey.operation = "MULTIPLY"
    storey.inputs[1].default_value = (0., 1., 0.)
    link(cell.outputs[0], storey, 0)
    seed = sum((i+1)*ord(c) for i, c in enumerate(tag))/23.
    offset = node("VectorMath", -1390, -590)
    offset.operation = "ADD"
    offset.inputs[1].default_value = (seed, 0., 31.)
    link(storey.outputs[0], offset, 0)
    floor_noise = node("TexWhiteNoise", -1180, -590)
    floor_noise.noise_dimensions = '3D'
    link(offset.outputs[0], floor_noise, 0)
    stagger = node("VectorMath", -1170, -840)
    stagger.operation = "ADD"
    link(bay.outputs[0], stagger, 0)
    link(floor_noise.outputs['Color'], stagger, 1)
    office = node("VectorMath", -969, -840)
    office.operation = "FLOOR"
    link(stagger.outputs[0], office, 0)
    occupancy = node("TexWhiteNoise", -769, -840)
    occupancy.noise_dimensions = '3D'
    link(office.outputs[0], occupancy, 0)
    # A small difference between working and vacant floors is visible at
    # distance, without lighting every window on a floor in unison.
    activity = node("Math", -556, -670)
    activity.operation = "MULTIPLY_ADD"
    activity.inputs[1].default_value = .36
    activity.inputs[2].default_value = .65
    link(floor_noise.outputs[0], activity, 0)
    power = node("Math", -355, -740)
    power.operation = "MULTIPLY"
    link(activity.outputs[0], power, 0)
    link(occupancy.outputs[0], power, 1)
    tone = node("ValToRGB", -142, -790)
    tone.color_ramp.interpolation = 'CONSTANT'
    ramp = tone.color_ramp.elements
    ramp[0].color = (.004,.008,.018,1.)
    ramp[1].color = (.99,.794,.538,1.)
    for at, tint in [
        (.11 if door else .34, (.021,.035,.064)),
        (.22 if door else .47, (.108,.122,.16)),
        (.35 if door else .55, (.314,.216,.124)),
        (.54 if door else .63, (.205,.302,.432)),
        (.66 if door else .72, (.469,.519,.60)),
        (.76 if door else .82, (.91,.67,.37))
    ]:
        ramp.new(at).color = (*tint, 1.)
    link(power.outputs[0], tone, "Fac")
    link(tone.outputs[0], shader, "Emission Color")
    panes = node("VectorMath", -1310, -1370)
    panes.operation = 'FRACTION'
    link(scale.outputs[0], panes, 0)
    bias = node("VectorMath", -1100, -1370)
    bias.operation = 'SUBTRACT'
    bias.inputs[1].default_value = (.5,.52,0.)
    link(panes.outputs[0], bias, 0)
    edge = node("VectorMath", -873, -1370)
    edge.operation = 'ABSOLUTE'
    link(bias.outputs[0], edge, 0)
    axis = node("SeparateXYZ", -662, -1370)
    link(edge.outputs[0], axis, 0)
    mask = []
    for k, limit in enumerate((.455, .403 if door else .329)):
        beam = node("Math", -465, -1230-k*220)
        beam.operation = "LESS_THAN"
        beam.inputs[1].default_value = limit
        link(axis.outputs[k], beam, 0)
        mask.append(beam.outputs[0])
    inside = node("Math", -246, -1380)
    inside.operation = "MULTIPLY"
    link(mask[0], inside, 0)
    link(mask[1], inside, 1)
    energy = node("Math", 0, -1380)
    energy.operation = "MULTIPLY"
    energy.inputs[1].default_value = 1.23 if door else .68
    link(inside.outputs[0], energy, 0)
    link(energy.outputs[0], shader, "Emission Strength")


def override(slot, label):
    mat = slot.material.copy()
    slot.link = "OBJECT"
    slot.material = mat
    mat.name = "Night   /   " + label
    if hasattr(mat.cycles, "emission_sampling"):
        # Hundreds of thousands of distant facade emitters are visible in
        # reflections. Direct illumination comes from the modelled site lamps.
        mat.cycles.emission_sampling = 'NONE'
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    return mat, shader


def night_finish(obj, tag):
    glazing = {'glass','lobby','darkglass','crystal','slate','patina','blue','hotel','pearl',
               'deep','jade','sapphire','teal','crown','azure','emerald','base'}
    accents = {
        'sconce': (2.897,1.675,.763),
        'dial': (.029,1.315,.566),
        'enamel': (2.32,1.626,.695),
        'pool': (.019,.26,.26),
        'gilt': (.842,.466,.089),
    }
    # Steel on the three open towers is lit by local spotlights.
    if tag == "petronas":
        accents.update(silver=(.226,.274,.372), pewter=(.173,.191,.221))
    if tag == "lotte":
        accents.update(trim=(.142,.188,.274), steel=(.058,.086,.171))
    if tag == "liberty":
        accents.update(gold=(2.19,1.4,.29))
    if tag in {"nseoul","cn","auckland"}:
        accents.update(stone=(.086,.073,.056), silver=(.261,.196,.161))
    if tag == "empire":
        accents.update(silver=(.294,.241,.183))
    if tag == "merdeka":
        accents.update(trim=(.058,.133,.21))
    for slot in obj.material_slots:
        key = slot.material.name.split(' / ')[-1].split('.')[0]
        if key not in glazing and key not in accents:
            continue
        mat, shader = override(slot, tag+" / "+key)
        if key in glazing:
            window_nodes(mat.node_tree, shader, tag, key == 'lobby')
        elif key in accents:
            shader.inputs["Emission Color"].default_value = (*accents[key],1.)
            shader.inputs["Emission Strength"].default_value = 1.


def uplight(lamp, tag, beam):
    # Power follows the throw to the intended steelwork. A cone's radius
    # alone underexposed slender aerials and overlit the wide lower decks.
    throw = beam['extent']/1.36
    radius = beam['slope']*throw
    rise = beam['p'][2]
    gain = {'eiffel': 68., 'tokyo': 34., 'skytree': 38.}[tag]
    if tag == 'eiffel':
        gain *= 1. + 1.16 * smooth((rise-91.)/113.)
    if tag == 'skytree':
        gain *= 1. + .39 * smooth((rise-422.)/107.)
    lamp.energy = gain * throw**2 * beam['output']
    lamp.color = tuple(v**1.53 for v in beam['hue'])
    lamp.spot_size = 2*atan(beam['slope'])
    lamp.spot_blend = .76
    lamp.shadow_soft_size = min(1.25, .068*radius)
    # One virtual luminaire represents a bank of lights. Soften the inverse
    # square singularity near the base plate and retain long-range falloff.
    tree = lamp.node_tree
    emission = next(n for n in tree.nodes if n.type == 'EMISSION')
    falloff = tree.nodes.new("ShaderNodeLightFalloff")
    falloff.location = (emission.location.x-230, emission.location.y-95)
    falloff.inputs["Strength"].default_value = 1.
    falloff.inputs["Smooth"].default_value = (.31*throw)**2
    tree.links.new(falloff.outputs["Quadratic"], emission.inputs["Strength"])


def plaza_lighting(lights, models, bearings, item):
    """Soft banks of exterior lights wash the structures from the ground."""
    def bank(tag, label, base, target, width, height, power, spread, tint):
        name = tag + "   /   " + label
        light = bpy.data.lights.new(name, 'AREA')
        light.shape = 'RECTANGLE'
        light.spread = radians(spread)
        light.size, light.size_y = width, height
        light.energy = power
        light.color = tint
        obj = item(lights, name, light, models[tag].location + Vector(base))
        obj.rotation_euler = (Vector(target)-Vector(base)).to_track_quat('-Z','Y').to_euler()

    # Use reflected light to retain the photographed stone, folds and patina.
    bank('ben', 'Westminster', (-16., -28., 4.), (0., 0., 43.), 8., 5., 13200., 84., (1.,.7,.395))
    bank('ben', 'Roofline', (15., 16., 5.), (0., 0., 55.), 7., 4., 9400., 79., (1.,.75,.49))
    bank('liberty', 'Harbour', (-32., -44., 7.), (0., 0., 51.), 13., 9., 14700., 84., (.816,.932,1.))
    bank('liberty', 'Torch', (35., 24., 9.), (0., 0., 66.), 11., 8., 9200., 72., (1.,.796,.59))
    bank('rio', 'Corcovado', (-16., -26., 3.), (0., 0., 24.), 6., 4., 2180., 70., (1.,.81,.63))
    bank('rio', 'Summit', (14., 17., 3.), (0., 0., 22.), 5., 4., 1200., 70., (.673,.806,1.))

    # Narrow vertical spreads keep light on the stone instead of painting
    # isolated circles on the sand in front of the pyramid.
    rotation = Matrix.Rotation(bearings['giza'], 3, 'Z')
    for k, x in enumerate((-73., 0., 73.), 1):
        base = rotation @ Vector((x, -177., 5.))
        target = rotation @ Vector((x*.88, -83., 42.))
        bank('giza', f'Limestone {k}', base, target,
             47., 5., 4350., 50., (1.,.565,.313))
    bank('giza', 'East face', rotation @ Vector((171.,-32.,5.)),
         rotation @ Vector((84.,-18.,39.)), 46., 6., 1800., 52., (.77,.649,.472))
    # Broad reflected light under the decks separates unlit trusses without
    # introducing an emissive face or an unoccluded rim on the silhouette.
    for k, side in enumerate((-1., 1.), 1):
        bank('eiffel', f'Parvis {k}', (side*56., -72.*side, 3.), (0., 0., 83.),
             48., 5., 35200., 76., (1.,.60,.27))
        bank('tokyo', f'Plaza {k}', (side*39., -51.*side, 2.8), (0., 0., 85.),
             34., 4., 11600., 71., (1.,.64,.32))


def add_night(source, terrain_path, full, models, dunes, configure, item, group, cam):
    data = json.loads(Path(str(terrain_path)+".json").read_text())
    scene = bpy.data.scenes.new("04   /   ORION     ·     Desert night")
    configure(scene, 2880, 1620, world(source, data))
    buildings = group(scene, "04   /   Architecture")
    lights = group(scene, "04   /   Pools of light")
    for tag, model in models.items():
        obj = model.copy()
        buildings.objects.link(obj)
        obj.name = "04." + model.name[3:]
        obj["preset"] = "04"
        night_finish(obj, tag)
        for k, beam in enumerate(data['beams'].get(tag, []), 1):
            name = f"{tag}   /   Uplight {k:03}"
            lamp = bpy.data.lights.new(name, 'SPOT')
            uplight(lamp, tag, beam)
            emitter = item(lights, name, lamp, model.location + Vector(beam['p']))
            emitter.rotation_euler = Vector(beam['axis']).to_track_quat('-Z','Y').to_euler()
        for k, (x,y,z,radius) in enumerate(data['lights'][tag], 1):
            name = f"{tag}   /   {k:02}"
            lamp = bpy.data.lights.new(name, 'POINT')
            lamp.shadow_soft_size = min(3.35, .183*radius)
            lamp.energy = min(1590., 4.8*radius*radius)
            lamp.color = (1.,.514,.22)
            item(lights, name, lamp, (model.location.x+x, y, max(z,1.3)))
    plaza_lighting(lights, models, data['bearings'], item)
    moon = bpy.data.lights.new("Diffuse moonlight", "SUN")
    moon.color = (.589,.724,1.)
    moon.energy = .204
    moon.angle = radians(14.)
    # Soft, weak light for relief. The crescent never paints a city-length
    # silhouette on the sand. Local luminaires retain ray-traced occlusion.
    moon.use_shadow = False
    obj = item(lights, "Diffuse moonlight", moon, (250.,950.,240.))
    obj.rotation_euler = (-Vector((.219, .946, .239))).to_track_quat('-Z','Y').to_euler()
    desert = group(scene, "04   /   Desert")
    sand = item(desert, "Dunes under starlight", dunes, (0.,0.,0.))
    mat, bsdf = override(sand.material_slots[0], "Soft dunes")
    bsdf.inputs["Emission Color"].default_value = (.032,.037,.073,1.)
    mat.node_tree.nodes["Sand   /   Indirect fill"].inputs[1].default_value = .56
    haze = next(n for n in mat.node_tree.nodes if n.type == 'EMISSION')
    haze.inputs["Color"].default_value = (.082,.079,.144,1.)
    views = group(scene, "04   /   Cameras")
    scene.camera = cam(views, "O   /   Under Orion", (0,-2835,164), (0,0,439), 27.2)
    cam(views, "P   /   Tokyo by night", (models["skytree"].location.x-31,-224.,308.),
        (models["skytree"].location.x,0.,460.), 33.)
    # The reference view looks past the first Eiffel platform towards Tokyo.
    x = models['eiffel'].location.x
    cam(views, "Q   /   Light on the lattice", (x-112.,-156.,112.),
        (x+27.,0.,73.), 29.6)
    west = models['ben'].location.x
    cam(views, "R   /   Stone and copper", (west+167.,-686.,150.),
        (west+55.,0.,71.), 36.)
    scene["Night sky"] = "LST 10h42m / 25.2 N / 5044 catalogue entries / 270 site lights / 254 architectural spotlights / 14 local washes"
    return scene


# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Blender 5.2. Sculpt two levels from a decoded Studio kitten, keeping its 2K colour map."""
import json
import math
import struct
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix

source, work = [Path(v).resolve() for v in sys.argv[sys.argv.index('--')+1:]]
if not work.is_dir() or any((work/name).exists() for name in ('Tabby.blend','two.glb','detail.glb','shelf.glb')):
    raise RuntimeError('Use a fresh work folder')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
model, = [o for o in bpy.context.scene.objects if o.type=='MESH']
with source.open('rb') as stream:
    stream.seek(12)
    length=struct.unpack('<I',stream.read(4))[0]
    stream.seek(20)
    aigc=json.loads(stream.read(length))['asset']['extras']['AIGC']
mesh = model.data
mesh.transform(Matrix.Rotation(-math.pi/2, 4, 'Z') @ model.matrix_world)
model.matrix_world.identity()
mesh.materials[0].name = 'Mandarin resin'
# The surface is closed, but split at the colour seams. Weld before decimating so
# the loops keep their own UVs and both sides of every seam move together.
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
assert all(e.is_manifold for e in bm.edges)
# A second, pea-sized bump appears below the curled tail in the generated back.
# Fair the rump only. Limit the radius in the sagittal plane to match the curves
# immediately beside it, with a soft falloff to the undisturbed surface.
for v in bm.verts:
    x,y,z=v.co
    if y<.19 or z>.13 or abs(x+.053)>.105: continue
    cy=.162-1.47*(x+.053)**2
    r=math.hypot(y-cy,z-.151)
    if r<=.162: continue
    factor=min(1.,(.105-abs(x+.053))/.033,(.13-z)/.03,(y-.19)/.035)
    q=1+factor*((.162+.0025*math.tanh((r-.162)/.0025))/r-1)
    v.co.y=cy+(y-cy)*q
    v.co.z=.151+(z-.151)*q
patch=[v for v in bm.verts if abs(v.co.x+.053)<.084 and v.co.y>.206 and v.co.z<.115]
for _ in range(12):
    bmesh.ops.smooth_vert(bm,verts=patch,factor=.62,use_axis_x=True,use_axis_y=True,use_axis_z=True)
bm.normal_update()
bm.to_mesh(mesh)
bm.free()
mesh.update()
if mesh.has_custom_normals:
    bpy.context.view_layer.objects.active=model
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
for face in mesh.polygons:
    face.use_smooth=True

def pick(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj

def export(file):
    bpy.ops.export_scene.gltf(filepath=str(work/file), export_format='GLB', use_selection=True,
        export_texcoords=True,export_normals=True,export_image_format='AUTO',export_extras=True,
        export_yup=True,export_animations=False,export_cameras=False,export_lights=False)

def level(name,n,filename):
    obj=model.copy()
    obj.data=mesh.copy()
    bpy.context.scene.collection.objects.link(obj)
    obj.name=name
    obj.data.name=name
    pick(obj)
    # Give a little extra detail to the muzzle, toes and ear tips on the close-up.
    # Decimate only eligible triangles, then let the global pass preserve the silhouette.
    if name=='Tabby':
        for v in obj.data.vertices:
            x,y,z=v.co
            face=((x+.032)/.217)**2+((z-.593)/.135)**2
            v.select=not ((face<1 and y<-.19) or (z<.105 and y<-.2) or z>.915)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='VERT')
        bpy.ops.mesh.decimate(ratio=.74)
        bpy.ops.object.mode_set(mode='OBJECT')
    mod=obj.modifiers.new('Surface','DECIMATE')
    # A perfectly flat base gives edge-collapse no shape error. Keep a sparse
    # grid of its original UV samples so the bottom does not collapse to a fan.
    if name=='Shelf':
        pins={}
        for v in obj.data.vertices:
            x,y,z=v.co
            if z>.003 or v.normal.z>-.89: continue
            cell=round(x/.027),round(y/.027)
            d=(x-.027*cell[0])**2+(y-.027*cell[1])**2
            if cell not in pins or pins[cell][0]>d:pins[cell]=d,v.index
        allow=obj.vertex_groups.new(name='Surface')
        allow.add(list(range(len(obj.data.vertices))),1.,'REPLACE')
        allow.add([i for d,i in pins.values()],0.,'REPLACE')
        mod.vertex_group=allow.name
    mod.ratio=n/len(obj.data.polygons)
    mod.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assert abs(len(obj.data.polygons)-n)<=4
    obj.vertex_groups.clear()
    # Pin visible markings and toes, then relax the interior of each UV chart.
    if name=='Shelf':
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        surface=bmesh.from_edit_mesh(obj.data)
        uv=surface.loops.layers.uv.active
        for face in surface.faces:
            for loop in face.loops:
                x,y,z=loop.vert.co
                loop[uv].pin_uv=(y<-.201 and z>.47) or (y<-.2 and z<.14) or (y<-.095 and z>.798)
        bmesh.update_edit_mesh(obj.data)
        bpy.ops.uv.minimize_stretch(fill_holes=False,iterations=36,blend=.05)
        bpy.ops.object.mode_set(mode='OBJECT')
    check=bmesh.new()
    check.from_mesh(obj.data)
    assert all(e.is_manifold for e in check.edges)
    check.free()
    obj['AIGC']=aigc
    obj['Source']='GPT Image and Tripo Studio HD 3.1, 2026-12-27. AIB Inc.'
    print(name,len(obj.data.polygons),'triangles')
    export(filename)
    return obj

near=level('Tabby',32000,'detail.glb')
far=level('Shelf',8500,'shelf.glb')
bpy.data.objects.remove(model,do_unlink=True)
pick(near)
far.select_set(True)
export('two.glb')
far.hide_set(True)
far.hide_render=True
pick(near)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(work/'Tabby.blend'),compress=True)

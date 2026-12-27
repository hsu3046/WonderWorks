# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Scripted master for the three-deck shop. Run with Blender -b -t 4 -P tools/cabinet.py.
All design coordinates are in millimetres, X to the right, Y up, Z out of the cabinet.
"""
from pathlib import Path
import sys, math
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
pi=math.pi
parts={}
def pick(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
def assign(o,category):
    if category: parts.setdefault(category,[]).append(o)
    return o
def box(category,x,y,z,w,h,d,r=0,steps=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
    o=bpy.context.object
    o.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if r: bevel(o,r,steps)
    return assign(o,category)
def disc(category,x,y,z,r,d,b=0,n=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n if close else max(10,n//3),radius=r,depth=d,
        rotation=(pi/2,0,0),location=(x,-z,y))
    o=bpy.context.object
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    if b: bevel(o,b)
    return assign(o,category)
def bevel(o,r,steps=3):
    pick(o)
    m=o.modifiers.new('Rolled edge','BEVEL')
    m.width=r
    m.segments=steps if close else 1
    m.limit_method='ANGLE'
    m.angle_limit=.6
    m.use_clamp_overlap=False
    m.harden_normals=True
    bpy.ops.object.modifier_apply(modifier=m.name)
    return o
def carve(o,punch):
    pick(o)
    m=o.modifiers.new('Recess','BOOLEAN')
    m.operation='DIFFERENCE'
    m.object=punch
    m.solver='EXACT'
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(punch,do_unlink=True)

def model():
    # Recesses go through the whole face into separate dark, enclosed cavities.
    box('Case',0,161,-228,280,318,370,7)
    box('Case',0,456,-356,280,276,115,6)
    box('Case',0,456,-243,279,273,121,4)
    box('Liner',0,459,-184,277,272,10,3)
    for s in (-1,1):
        box('Case',s*136,457,-137,7,271,106,2)
    panel=box('Case',0,162,-24,279.6,316,48)
    carve(panel,box(None,-67,75,-25,98,104,88,12,5))
    carve(panel,box(None,82,58,-25,46,58,88,6))
    if close:
        carve(panel,disc(None,86,179,7,11,28,0,32))
    bevel(panel,2.2,3)
    # Discharge chute, dark flange and shallow secondary pocket.
    box('Liner',-67,75,-52,101,107,10,5)
    box('Pocket',82,58,-44,45,57,8,3)
    box('Case',82,78,-5,37,12,15,3)
    box('Case',0,12,-178,281,21,409,8,4)
    box('Case',0,318,-184,281,15,423,6)
    box('Base',0,326,-182,280,4,414,1)
    box('Case',0,589,-183,280,14,421,6)
    box('Rim',0,580,-179,277,5,418,2)
    # The spindle has a separate knurled cap and radiused butterfly handle.
    disc('Ink',-5,195,.6,66,1.2,0,80)
    disc('Case',-5,195,2.6,56,5,2,80)
    disc('Liner',-5,195,5.3,53,2,0,80)
    disc('Dial',-5,195,10,51,11,4,88)
    disc('Dial',-5,195,16,47.5,5,2.3,80)
    # Sculpted grip from rounded rectangular cross-sections with convex ridge.
    profiles=[(15,48,16),(18,48,15),(25,46.5,14),(35,44,12),(40,41,10),(43,38,7),(44,35,4)]
    if not close: profiles=profiles[::2]
    verts=[];faces=[];n=32 if close else 12
    for j,(depth,w,h) in enumerate(profiles):
        for i in range(n):
            a=i*2*pi/n; u,v=math.cos(a),math.sin(a)
            xx=math.copysign(abs(u)**.51,u)
            verts.append((-5+w*xx,-depth+xx*xx*min(6,depth-15),195+h*math.copysign(abs(v)**.75,v)))
            if j:
                f=(j-1)*n
                faces.append((f+i,f+(i+1)%n,f+n+(i+1)%n,f+n+i))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(verts)-n,len(verts))))
    mesh=bpy.data.meshes.new('Grip')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    grip=bpy.data.objects.new('Grip',mesh)
    bpy.context.collection.objects.link(grip)
    assign(grip,'Dial')
    # Coin gate, return plunger and barrel lock
    disc('Liner',84,273,1,23,2,0,56)
    disc('Nickel',84,273,4,21.7,6,1.7,56)
    disc('Rim',84,273,7.3,17.9,1.3,.5)
    disc('Nickel',84,273,8.4,16.8,2,.8)
    box('Ink',84,273,9.6,4,29,1,.35)
    disc('Rim',82,222,1,9,2,0,32)
    disc('Plunger',82,222,7,7.4,13,2,36)
    disc('Nickel',86,179,-.5,9.1,6,1,32)
    box('Ink',86,179,2.8,2.1,10,1)
    if close:
        # Card latch, coin tray stop, hinge sockets and fasteners.
        for side in (-1,1):
            box('Rim',side*124,462,-51,3,254,4,1)
            box('Case',side*135,158,1,4,292,3,1.2)
            for y in (302,32):
                disc('Nickel',side*127,y,1,3,1.7,.7,16)
                for w,h in ((3,.7),(.7,3)):
                    box('Ink',side*127,y,2,w,h,.3)
            box('Case',side*92,575,13,13,8,7,2)
        for x in (-115,-19):
            box('Rim',x,115,-10,4,11,14,1)
        for y in (261,283):
            box('Base',106,y,.9,2,7,1)
        box('Rim',0,25,-414,237,16,4,1)
        for i in range(12):
            box('Pocket',-86+i*15,107,-413,9,55,3,1)
        for x in (-129,129):
            for y in (50,252):
                box('Rim',x,y,-415,11,25,4,1)


def join_meshes():
    result=[]
    for name,objects in parts.items():
        pick(objects[0])
        for o in objects:o.select_set(True)
        if len(objects)>1:bpy.ops.object.join()
        o=bpy.context.object
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        for poly in o.data.polygons:poly.use_smooth=True
        normal=o.modifiers.new('Surface normals','WEIGHTED_NORMAL')
        normal.weight=68
        bpy.ops.object.modifier_apply(modifier=normal.name)
        o.name=('Near' if close else 'Far')+name
        o.data.name=o.name
        o.data.materials.clear()
        m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
        o.data.materials.append(m)
        result.append(o)
    return result

def bake(objs):
    # Hemisphere integration in local space. Stored separately from the enamel
    # so the upper and lower cabinets can receive different day lighting.
    verts=[]; polys=[]
    for o in objs:
        start=len(verts)
        verts.extend([v.co.copy() for v in o.data.vertices])
        polys.extend([tuple(start+i for i in f.vertices) for f in o.data.polygons])
    tree=BVHTree.FromPolygons(verts,polys)
    samples=48 if close else 16
    rays=[]
    for i in range(samples):
        a=i*2.39996323;r=math.sqrt((i+.5)/samples)
        rays.append(Vector((r*math.sin(a),r*math.cos(a),math.sqrt(1-r*r))))
    for obj in objs:
        mesh=obj.data
        colors=mesh.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='POINT')
        for v in mesh.vertices:
            normal=v.normal
            rot=normal.to_track_quat('Z','Y')
            origin=v.co+normal*.15
            amount=0
            for direction in rays:
                dist=tree.ray_cast(origin,rot@direction,48)[3]
                if dist is not None: amount+=1-dist/48
            ao=1-.52*amount/samples
            colors.data[v.index].color=(ao,ao,ao,1)
        mesh.transform(Matrix.Scale(.001,4))
        mesh.update()
    print('Cabinet',close,len(verts),len(polys))
for close in (True,False):
    parts.clear()
    model()
    bake(join_meshes())
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT/'public/cabinet.glb'),export_format='GLB',export_texcoords=False,
     export_vertex_color='ACTIVE',export_normals=True,export_cameras=False,export_lights=False,export_yup=True)
if '--master' in sys.argv:
    root=OUT/'../../local-assets/gacha-yokocho'
    root.mkdir(exist_ok=True,parents=True)
    for o in bpy.context.scene.objects:
        if o.name.startswith('Far'):o.hide_set(True);o.hide_render=True
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Cabinet.blend'),compress=True)

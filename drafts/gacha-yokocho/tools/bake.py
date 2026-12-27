# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Integrate local visibility of a broad ceiling lamp and indirect hemisphere.
Asset dimensions come from the cabinet master and the TypeScript floor plan.
Run after tools/cabinet.py. Blender ships NumPy.
"""
import bpy, math, json, subprocess
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'public/cabinet.glb'))

def save(picture,name):
    h,w=picture.shape
    image=bpy.data.images.new(name,width=w,height=h,alpha=False,float_buffer=False)
    image.colorspace_settings.name='Non-Color'
    rgba=np.ones((h,w,4),np.float32)
    # Low-pass only the sampled visibility, retaining hard penumbras.
    for _ in range(2):
        b=np.pad(picture,1,mode='edge')
        picture=(4*picture+2*(b[1:-1,:-2]+b[1:-1,2:]+b[:-2,1:-1]+b[2:,1:-1])+b[2:,2:]+b[:-2,:-2]+b[2:,:-2]+b[:-2,2:])/16
    rgba[:,:,:3]=picture[:,:,None]
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw=str(root/'public'/name)
    image.file_format='PNG'
    image.save()
    print(name,w,h,picture.min(),picture.max(),picture.mean(),flush=True)

vertices=[];faces=[]
for ob in bpy.context.scene.objects:
    if ob.type!='MESH' or not ob.name.startswith('Near'): continue
    n=len(vertices)
    vertices.extend(ob.matrix_world@v.co for v in ob.data.vertices)
    faces.extend(tuple(n+i for i in f.vertices) for f in ob.data.polygons)
tree=BVHTree.FromPolygons(vertices,faces)
rays=[]
for i in range(88):
    a=i*2.39996323;r=math.sqrt((i+.5)/88)
    d=Vector((r*math.cos(a),-math.sqrt(1-r*r),r*math.sin(a)))
    if i%2==0:d=(d+Vector((0,0,1.27))).normalized()
    rays.append(d)
# Account for the overhanging poster tray just above the printed panel.
w,h=274,302
light=np.ones((h,w))
for y in range(h):
    for x in range(w):
        p=Vector(((x+.5-137)/1000,-.0016,(y+12.5)/1000))
        dark=0
        for d in rays:
            dist=tree.ray_cast(p,d,.159)[3]
            if dist is not None:dark+=1-(dist/.159)**.72
        light[y,x]=1-.78*dark/len(rays)
save(light,'face-light.png')

# The throw of the ceiling strips and the shadow of the plinths on the aisle.
plan=json.loads(subprocess.check_output(['node','--input-type=module','-e',
  'import {racks,fixtures,obstacles} from "./src/layout.ts";import {changer} from "./src/change.ts";console.log(JSON.stringify({racks,fixtures,obstacles,changer}))'],cwd=root))
vertices=[];faces=[]
def block(x,z,w,d,y,h):
    n=len(vertices)
    vertices.extend((x+w*(i%2-.5),z+d*((i//2)%2-.5),y+h*(i//4)) for i in range(8))
    for f in [(0,1,3,2),(4,5,7,6),(0,4,5,1),(1,5,7,3),(3,7,6,2),(2,6,4,0)]:
        faces.append(tuple(n+k for k in f))
for f in plan['racks']:
    dx,dz=math.sin(f['yaw']),math.cos(f['yaw'])
    for w,d,back,y,h in [(.281,.438,.193,.082,1.799),(.236,.35,.136,0,.082),(.148,.153,-.018,0,.059)]:
        block(f['x']-dx*back,f['z']-dz*back,*((w,d) if abs(dx)<.5 else (d,w)),y,h)
for f in plan['fixtures']:
    if f['kind']=='exchange':
        c=plan['changer']
        back=f['z']-c['depth']*.5*math.cos(f['yaw'])
        block(f['x'],back,*c['footprint'],0,c['base'])
        block(f['x'],back,c['width'],c['depth'],c['base'],c['height']-c['base'])
        if f['z']<0:block(f['x'],f['z']-.464,.854,.168,0,1.88)
    else:
        block(f['x'],f['z']-.249*math.cos(f['yaw']),.794,.479,0,1.696)
for f in plan['obstacles']:
    block(f['x'],0,.895,3.79,.044,1.819)
for side in (-1,1):
    block(side*1.431,3.805,1.084,.344,0,.113)
    block(side*1.431,3.787,1.137,.39,.103,.835)
    block(side*1.431,3.706,1.023,.245,.938,.772)
    block(side*2.107,4.039,2.94,.215,0,2.34)
    block(side*3.593,4,.96,.483,0,2.59)
    for z in (-3.65,3.65):block(side*3.833,z,.426,.438,0,2.018)
tree=BVHTree.FromPolygons(vertices,faces)
rays=[]
for i in range(40):
    a=i*2.39996323;r=math.sqrt((i+.5)/40)
    rays.append(Vector((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r))))
w=512
light=np.ones((w,w))
for j in range(w):
    z=(.5-(j+.5)/w)*8.6
    for i in range(w):
        x=((i+.5)/w-.5)*8.6
        p=Vector((x,z,.002))
        ambient=0
        for d in rays:
            hit=tree.ray_cast(p,d,2.4)[3]
            if hit is not None:ambient+=1/(1+hit*1.96)
        light[j,i]=1-min(.75,1.32*ambient/len(rays))
save(light,'aisle-light.png')

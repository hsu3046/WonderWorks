"""Metric geometry and materials shared by the palace and the pond."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from math import pi, cos, sin, atan2, sqrt, radians, tau, hypot, exp
from pathlib import Path
from random import Random
from functools import lru_cache
import sys
import bpy
import numpy as np
from mathutils import Vector

if not bpy.app.background or '--' not in sys.argv:
    raise RuntimeError("Build in a separate factory-startup background process.")
args = sys.argv[sys.argv.index('--')+1:]
root = Path(args[0]).resolve()
src = root/'inputs'
sc = bpy.context.scene
sc.name = 'Gyeongbokgung (경복궁) · Late Joseon (조선)'
sc.unit_settings.system = 'METRIC'
sc.unit_settings.scale_length = 1
sc.render.engine='BLENDER_EEVEE'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
rand = Random(1889)
U = rand.uniform
choice = rand.choice

def collection(name):
    global group
    group = bpy.data.collections.new(name)
    sc.collection.children.link(group)
    return group

def link(name,data,loc=(0,0,0)):
    ob=bpy.data.objects.new(name,data)
    group.objects.link(ob)
    ob.location=loc
    return ob

@lru_cache(None)
def rgb(h):
    return tuple((k/255)**2.2 for k in bytes.fromhex(h))

def shade(c,f):
    return tuple(x*f for x in (rgb(c) if isinstance(c,str) else c))

def img(name):
    return bpy.data.images.load(str(src/name), check_existing=True)

def graph(tree):
    def node(kind, x, y, **kw):
        item=tree.nodes.new('ShaderNode'+kind)
        item.location=(x,y)
        for k,v in kw.items():
            setattr(item,k,v)
        return item
    def connect(out,inp):
        tree.links.new(out,inp)
    return node,connect

materials={}
def pigment(key,name,rough,grain=None,amount=.35,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    materials[key]=m
    tree=m.node_tree
    N,L=graph(tree)
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    c=N('VertexColor',-880,160,layer_name='Pigment').outputs['Color']
    if grain:
        coord=N('TexCoord',-1570,-130)
        tex=N('TexImage',-1140,-150,image=img(grain))
        if key in ['screen','paint','paper','crane','tiger','enamel']:
            L(coord.outputs['UV'],tex.inputs[0])
            c=tex.outputs[0]
        else:
            scale=N('VectorMath',-1380,-120,operation='MULTIPLY')
            L(coord.outputs['Object'],scale.inputs[0])
            scale.inputs[1].default_value=(.56,.56,.22) if key=='wood' else (.26,.26,.26)
            tex.projection='BOX'
            tex.projection_blend=.15
            L(scale.outputs[0],tex.inputs[0])
            bw=N('RGBToBW',-870,-170)
            L(tex.outputs[0],bw.inputs[0])
            gain=N('Math',-680,-210,operation='MULTIPLY')
            L(bw.outputs[0],gain.inputs[0])
            gain.inputs[1].default_value=25 if key=='wood' else 6
            tint=N('MixRGB',-420,100,blend_type='MULTIPLY')
            tint.inputs[0].default_value=amount
            L(c,tint.inputs[1]);L(gain.outputs[0],tint.inputs[2])
            c=tint.outputs[0]
            bump=N('Bump',-330,-275)
            bump.inputs['Strength'].default_value=.27
            bump.inputs['Distance'].default_value=.014 if key=='wood' else .035
            L(gain.outputs[0],bump.inputs['Height']);L(bump.outputs[0],bs.inputs['Normal'])
    if key=='land':
        # Clumps across slopes instead of a constant colour per survey triangle.
        forest=N('TexNoise',-1440,648)
        forest.inputs['Scale'].default_value=.052
        forest.inputs['Detail'].default_value=5.2
        forest.inputs['Roughness'].default_value=.672
        L(coord.outputs['Object'],forest.inputs[0])
        ramp=N('ValToRGB',-1120,711)
        ramp.color_ramp.elements[0].position=.277
        ramp.color_ramp.elements[0].color=(.006,.015,.008,1)
        ramp.color_ramp.elements[1].position=.744
        ramp.color_ramp.elements[1].color=(.113,.137,.069,1)
        L(forest.outputs[0],ramp.inputs[0])
        balance=N('MixRGB',-661,746,blend_type='MIX')
        balance.inputs[0].default_value=.81
        L(c,balance.inputs[1]);L(ramp.outputs[0],balance.inputs[2])
        c=balance.outputs[0]
        bump.inputs['Strength'].default_value=.735
        bump.inputs['Distance'].default_value=2.3
        L(forest.outputs[0],bump.inputs['Height'])
    if key=='water':
        # Wind is continuous in scene time, including the mirror underneath the pavilion.
        xyz=N('TexCoord',-1590,-250)
        prev=None
        for i,(freq,aspect,strength) in enumerate([(1.24,3,.17),(6.7,1.9,.095)]):
            offset=-360*i-120
            scale=N('VectorMath',-1370,offset,operation='MULTIPLY')
            L(xyz.outputs['Object'],scale.inputs[0])
            scale.inputs[1].default_value=(.56,aspect,.6)
            noise=N('TexNoise',-1090,offset,noise_dimensions='4D')
            L(scale.outputs[0],noise.inputs['Vector'])
            noise.inputs['Scale'].default_value=freq
            noise.inputs['Detail'].default_value=2.5
            noise.inputs['W'].driver_add('default_value').driver.expression=f'frame * {(.004,.009)[i]}'
            bump=N('Bump',-660+i*240,offset)
            bump.inputs['Strength'].default_value=strength
            bump.inputs['Distance'].default_value=.045 if i==0 else .012
            L(noise.outputs[0],bump.inputs['Height'])
            if prev:L(prev,bump.inputs['Normal'])
            prev=bump.outputs[0]
        L(prev,bs.inputs['Normal'])
        bs.inputs['IOR'].default_value=1.334
        bs.inputs['Coat Weight'].default_value=.43
        bs.inputs['Coat Roughness'].default_value=.12
        L(prev,bs.inputs['Coat Normal'])
    if key in ['paper','screen','leaf','lamp']:
        L(c,bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value={'paper':.74,'screen':.26,'leaf':.065,'lamp':.58}[key]
    if key in ['land','leaf','tile','stone','wood']:
        # Colour the air over distant ridges, retaining all the actual relief.
        dist=N('CameraData',-840,475).outputs['View Distance']
        haze=N('MapRange',-620,470)
        haze.inputs[1].default_value=72
        haze.inputs[2].default_value=738
        haze.inputs[4].default_value=1
        L(dist,haze.inputs[0])
        power=N('Math',-415,450,operation='POWER')
        L(haze.outputs[0],power.inputs[0]);power.inputs[1].default_value=1.16
        L(power.outputs[0],bs.inputs['Emission Strength'])
        air=bs.inputs['Emission Color']
        for frame,tint in [(1,(.186,.213,.25,1)),(1176,(.186,.213,.25,1)),
                           (1177,(.246,.179,.142,1)),(1440,(.246,.179,.142,1))]:
            air.default_value=tint
            air.keyframe_insert('default_value',frame=frame)
    L(c,bs.inputs['Base Color'])
    return m

def weave_map():
    # One mipmapped tile. Alternate warp and weft with subtle changes in dye.
    size=512
    y,x=np.mgrid[:size,:size]
    rng=np.random.default_rng(1889)
    tx,ty=tau*x/4,tau*y/4
    thread=.075*(np.cos(tx)+np.cos(ty))+.105*np.cos(tx*.5)*np.cos(ty*.5)
    thread+=rng.normal(0,.06,(1,size))+rng.normal(0,.053,(size,1))
    for n,amount in [(8,.065),(32,.097),(64,.105)]:
        grid=rng.normal(0,amount,(n,n))
        def interp(values,axis):
            lo=np.arange(size)*n/size
            frac=(lo%1).reshape((-1,1) if axis==0 else (1,-1))
            return (1-frac)*values.take(lo.astype(int),axis)+frac*values.take((lo.astype(int)+1)%n,axis)
        thread+=interp(interp(grid,0),1)
    # Tonal six-petal motifs, staggered from row to row.
    u,v=(x+64*(y//128))%128-64,y%128-64
    petal=np.hypot(u,v)-6*np.cos(6*np.arctan2(v,u))
    thread+=.18*np.exp(-((petal-40)/5)**2)+.11*np.exp(-((petal-25)/4)**2)
    rgba=np.ones((size,size,4),dtype='f')
    rgba[:,:,:3]=np.clip(.52+thread,.08,.99)[:,:,None]
    tile=bpy.data.images.new('Woven yarns',size,size,alpha=False)
    tile.colorspace_settings.name='Non-Color'
    tile.pixels.foreach_set(rgba.ravel())
    tile.update()
    tile.pack()
    return tile

def textile(key,tile,repeat,amount):
    tree=materials[key].node_tree
    N,L=graph(tree)
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Specular IOR Level'].default_value=0
    bs.inputs['Roughness'].default_value=.99
    bs.inputs['Sheen Weight'].default_value=0
    scale=N('VectorMath',-1300,525,operation='SCALE')
    scale.inputs['Scale'].default_value=repeat
    L(N('TexCoord',-1510,530).outputs['Object'],scale.inputs[0])
    tex=N('TexImage',-1080,559,image=tile,projection='BOX',projection_blend=.24)
    L(scale.outputs[0],tex.inputs[0])
    amp=N('Math',-758,570,operation='MULTIPLY')
    amp.inputs[1].default_value=1.96
    L(tex.outputs[0],amp.inputs[0])
    dyestuff=N('MixRGB',-387,366,blend_type='MULTIPLY')
    dyestuff.inputs[0].default_value=amount
    base=bs.inputs['Base Color']
    L(base.links[0].from_socket,dyestuff.inputs[1])
    L(amp.outputs[0],dyestuff.inputs[2])
    L(dyestuff.outputs[0],base)
    materials[key]['Textile repeat (m)']=1/repeat

def surfaces():
    stone='rock_face_03_diff_2k.jpg'
    pigment('stone','Granite · stippled',.78,stone,.51)
    pigment('floor','Burnished clay pavers',.275,stone,.23)
    pigment('tile','Reduction-fired giwa',.57,stone,.35)
    pigment('wood','Pine · mineral colour',.52,'wood_table_001_diff_2k.jpg',.38)
    pigment('paint','Dancheong · border and rosettes',.54,'paint.png')
    pigment('enamel','Dancheong (단청) · mineral colours',.57,'pigments.jpg')
    pigment('paper','Changho · lattice / mulberry',.76,'paint.png')
    pigment('screen','Irworobongdo · folding silk',.66,'screen.jpg')
    pigment('gold','Gilding',.32,None,metal=.77)
    pigment('bronze','Cast bronze',.4,stone,.22,.63)
    pigment('leaf','Pine and deciduous canopy',.85)
    pigment('land','Mountain face',.92,stone,.29)
    pigment('crane','Civil badge · 53.60.9',.6,'49599.jpg')
    pigment('tiger','Military badge · 51.40',.6,'49596.jpg')
    details=pigment('cloth','Skin, hair and accessories',.86)
    details.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=.09
    pigment('robe','Danryeong (단령) · silk',.99)
    pigment('hat','Samo (사모) · black gauze',.99)
    tile=weave_map()
    for key,repeat,amount in [('robe',2,.86),('hat',3.6,.79),('crane',3,.44),('tiger',3,.44)]:
        textile(key,tile,repeat,amount)
    pigment('lamp','Lamplight',.48)
    pigment('water','Wind on the pond',.115)

# UV rectangles expressed in texel coordinates relative to the upper left.
def patch(a,b,w,h):
    return (a/2048,1-(b+h)/2048,(a+w)/2048,1-b/2048)
# Brushwork atlas. Keep a texel guard around each ornament at all mip levels.
LOTUS=(.51,.521,.987,.988)
COFFER=(.012,.521,.487,.988)
LINING=[(.005,a,.995,b) for a,b in [(.378,.502),(.255,.36),(.125,.235),(.011,.11)]]
FLOW=patch(2,2,252,252)
BAND=[patch(2,258+i*256,2044,252) for i in range(3)]
PANEL=[patch(1024*(i%2)+2,1026+256*(i//2),1020,252) for i in range(5)]
LATTICE=[patch(1026+i*512,1538,508,252) for i in range(2)]
RANK=[patch(144*i+2,1794,140,252) for i in range(12)]
red='933b28'
lacquer='923221'
dark='452822'
mint='347163'
mal='25574e'
ink='201d20'
clay='32373c'
lime='e2d6bd'
cream='cdb894'
green='395a4b'
gilt='f0b357'
ivory='dfd3b5'
rock='bcb4a6'
moss='545734'
black='18191c'

V,F,C,M,T,S=[],[],[],[],[],[]
def face(v,c,mat='wood',tex=None,soft=False):
    base=len(V)
    V.extend(v);F.append(tuple(range(base,base+len(v))))
    C.append(rgb(c) if isinstance(c,str) else c)
    M.append(mat);T.append(tex);S.append(soft)

def flush(name):
    if not V: return None
    me=bpy.data.meshes.new(name)
    me.from_pydata(V,[],F)
    me.update()
    ob=link(name,me)
    slots={m:i for i,m in enumerate(dict.fromkeys(M))}
    for key in slots:me.materials.append(materials[key])
    me.polygons.foreach_set('material_index',np.asarray([slots[m] for m in M],np.int32))
    count=np.fromiter(map(len,F),dtype=np.int32)
    cols=np.ones((len(V),4),np.float32)
    cols[:,:3]=np.repeat(np.asarray(C,'f'),count,axis=0)
    attr=me.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',cols.ravel())
    if any(T):
        uv=np.zeros((len(V),2),'f')
        offsets=np.cumsum(count)-count
        for i,t in enumerate(T):
            if not t:continue
            u,v,r,s=t
            k=offsets[i]
            uv[k:k+4]=[(u,v),(r,v),(r,s),(u,s)]
        me.uv_layers.new(name='Stencil').data.foreach_set('uv',uv.ravel())
    for values in (V,F,C,M,T,S):values.clear()
    return ob

def grid(lo,hi,n):
    return [lo+(hi-lo)*i/n for i in range(n+1)]

def prism(xy,z,top,c,m='wood',tex=None,upper=None):
    a=[(x,y,z) for x,y in xy]
    b=[(x,y,top) for x,y in (upper or xy)]
    face(a[::-1],c,m,tex if len(a)==4 else None)
    face(b,c,m,tex if len(b)==4 else None)
    for i in range(len(a)):
        face([a[i-1],a[i],b[i],b[i-1]],c,m,tex)

def box(x,y,z,w,d,h,c,m='wood',tex=None):
    a,b=w*.5,d*.5
    prism([(x-a,y-b),(x+a,y-b),(x+a,y+b),(x-a,y+b)],z-h/2,z+h/2,c,m,tex)

def panel(x,y,z,w,h,uv,mat='paint',vertical=False):
    a,b=(0,w/2) if vertical else (w/2,0)
    face([(x-a,y-b,z-h/2),(x+a,y+b,z-h/2),(x+a,y+b,z+h/2),(x-a,y-b,z+h/2)],lime,mat,uv)

def rod(a,b,r,c,m='wood',n=8,r2=None,caps=True):
    A,B=Vector(a),Vector(b)
    v=(B-A).normalized()
    s=Vector((1,0,0)) if abs(v.z)>.9999 else Vector((v.y,-v.x,0)).normalized()
    q=v.cross(s)
    dirs=[s*cos(tau*i/n)+q*sin(tau*i/n) for i in range(n)]
    start=[tuple(A+u*r) for u in dirs]
    end=[tuple(B+u*(r2 if r2 is not None else r)) for u in dirs]
    for i in range(n):face([start[i-1],start[i],end[i],end[i-1]],c,m)
    if caps:
        face(start[::-1],c,m);face(end,c,m)

def post(x,y,z,top,r,c,m='wood',n=12,r2=None):
    rod((x,y,z),(x,y,top),r,c,m,n,r2)

def lathe(x,y,z,steps,c,m='stone',n=10,angle=0):
    prev=None
    for h,r in steps:
        ring=[(x+r*cos(tau*i/n+angle),y+r*sin(tau*i/n+angle),z+h) for i in range(n)]
        if prev is not None:
            for i in range(n):face([prev[i-1],prev[i],ring[i],ring[i-1]],c,m)
        else:face(ring[::-1],c,m)
        prev=ring
    face(prev,c,m)

def oval(x,y,z,w,d,h,c,m='stone',n=10,k=6):
    prev=None
    for a in grid(-1.55,1.55,k):
        ring=[(x+w*cos(a)*cos(tau*i/n),y+d*cos(a)*sin(tau*i/n),z+h*sin(a)) for i in range(n)]
        if prev is not None:
            for i in range(n):face([prev[i-1],prev[i],ring[i],ring[i-1]],c,m)
        prev=ring

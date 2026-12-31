# SPDX-License-Identifier: GPL-3.0-only
# Run with blender --background --factory-startup --python tools/inventory.py
# Five original tabletop miniatures photographed orthographically on alpha.
import bpy as B
import math, random, sys
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi
rng = random.Random(33441)
scene = B.context.scene
B.ops.object.select_all(action='SELECT')
B.ops.object.delete()
scene.render.engine='CYCLES'
scene.cycles.samples = 42
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.file_format='PNG'
scene.render.threads_mode='FIXED'
scene.render.threads=3
scene.world.use_nodes=True
scene.world.node_tree.nodes.get("Background").inputs[0].default_value=(.18,.175,.175,1)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.44
out=Path(__file__).resolve().parent.parent/'public'/'icons'
out.mkdir(parents=True,exist_ok=True)
def rgb(s):
    return [((s>>i&255)/255)**2.2 for i in [16,8,0]]+[1]
def material(name,color,metal=0,rough=.52,dark=None,scale=20,grain=.18):
    mat=B.data.materials.new(name)
    mat.use_nodes = True
    graph=mat.node_tree
    shader=graph.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=rgb(color)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    noise = graph.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=4
    if dark:
        ramp=graph.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.26
        ramp.color_ramp.elements[1].position=.61
        ramp.color_ramp.elements[0].color=rgb(dark)
        ramp.color_ramp.elements[1].color=rgb(color)
        graph.links.new(noise.outputs[0],ramp.inputs[0])
        graph.links.new(ramp.outputs[0],shader.inputs['Base Color'])
    bump=graph.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=grain
    bump.inputs['Distance'].default_value=.075
    graph.links.new(noise.outputs[0],bump.inputs['Height'])
    graph.links.new(bump.outputs[0],shader.inputs['Normal'])
    return mat
def orient(ob): ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()
B.ops.object.camera_add(location=(0,-6,4.65))
scene.camera=B.context.object
scene.camera.data.type='ORTHO'
orient(scene.camera)
for location,intensity,size,color in [((-3,-4,5),590,3.8,(1.,.875,.702)),((3,0,4),244,3,(.93,.934,1.)),((0,2,1.4),334,1.6,(1.,.622,.354))]:
    B.ops.object.light_add(type='AREA',location=location)
    light=B.context.object
    light.data.energy=intensity
    light.data.size=size
    light.data.color=color
    orient(light)
def render(name,span):
    scene.camera.data.ortho_scale=span
    scene.render.filepath = str(out/(name+'.png'))
    if '--lantern' not in sys.argv or name=='lantern': B.ops.render.render(write_still=True)
    for ob in list(scene.objects):
        if ob.type not in ('LIGHT','CAMERA'): B.data.objects.remove(ob,do_unlink=True)
def paint(ob,mat):
    ob.data.materials.append(mat)
    return ob
def ball(loc,scale,mat):
    B.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=22,location=loc)
    ob=B.context.object
    ob.scale=scale
    for p in ob.data.polygons: p.use_smooth=True
    return paint(ob,mat)
def tube(points,r,mat):
    c=B.data.curves.new('Filament','CURVE')
    c.dimensions='3D'
    c.bevel_depth=r
    c.bevel_resolution=2
    s=c.splines.new('NURBS')
    s.points.add(len(points)-1)
    for pt,co in zip(s.points,points): pt.co=(*co,1.)
    s.order_u=min(4,len(points))
    s.use_endpoint_u=True
    obj=B.data.objects.new('Thread',c)
    B.context.collection.objects.link(obj)
    return paint(obj,mat)
def mesh(points,faces,mat,smooth=True):
    g=B.data.meshes.new('Handmade')
    g.from_pydata(points,[],faces)
    g.update()
    ob=B.data.objects.new('Miniature',g)
    B.context.collection.objects.link(ob)
    for p in g.polygons: p.use_smooth=smooth
    return paint(ob,mat)
def cylinder(loc,r,length,mat,rot=(0,0,0),bevel=.01):
    B.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=length,location=loc,rotation=rot)
    ob=B.context.object
    mod=ob.modifiers.new('Rounded edge','BEVEL')
    mod.width=bevel;mod.segments=2
    return paint(ob,mat)
# A torn half loaf with three dark scoring cuts, an uneven interior and crumbs.
crust=material('Oven crust',0xba6821,0,.51,0x51220a,9,.72)
pale=material('Split crust',0xffdb79,0,.66,0xb75913,14,.64)
soft=material('Crumb',0xffe5a6,0,.86,0xaa6e24,22,.93)
def bake():
    v=[];faces=[];colors=[]
    cols=122
    along=106
    for j in range(along+1):
        u=j/along
        z=1.36*u-.68
        rad=.569*max(.0001,1-((u-.3)/.701)**2)**.39
        for i in range(cols):
            a=i*2*pi/cols
            slit=min(abs(u-p-.088*sin(a)) for p in [.226,.449,.679])
            cut=math.exp(-((slit/.056)**2)) * max(.0,cos(a))**.56
            r=(rad-.073*cut)*(1+.018*sin(a*6+u*15)+rng.uniform(-.013,.013))
            v.append((sin(a)*r,z,cos(a)*r*.836))
            if j>0:
                k=(j-1)*cols+i;kn=(j-1)*cols+(i+1)%cols
                faces.append([k,kn,kn+cols,k+cols]);colors.append(int(cut>.32))
    for j in range(1,17):
        for i in range(cols):
            x,y,z=v[i]
            v.append((x*(1-j/17),y-.021+rng.uniform(-.028,.024),z*(1-j/17)))
            k=(along+j-1)*cols+i;kn=(along+j-1)*cols+(i+1)%cols
            faces.append([k,k+cols,kn+cols,kn]);colors.append(2)
    faces.append([len(v)-1-i for i in range(cols)]);colors.append(2)
    ob=mesh(v,faces,crust)
    ob.data.materials.append(pale)
    ob.data.materials.append(soft)
    for p,idx in zip(ob.data.polygons,colors):p.material_index=idx
    ob.rotation_euler=(.111,-.16,-.687)
    ob.location=(-.046,.154,.089)
bake()
for i in range(20):
    r=rng.uniform(.022,.092)
    B.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=(rng.uniform(-.18,.785),rng.uniform(-.91,-.4),-.211))
    ob=B.context.object
    ob.scale=(rng.uniform(.9,1.6),1,.89)
    paint(ob,soft if i%3 else pale)
render('bread',2.04)

# Sticks with chipped cut ends and powder.
chalk=material('Chalk',0xfdf8e5,0,.94,0xb9b5a7,29,.51)
for x,y,angle,L in [(-.125,.117,-.88,1.69),(.125,-.186,-.768,1.11)]:
    v=[];fs=[]
    for j in range(3):
        for i in range(27):
            a=2*pi*i/27
            r=.152*rng.uniform(.946,1.044)
            v.append((cos(a)*r,(j-1)*L*.5+rng.uniform(-.031,.031),sin(a)*r))
            if j:
                k=(j-1)*27+i;kn=(j-1)*27+(i+1)%27
                fs.append([k,k+27,kn+27,kn])
    fs.extend([list(range(27)),list(range(80,53,-1))])
    ob=mesh(v,fs,chalk)
    ob.data.polygons[-2].use_smooth=False
    ob.data.polygons[-1].use_smooth=False
    ob.rotation_euler=(.13,0,angle)
    ob.location=(x,y,.014)
    mod=ob.modifiers.new('Wear','BEVEL');mod.width=.013;mod.segments=2
for i in range(30):
    r=rng.uniform(.006,.044)
    B.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=(rng.uniform(-.714,.41),rng.uniform(-.98,-.44),-.08))
    paint(B.context.object,chalk)
render('chalk',1.97)

# A ball of thread wound in small parallel skeins.
from mathutils import Euler
thread=[material('Dyed wool',c,0,.71,0x93050f,86,.27) for c in [0xf12328,0xcc0a20,0xff3e25]]
ball((0,0,.086),(.614,.614,.614),thread[1])
for band in range(14):
    m=Euler((rng.uniform(0,pi),rng.uniform(0,pi),rng.uniform(0,pi))).to_matrix()
    for strand in range(9):
        z=(strand-4)*.049
        radius=math.sqrt((.62+band*.0061)**2-z*z)
        points=[]
        for i in range(66):
            a=i*pi/32
            p=m@Vector((radius*sin(a),radius*cos(a),z+.005*sin(4*a+band)))
            points.append((p.x,p.y,p.z+.086))
        tube(points,.0239,thread[rng.choice([0,0,1,2])])
tube([(.135,-.62,-.12),(.46,-.53,-.207),(.68,-.58,-.408),(.53,-.78,-.507),(.07,-.63,-.503),(-.34,-.71,-.533),(-.53,-.65,-.58),(-.72,-.582,-.613)],.032,thread[0])
render('thread',1.928)

# A parchment survey with a hand-drawn plan and curled sides.
paper=material('Papyrus',0xffdb8d,0,.82,0x89572b,6,.27)
ink=material('Ink',0x63321b)
dye=material('Red',0xa91207)
def leaf(x,y):
    return (x+.108*y,y-.038*x+.188*x*x,.1*y+.211*x*x-.1+.039*sin(7*x))
points=[];faces=[]
for i in range(51):
    for j in range(41):
        points.append(leaf(-.799+1.598*i/50,-.8+1.6*j/40))
        k=len(points)-1
        if i and j:faces.append([k-42,k-1,k,k-41])
ob=mesh(points,faces,paper)
ob.modifiers.new('Paper','SOLIDIFY').thickness=.016
for x in [-.739,.739]:
    cylinder(leaf(x,0),.147,1.714,paper,(pi/2+.119,0,-.1))
    p=Vector(leaf(x,0))
    tube([p+Vector((.009*i*cos(i*.173),-.851,.009*i*sin(i*.173))) for i in range(16)],.013,ink)
for path in [[(-.522,-.66),(-.522,.64),(.533,.64),(.533,-.66),(-.522,-.66)],[(-.233,-.66),(-.233,.15),(.236,.15),(.236,.64)],[(-.522,.391),(-.02,.391),(-.02,.15)],[(.51,-.497),(.261,-.497),(.261,-.04),(-.213,-.04)]]:
    for (x,y),(a,b) in zip(path,path[1:]):
        tube([Vector(leaf(x+(a-x)*t/14,y+(b-y)*t/14))+Vector((0,0,.019)) for t in range(15)],.025,ink)
for d in [-1,1]:
    tube([Vector(leaf(-.025+d*.162,-.543))+Vector((0,0,.046)),Vector(leaf(.025-d*.162,-.165))+Vector((0,0,.046))],.046,dye)
render('map',2.303)

# A pierced bronze lamp with a luminous piece of amber in a petal cage.
scene.camera.location=(1.02,-6,1.51)
orient(scene.camera)
bronze=material('Aged bronze',0xd47f36,.82,.33,0x3f241a,7,.25)
gold=material('Burnished edges',0xffca69,.77,.26,0xb7601b,13,.13)
verdigris=material('Inlaid enamel',0x309586,.48,.3,0x0d2725,9)
def hoop(z,r,w,metal):
    B.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=60,location=(0,0,z))
    paint(B.context.object,metal)
def shell(profile,metal):
    vs=[];fs=[]
    for j,(r,h) in enumerate(profile):
        for i in range(48):
            a=2*pi*i/48
            vs.append((r*cos(a),r*sin(a),h))
            k=j*48+i;n=j*48+(i+1)%48
            if j:fs.append([k-48,n-48,n,k])
    mesh(vs,fs,metal)
shell([(0,-.98),(.49,-.98),(.55,-.92),(.435,-.79),(.59,-.64),(.58,-.54),(0,-.56)],bronze)
shell([(0,.33),(.61,.33),(.61,.42),(.5,.51),(.43,.54),(.31,.67),(.13,.71),(.105,.82),(0,.82)],bronze)
for z,r,w,m in [(-.935,.526,.033,gold),(-.812,.47,.035,verdigris),(-.66,.58,.031,gold),(-.56,.59,.03,gold),
                (.326,.614,.029,gold),(.423,.61,.029,gold),(.517,.48,.038,verdigris),(.69,.217,.032,gold),(.793,.123,.04,gold)]:
    hoop(z,r,w,m)
for i in range(12):
    a=pi*(i+.5)/6+.12
    def at(r,z,t=0):return (r*sin(a+t),-r*cos(a+t),z)
    ball(at(.599,-.605),(.036,)*3,gold)
    tube([at(.49,.522),at(.39,.652),at(.13,.73)],.023,gold)
    if i%2==0:
        tube([at(.555,-.56),at(.666,-.35),at(.624,.07),at(.528,.365)],.042,bronze)
        for sign in [-1,1]:
            tube([at(.58,-.556,sign*.31),at(.66,-.484,sign*.14),at(.644,-.23)],.024,gold)
            tube([at(.586,.345,sign*.27),at(.601,.29,sign*.101),at(.628,.075)],.024,gold)
        ball(at(.632,-.113),(.072,.072,.11),gold)
        ball(at(.671,-.113),(.05,.05,.076),verdigris)
for sign in [-1,1]:
    tube([(sign*r,0,z) for r,z in [(.565,.38),(.76,.51),(.668,.748),(.4,1.06),(.148,1.15),(0,1.15)]],.049,bronze)
    ball((sign*.599,0,.404),(.083,)*3,gold)
    tube([(sign*r,0,z) for r,z in [(.58,.44),(.84,.471),(.833,.73),(.77,.8)]],.033,gold)
amber=material('Sunstone',0xffad21,.12,.22,0xd94209,5)
bs=amber.node_tree.nodes.get('Principled BSDF')
bs.inputs['Emission Color'].default_value=(1.,.327,.018,1.)
bs.inputs['Emission Strength'].default_value=4.3
B.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.483,location=(0,0,-.113))
stone=paint(B.context.object,amber)
stone.scale=(1,1,1.12)
for p in stone.data.vertices:p.co*=rng.uniform(.929,1.04)
for intensity in [1.3,2.6,6.2,10.]:
    facet=amber.copy()
    facet.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=intensity
    stone.data.materials.append(facet)
for f in stone.data.polygons:
    f.material_index=rng.choice([0,1,2,3,3,4])
render('lantern',2.36)

# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Bake a native studio copy in a fresh, unbound Blender process, never a live session."""
from pathlib import Path
from mathutils import Vector
from math import radians, pi, sin, cos
import bpy
import numpy as np
import json
import runpy
import sys

if not bpy.app.background or bpy.data.filepath or len(bpy.data.scenes) != 1:
    raise RuntimeError("A new, disposable background process is required")
starter = bpy.context.scene
if sorted(o.type for o in starter.objects) != ["CAMERA", "LIGHT", "MESH"]:
    raise RuntimeError("Unexpected startup scene, refusing to change it")
folder, terrain_path, output = [Path(v).resolve() for v in sys.argv[sys.argv.index("--")+1:]]
if output.exists():
    raise FileExistsError("Choose an unused output path")
print("STUDIO", bpy.app.version_string, bpy.context.mode, starter.unit_settings.system,
      starter.unit_settings.scale_length, bpy.context.view_layer.name, flush=True)
manifest = json.loads((folder/"manifest.json").read_text())
records = manifest["models"]
source = Path(__file__).resolve().parent.parent
meta = {item["id"]:item for item in records}
assert len(meta)==20
home = bpy.data.scenes.new("01   /   LANDMARKS     ·     Desert light")
pair = bpy.data.scenes.new("02   /   SEOUL  +  TOKYO     ·     Elevation")
full = bpy.data.scenes.new("03   /   WORLD     ·     20 landmarks")
bpy.context.window.scene = full
before = set(bpy.data.objects)
result = bpy.ops.import_scene.gltf(filepath=str(folder/"Skyline-20.glb"), import_pack_images=True)
assert "FINISHED" in result
models = {o["id"]:o for o in bpy.data.objects if o not in before and o.type=="MESH"}
assert set(models)==set(meta)
for obj in models.values():
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
# Only this process's pristine empty startup scene is discarded, never a user file.
bpy.data.scenes.remove(starter)

def group(scene,name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def item(collection,name,data,xyz):
    obj=bpy.data.objects.new(name,data)
    collection.objects.link(obj)
    obj.location=xyz
    return obj

def make_node(tree,kind,x=0,y=0):
    node=tree.nodes.new(kind)
    node.location=(x,y)
    return node

def connect(tree,out,n,i):
    tree.links.new(out,n.inputs[i])

def lit_material(name,color):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1)
    nt=mat.node_tree
    emit=make_node(nt,"ShaderNodeEmission",0,50)
    emit.inputs["Color"].default_value=(*color,1)
    connect(nt,emit.outputs[0],nt.nodes.get("Material Output"),"Surface")
    return mat

def ramp(nt,wire,positions,x,y):
    n=make_node(nt,"ShaderNodeValToRGB",x,y)
    e=n.color_ramp.elements
    e[0].position=positions[0][0]
    e[0].color=(*positions[0][1],1)
    e[1].position=positions[-1][0]
    e[1].color=(*positions[-1][1],1)
    for at,tint in positions[1:-1]:
        e.new(at).color=(*tint,1)
    connect(nt,wire,n,0)
    return n.outputs[0]

sun_from = Vector((-.255,.961,.128)).normalized()
def sky():
    world=bpy.data.worlds.new("Sunset   /   open sky")
    nt=world.node_tree
    bg=nt.nodes.get("Background")
    tex=make_node(nt,"ShaderNodeTexCoord",-1290,20)
    sep=make_node(nt,"ShaderNodeSeparateXYZ",-1070,230)
    connect(nt,tex.outputs["Generated"],sep,0)
    tone=ramp(nt,sep.outputs["Z"],[(0,(3.9,1.87,.56)),(.08,(1.9,.856,.337)),
              (.195,(.339,.356,.374)),(.31,(.061,.143,.206)),(1,(.035,.08,.18))],-810,380)
    dot=make_node(nt,"ShaderNodeVectorMath",-1040,-110)
    dot.operation="DISTANCE"
    dot.inputs[1].default_value=sun_from
    connect(nt,tex.outputs["Generated"],dot,0)
    disk=ramp(nt,dot.outputs["Value"],[(0,(36,29,20)),(.014,(33,29,21)),(.018,(2.6,1.8,.72)),
             (.044,(.83,.53,.12)),(.13,(.15,.07,.02)),(.32,(0,0,0)),(1,(0,0,0))],-780,-115)
    add=make_node(nt,"ShaderNodeVectorMath",-420,160)
    add.operation="ADD"
    connect(nt,tone,add,0)
    connect(nt,disk,add,1)
    # Stretched cirrus follows the camera direction, with no cloud shadow on the models.
    stretch=make_node(nt,"ShaderNodeVectorMath",-1070,-474)
    stretch.operation="MULTIPLY"
    stretch.inputs[1].default_value=(3.6,6.8,39)
    connect(nt,tex.outputs["Generated"],stretch,0)
    weather=make_node(nt,"ShaderNodeTexNoise",-840,-468)
    weather.inputs["Scale"].default_value=1.25
    weather.inputs["Detail"].default_value=4.
    weather.inputs["Roughness"].default_value=.53
    weather.inputs["Distortion"].default_value=.37
    connect(nt,stretch.outputs[0],weather,0)
    wisps=ramp(nt,weather.outputs["Fac"],[(0,(0,0,0)),(.493,(0,0,0)),
        (.561,(.038,.02,.01)),(.665,(.30,.132,.046)),(1,(.84,.43,.16))],-560,-468)
    combined=make_node(nt,"ShaderNodeVectorMath",-120,176)
    combined.operation="ADD"
    connect(nt,add.outputs[0],combined,0)
    connect(nt,wisps,combined,1)
    bg.location=(145,176)
    nt.nodes.get("World Output").location=(400,176)
    connect(nt,combined.outputs[0],bg,0)
    bg.inputs[1].default_value=.92
    return world

def configure(scene,width,height,world):
    scene.world=world
    scene.unit_settings.system="METRIC"
    scene.unit_settings.scale_length=1.
    scene.unit_settings.length_unit="METERS"
    scene.render.engine="CYCLES"
    scene.cycles.samples=24
    scene.cycles.max_bounces=4
    scene.cycles.use_denoising=True
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath="//renders/"+scene.name.split()[0]+"-"
    scene.render.film_transparent=False
    scene["Artist"]="AIB Inc. / https://www.aib.vote"
    scene["Height datum"]="Z = 0 m, including structure, antenna or pedestal as noted"
    scene["Reference"]="See SKYLINE - SOURCES in the Text Editor"
    scene.view_settings.view_transform="AgX"
    scene.view_settings.look="AgX - Medium High Contrast"
    scene.render.fps=30

def cam(collection,label,point,target,lens=45,span=0):
    data=bpy.data.cameras.new(label)
    data.clip_start=.12
    data.clip_end=48000
    data.lens=lens
    data.sensor_width=36
    if span:
        data.type="ORTHO"
        data.ortho_scale=span
    o=item(collection,label,data,point)
    o.rotation_euler=(Vector(target)-Vector(point)).to_track_quat('-Z','Y').to_euler()
    return o

def lighting(collection,side=False):
    key=bpy.data.lights.new("Dune light" if not side else "Elevation light","SUN")
    key.energy=4.8 if not side else 2.55
    key.color=(1,.731,.49) if not side else (1,.925,.84)
    key.angle=radians(1.5)
    obj=item(collection,key.name,key,(-885,566,1160))
    direct=sun_from if not side else Vector((-.52,-.57,.65)).normalized()
    obj.rotation_euler=(-direct).to_track_quat('-Z','Y').to_euler()
    if not side:
        fill=bpy.data.lights.new("Open sky   /   fill","SUN")
        fill.color=(.64,.784,1.)
        fill.energy=1.37
        fill.angle=.7
        f=item(collection,fill.name,fill,(700,-1240,778))
        f.rotation_euler=Vector((-.44,.71,-.61)).to_track_quat('-Z','Y').to_euler()

def desert():
    vertices=np.fromfile(terrain_path,dtype='<f4').reshape((-1,3))
    nx,ny=460,480
    assert len(vertices)==(nx+1)*(ny+1)
    idx=np.arange(len(vertices),dtype=np.int32).reshape(ny+1,nx+1)[:-1,:-1].ravel()
    faces=np.stack([idx,idx+1,idx+nx+2,idx+nx+1],axis=1)
    mesh=bpy.data.meshes.new("Dunes   /   460 × 480")
    mesh.from_pydata(vertices.tolist(),[],faces.tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    mat=bpy.data.materials.new("Sand 03   /   Charlotte Baglioni")
    mat.diffuse_color=(.67,.391,.177,1.)
    nt=mat.node_tree
    shader=nt.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.93
    tex=make_node(nt,"ShaderNodeTexCoord",-1135,160)
    scale=make_node(nt,"ShaderNodeVectorMath",-903,160)
    scale.operation="SCALE"
    scale.inputs["Scale"].default_value=.031
    connect(nt,tex.outputs["Object"],scale,0)
    sand=make_node(nt,"ShaderNodeTexImage",-657,163)
    sand.image=bpy.data.images.load(str(source/"public/sand.jpg"))
    sand.image.pack()
    sand.image.filepath_raw="//textures/Sand03.jpg"
    connect(nt,scale.outputs[0],sand,0)
    tint=make_node(nt,"ShaderNodeMixRGB",-245,247)
    tint.blend_type="MULTIPLY"
    tint.inputs[0].default_value=.84
    tint.inputs[2].default_value=(1.9,.87,.381,1)
    connect(nt,sand.outputs[0],tint,1)
    bump=make_node(nt,"ShaderNodeBump",-286,-65)
    bump.inputs["Strength"].default_value=.33
    bump.inputs["Distance"].default_value=.161
    connect(nt,sand.outputs[0],bump,"Height")
    fine=make_node(nt,"ShaderNodeVectorMath",-1072,-273)
    fine.operation="SCALE"
    fine.inputs["Scale"].default_value=.5
    connect(nt,tex.outputs["Object"],fine,0)
    micro=make_node(nt,"ShaderNodeTexImage",-822,-271)
    micro.image=bpy.data.images.load(str(source/"public/surfaces/dunes-normal.jpg"))
    micro.image.colorspace_settings.name="Non-Color"
    micro.image.pack()
    micro.image.filepath_raw="//textures/Sand03-normal.jpg"
    connect(nt,fine.outputs[0],micro,0)
    grain=make_node(nt,"ShaderNodeNormalMap",-565,-273)
    grain.space="OBJECT"
    grain.inputs["Strength"].default_value=.36
    connect(nt,micro.outputs["Color"],grain,"Color")
    connect(nt,grain.outputs["Normal"],bump,"Normal")
    # A large slow drift modulates the direction of the smaller wind ripples.
    # All coordinates are in metres so the grain is shared between cameras.
    drift=make_node(nt,"ShaderNodeTexNoise",-2140,-970)
    drift.inputs["Scale"].default_value=.034
    drift.inputs["Detail"].default_value=3.1
    drift.inputs["Roughness"].default_value=.45
    connect(nt,tex.outputs["Object"],drift,"Vector")
    wind=make_node(nt,"ShaderNodeVectorRotate",-2120,-1350)
    wind.rotation_type='Z_AXIS'
    wind.inputs["Angle"].default_value=-.534
    connect(nt,tex.outputs["Object"],wind,"Vector")
    bands=make_node(nt,"ShaderNodeVectorMath",-1870,-1360)
    bands.operation="MULTIPLY"
    bands.inputs[1].default_value=(.13,1.36,.12)
    connect(nt,wind.outputs[0],bands,0)
    bend=make_node(nt,"ShaderNodeVectorMath",-1610,-1320)
    bend.operation="MULTIPLY_ADD"
    bend.inputs[1].default_value=(2.,9.,0.)
    connect(nt,drift.outputs["Color"],bend,0)
    connect(nt,bands.outputs[0],bend,2)
    crest=make_node(nt,"ShaderNodeTexNoise",-1365,-1320)
    crest.inputs["Scale"].default_value=.81
    crest.inputs["Detail"].default_value=2.45
    crest.inputs["Roughness"].default_value=.45
    crest.inputs["Distortion"].default_value=.24
    connect(nt,bend.outputs[0],crest,"Vector")
    ripples=make_node(nt,"ShaderNodeBump",-102,-185)
    ripples.inputs["Strength"].default_value=.59
    ripples.inputs["Distance"].default_value=.092
    connect(nt,crest.outputs["Fac"],ripples,"Height")
    connect(nt,bump.outputs["Normal"],ripples,"Normal")
    connect(nt,ripples.outputs["Normal"],shader,"Normal")
    blend=make_node(nt,"ShaderNodeMixRGB",-1120,-973)
    blend.inputs[0].default_value=.30
    connect(nt,drift.outputs["Fac"],blend,1)
    connect(nt,crest.outputs["Fac"],blend,2)
    shade=make_node(nt,"ShaderNodeMapRange",-862,-973)
    shade.inputs["From Min"].default_value=.21
    shade.inputs["From Max"].default_value=.79
    shade.inputs["To Min"].default_value=.69
    shade.inputs["To Max"].default_value=1.29
    shade.clamp=True
    connect(nt,blend.outputs[0],shade,"Value")
    grains=make_node(nt,"ShaderNodeMixRGB",-54,362)
    grains.blend_type="MULTIPLY"
    grains.inputs[0].default_value=1.
    connect(nt,tint.outputs[0],grains,1)
    connect(nt,shade.outputs[0],grains,2)
    connect(nt,grains.outputs[0],shader,"Base Color")

    # Let the foundations block part of the sand's indirect fill. Cycles still
    # traces all direct illumination and contact shadows on the real geometry.
    ambient=make_node(nt,"ShaderNodeAmbientOcclusion",-799,-1355)
    ambient.samples=4
    ambient.inputs["Distance"].default_value=11.
    contact=make_node(nt,"ShaderNodeMath",-508,-1335)
    contact.operation="MULTIPLY_ADD"
    contact.inputs[1].default_value=.78
    contact.inputs[2].default_value=.22
    connect(nt,ambient.outputs["AO"],contact,0)
    bounce=make_node(nt,"ShaderNodeMath",-305,-1250)
    bounce.operation="MULTIPLY"
    connect(nt,contact.outputs[0],bounce,0)
    connect(nt,shade.outputs[0],bounce,1)
    fill=make_node(nt,"ShaderNodeMath",-40,-1100)
    fill.name="Sand   /   Indirect fill"
    fill.operation="MULTIPLY"
    fill.inputs[1].default_value=.40
    connect(nt,bounce.outputs[0],fill,0)
    connect(nt,fill.outputs[0],shader,"Emission Strength")
    shader.inputs["Emission Color"].default_value=(.42,.149,.057,1)
    separate=make_node(nt,"ShaderNodeSeparateXYZ",-895,-580)
    connect(nt,tex.outputs["Object"],separate,0)
    distance=make_node(nt,"ShaderNodeMath",-665,-580)
    distance.operation="ABSOLUTE"
    connect(nt,separate.outputs["Y"],distance,0)
    depth=make_node(nt,"ShaderNodeMapRange",-340,-580)
    depth.inputs["From Min"].default_value=190.
    depth.inputs["From Max"].default_value=5200.
    depth.clamp=True
    connect(nt,distance.outputs[0],depth,"Value")
    haze=make_node(nt,"ShaderNodeEmission",90,-610)
    haze.inputs["Color"].default_value=(2.01,1.023,.35,1)
    transition=make_node(nt,"ShaderNodeMixShader",435,70)
    connect(nt,depth.outputs[0],transition,0)
    connect(nt,shader.outputs[0],transition,1)
    connect(nt,haze.outputs[0],transition,2)
    target=nt.nodes.get("Material Output")
    target.location=(710,70)
    connect(nt,transition.outputs[0],target,"Surface")
    mesh.materials.append(mat)
    return mesh


def label(group,title,text,size,xyz,mat,align="CENTER"):
    curve=bpy.data.curves.new(title,'FONT')
    curve.align_x=align
    curve.align_y='CENTER'
    curve.body=text
    curve.size=size
    curve.materials.append(mat)
    obj=item(group,title,curve,xyz)
    obj.rotation_euler[0]=pi/2
    return obj

def line(group,title,points,mat,thickness=.49):
    curve=bpy.data.curves.new(title,'CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=thickness
    curve.bevel_resolution=0
    poly=curve.splines.new("POLY")
    poly.points.add(len(points)-1)
    for p,xyz in zip(poly.points,points):
        p.co=(*xyz,1.)
    curve.materials.append(mat)
    return item(group,title,curve,(0,0,0))

warm=sky()
cool=bpy.data.worlds.new("Studio   /   cool")
light_path=make_node(cool.node_tree,"ShaderNodeLightPath",-830,15)
background=make_node(cool.node_tree,"ShaderNodeMixRGB",-510,0)
connect(cool.node_tree,light_path.outputs["Is Camera Ray"],background,0)
background.inputs[1].default_value=(.675,.817,.985,1)
background.inputs[2].default_value=(.013,.031,.058,1)
connect(cool.node_tree,background.outputs[0],cool.node_tree.nodes["Background"],0)
configure(home,2160,1350,warm)
configure(pair,2160,1350,cool)
configure(full,2880,1440,warm)
dunes=desert()
for mat in bpy.data.materials:
    if ' / ' not in mat.name or not mat.node_tree:continue
    key=mat.name.split(' / ')[-1].split('.')[0]
    tint=manifest["reviewColors"].get(key)
    if tint:mat.diffuse_color=(*tint,1)
    bsdf=next((n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None)
    if not bsdf:continue
    # Retain the imported core PBR links. The finish layer adds a sharper
    # second highlight on laminated panes and satin reflection on aluminium.
    if key in {'glass','lobby','darkglass','crystal','slate','patina','blue','hotel','pearl','deep','jade','sapphire','teal','crown','azure','emerald','base'}:
        bsdf.inputs["Coat Weight"].default_value=.312
        bsdf.inputs["Coat Roughness"].default_value=.119
        bsdf.inputs["IOR"].default_value=1.494
        bsdf.inputs["Specular IOR Level"].default_value=.617
    if key in {'silver','trim','steel','pewter','spandrel'} and bsdf.inputs.get("Anisotropic"):
        bsdf.inputs["Anisotropic"].default_value=.32
    if key=='pool':
        bsdf.inputs["Coat Weight"].default_value=.42
        bsdf.inputs["Coat Roughness"].default_value=.056
for im in bpy.data.images:
    if im.source=="FILE" and im.has_data:
        if not im.packed_file:im.pack()
        im.filepath_raw="//textures/"+Path(im.filepath).name
        assert im.packed_file

# Object copies share the original 20 editable mesh datablocks across views.
def populate(scene,choices):
    group_name=scene.name.split()[0]+"   /   Architecture"
    coll=group(scene,group_name)
    for k,(name,x) in enumerate(choices.items(),1):
        base=models[name]
        o=base if scene==full else base.copy()
        src=meta[name]
        o.location=(x,0,0)
        o.name=f"{scene.name[:2]}.{k:02d}   {src['name']}   ·   {src['metresToTip']} m"
        coll.objects.link(o)
        o['preset']=scene.name[:2]
        o["Height above ground (m)"]=float(src['metresToTip'])
        assert abs(o.location.z)<.001
    return coll

locations={name:models[name].location.x for name in meta}
populate(full,locations)
populate(home,dict(liberty=-714,eiffel=-360,lotte=0,skytree=313,burj=657))
populate(pair,dict(lotte=-220,skytree=220))
for sc in (home,full):
    c=group(sc,sc.name[:2]+"   /   Desert")
    item(c,"Wind-carved sand",dunes,(0,0,0))
    lighting(c)
views=group(home,"01   /   Cameras")
home.camera=cam(views,"A   /   Golden hour",(0,-2088,253),(0,0,350),42.2)
cam(views,"B   /   Lotte Sky Bridge",(1,-52,546.7),(0,0,541.1),55)
cam(views,"C   /   Tokyo Skytree",(281,-96,462.2),(313,0,445.4),59)
cam(views,"D   /   Liberty",(-733,-180,53),(-714,0,41),31.2)
cam(views,"E   /   Eiffel",(-358,-800,100),(-360,0,155),46.9)
views=group(full,"03   /   Cameras")
extent=sum(m["bounds"][0] for m in records)+(len(records)-1)*manifest["gap"]
stand_off=(extent+124)*43.6/(36*.93)
full.camera=cam(views,"F   /   Twenty at dusk",(0,-stand_off,442),(0,0,357),43.6)
cam(views,"G   /   Approach from the west",(-2437,-2643,556),(-313,0,338),38.5)
cam(views,"H   /   The clock",(locations['makkah']-20,-222,452),(locations['makkah'],0,459),36.3)
# Close lenses use the same surveyed datum as the distant view.
def near_view(title,name,angle,tilt,height,span,offset=0.):
    d=span*1.49
    x=locations[name]+offset
    target=(x,0,height)
    eye=(x+d*sin(angle)*cos(tilt),-d*cos(angle)*cos(tilt),height+d*sin(tilt))
    return cam(views,title,eye,target,36*d/(2*span))
near_view("J   /   Plaza sequence","one",-2.49,.39,24,484,-66)
near_view("K   /   Seoul entry","lotte",-.15,.224,16,120)
near_view("L   /   Sky Arena","skytree",.62,.267,16,130)
near_view("M   /   Twin facades","petronas",2.91,.176,41,168)
near_view("N   /   The masonry of Khufu","giza",.25,.215,50,262)
pairstage=group(pair,"02   /   Studio")
lighting(pairstage,True)
pair.camera=cam(pairstage,"I   /   1 m elevation",(0,-2050,331),(0,0,331),span=1270)
ink=lit_material("Drafting   /   Ink",(1.66,1.76,1.86))
minor=lit_material("Drafting   /   Lines",(.113,.19,.29))
accent=lit_material("Drafting   /   Accent",(3.85,1.19,.245))
guide=group(pair,"02   /   Dimensions   ·   toggle to hide")
for z in range(0,651,10):
    line(guide,f"Tick {z}",[(-548,-95,z),(-531 if z%50==0 else -539,-95,z)],ink,.72 if z%50==0 else .47)
    if z%100==0:
        label(guide,f"Mark {z}",str(z),18,(-556,-95,z),ink,"RIGHT")
        if z:line(guide,f"Level {z}",[(-531,126,z),(559,126,z)],minor,.39)
line(guide,"Ground",[(-548,-96,0),(558,-96,0)],ink,1.)
line(guide,"Axis",[(-548,-96,0),(-548,-96,655)],ink,.7)
label(guide,"Units","m",19,(-552,-95,677),ink,"RIGHT")
for k,x in (('lotte',-220),('skytree',220)):
    z=meta[k]["metresToTip"]
    label(guide,k+" city",("SEOUL     /     LOTTE WORLD TOWER" if x<0 else "TOKYO     /     TOKYO SKYTREE"),
          16,(x,-95,-22),ink)
    label(guide,k+" dimension",str(z)+" m",27,(x,-95,z+27),ink)
    line(guide,k+" leading",[(x+(-14 if x>0 else 19),-95,z),(0,-95,z)],accent,.81)
    line(guide,k+" cap",[(-7,-95,z),(7,-95,z)],accent,1.13)
line(guide,"Delta",[(0,-95,555.7),(0,-95,634)],accent,1.08)
label(guide,"Diff","78.3 m",22,(49,-95,595),accent)
night = runpy.run_path(str(source/"tools/night_blender.py"))["add_night"](
    source, terrain_path, full, models, dunes, configure, item, group, cam)
scenes=(home,pair,full,night)
assert len([o for o in night.objects if "id" in o])==20
# Store credits as actual plain text datablocks, without dependencies on disk.
for n,v in [("SKYLINE - SOURCES",(source/"SOURCE_NOTICE.md").read_text()),
            ("SKYLINE - DATA LICENCES",(source/"docs/THIRD_PARTY.txt").read_text()),
            ("SKYLINE - MODEL DATA",(folder/"manifest.json").read_text()),
            ("SKYLINE - README","Skyline · AIB Inc. / https://www.aib.vote\n\nSelect scenes from the Scene menu.\n01   Five landmarks and the desert at sunset.\n02   Lotte / Skytree orthographic comparison. Toggle Dimensions to hide guides.\n03   Opens on all twenty landmarks, with 46 m gaps between bounding boxes.\n04   Night under Orion. The sky, moon, facade lights and plazas are built into the file.\nJ to M   Ground views of the plazas, Seoul, Tokyo and Kuala Lumpur.\nN   Reconstructed limestone courses of the Great Pyramid.\nO, P, Q, R   The whole skyline, Tokyo Skytree, Paris and Tokyo towers and the western landmarks at night.\nThe plazas are artistic reconstructions. All PBR texture maps are packed.\n\nObjects in different views share editable mesh data. The original height is stored in the object properties. World Z = 0 m. See the SOURCES text block for authors.\n")]:
    block=bpy.data.texts.new(n)
    block.write(v)
    block.use_fake_user=True
bpy.context.window.scene=full
for scene in scenes:
    scene.view_layers[0].update()
    scene.view_layers[0].objects.active=None
for area in bpy.context.screen.areas:
    if area.type!="VIEW_3D":continue
    space=area.spaces.active
    space.clip_start=.18
    space.clip_end=48000
    space.camera=full.camera
    space.shading.color_type='MATERIAL'
    space.shading.type='MATERIAL'
    space.shading.use_scene_world=True
    space.shading.use_scene_lights=True
    space.overlay.show_overlays=False
    space.region_3d.view_distance=1600
    space.region_3d.view_location=(0,0,329)
    space.region_3d.view_perspective="CAMERA"
    space.region_3d.view_camera_zoom=5.
bpy.context.view_layer.update()
assert len([o for o in full.objects if "id" in o])==20
assert len([o for o in home.objects if "id" in o])==5
assert len([o for o in pair.objects if "id" in o])==2
output.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True,check_existing=True)
print("STUDIO OK",output.name,output.stat().st_size)


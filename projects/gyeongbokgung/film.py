"""Camera blocking, sky rotation, practical lighting, colour and preview rendering."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from studio import *
FPS=24
# Duration, name, (position, target, 36 mm equivalent focal length) at each end.
SHOTS=[
(6,'01 · Bugaksan (북악산)',((18,-128,28),(-2,-23,15),32),((8,-114,21),(-3,-20,12),35)),
(7,'02 · Geunjeongmun (근정문)',((0,-92.5,2.38),(0,0,8.4),26),((0,-72.2,2.18),(0,0,10.12),29)),
(6,'03 · Court',((-24,-66,1.71),(-1,-15,7.94),29),((-16.75,-61.86,1.855),(1.5,-8,8.635),29)),
(6,'04 · Terraces',((9.9,-43.1,2.55),(1,-10,10.336),23),((5.78,-36,4.98),(-.8,-9,12.25),21)),
(7,'05 · Throne',((0,-12.4,5.21),(0,5.77,7.86),23),((0,-4.46,5.28),(0,6.21,7.46),24)),
(5,'06 · Dragons',((1.77,-2.42,6.849),(-.5,2.11,15.13),17),((-.61,-1.304,7.195),(0,1.49,17.27),20)),
(6,'07 · Stone bridge',((-73.9,77.08,5.7),(-74.9,119.38,2.76),40),((-71.04,86.773,4.43),(-75.9,120.12,2.9),36)),
(6,'08 · Under the pavilion',((-83.63,125.005,3.105),(-109.32,128.57,3.64),23),((-97.21,126.566,2.87),(-122.33,130.06,3.2),23)),
(6,'09 · Gyeonghoeru (경회루)',((-141.0,73.74,1.068),(-99.0,127.1,7.96),27),((-124.0,74.61,2.444),(-98.3,125.644,9.12),26)),
(5,'10 · Inwangsan (인왕산)',((-58.45,81.4,15.937),(-118,128.67,9.13),26),((-48.7,73.14,28.3),(-154,116,18.875),23.5))]
duration=sum(s[0] for s in SHOTS)
def sequence():
    start=1
    for idx,(seconds,title,a,b) in enumerate(SHOTS):
        yield idx,start,start+seconds*FPS-1,title,a,b
        start+=seconds*FPS

def camera():
    c=bpy.data.cameras.new('35 mm · crane')
    cam=link('Walk · Gyeongbokgung (경복궁)',c)
    sc.camera=cam
    c.clip_end=8300
    c.clip_start=.09
    c.sensor_width=36
    cam.rotation_mode='QUATERNION'
    sc.frame_start=1;sc.frame_end=FPS*duration
    sc.render.fps=FPS
    for idx,start,end,title,a,b in sequence():
        sc.timeline_markers.new(title,frame=start)
        for f in range(start,end+1):
            u=(f-start)/(end-start)
            t=.54*u+.46*u*u*(3-2*u)
            p=Vector(a[0]).lerp(Vector(b[0]),t)
            target=Vector(a[1]).lerp(Vector(b[1]),t)
            cam.location=p
            cam.rotation_quaternion=(target-p).to_track_quat('-Z','Y')
            c.lens=a[2]*(1-t)+b[2]*t
            cam.keyframe_insert('location',frame=f)
            cam.keyframe_insert('rotation_quaternion',frame=f)
            c.keyframe_insert('lens',frame=f)
    return cam

def light(name,loc,target,energy,color,size,kind='AREA',shadow=True):
    l=bpy.data.lights.new(name,kind)
    l.energy=energy
    l.color=color
    if kind=='AREA':
        l.shape='DISK'
        l.size=size
    else:l.angle=radians(size)
    l.use_shadow=shadow
    ob=link(name,l,loc)
    ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return ob

def lights():
    world=bpy.data.worlds.new('Morning and evening skies')
    sc.world=world
    world.use_nodes=True
    N,L=graph(world.node_tree)
    coord=N('TexCoord',-1500,0)
    mix=N('MixRGB',-622,0,blend_type='MIX')
    for j,(path,turn) in enumerate([('kloofendal_48d_partly_cloudy_puresky_1k.hdr',.047),
                                      ('kloppenheim_01_puresky_1k.hdr',2.422)]):
        mapping=N('Mapping',-1220,370-j*630)
        mapping.inputs['Rotation'].default_value[2]=turn
        env=N('TexEnvironment',-954,370-j*630,image=img(path))
        L(coord.outputs['Generated'],mapping.inputs[0]);L(mapping.outputs[0],env.inputs[0])
        L(env.outputs[0],mix.inputs[1+j])
    # Add an optical corona on the same bearing as the low, western sun.
    def sunset_sky(base):
        normal=N('VectorMath',-922,-820,operation='DOT_PRODUCT')
        normal.inputs[1].default_value=Vector((-12,-1.5,2.179)).normalized()
        L(coord.outputs['Generated'],normal.inputs[0])
        d=N('Math',-679,-815,operation='MAXIMUM')
        L(normal.outputs[1],d.inputs[0]);d.inputs[1].default_value=0
        c=base
        for j,(power,tint) in enumerate([(3.4,(1.1,.251,.054,1)),(69,(3.775,1.127,.191,1)),(1180,(12.21,4.314,1.077,1)),(29900,(45,24,8,1))]):
            g=N('Math',-380+228*j,-800,operation='POWER')
            add=N('MixRGB',-380+228*j,-545,blend_type='ADD')
            L(d.outputs[0],g.inputs[0]);g.inputs[1].default_value=power
            L(g.outputs[0],add.inputs[0]);L(c,add.inputs[1])
            add.inputs[2].default_value=tint
            c=add.outputs[0]
        return c
    L(sunset_sky(env.outputs[0]),mix.inputs[2])
    bg=world.node_tree.nodes['Background']
    bg.inputs[1].default_value=.59
    clip=N('VectorMath',-344,105,operation='MINIMUM')
    clip.inputs[1].default_value=(24,21,18)
    L(mix.outputs[0],clip.inputs[0]);L(clip.outputs[0],bg.inputs['Color'])
    sun=light('Sun · 09:00', (7,-5,5.4),(0,0,0),6.23,(1,.83,.62),1.27,'SUN')
    sunset=light('Sun · 17:00',(-12,-1.5,2.179),(0,0,0),3.7,(1,.54,.217),1.51,'SUN')
    for o in (sun,sunset):o.data.shadow_maximum_resolution=.0025
    # Restrict the bounced skylight to the upper coffer during the upward looking shot.
    for x in (-1.67,1.67):
        fill=light('Ceiling bounce',(x,-1.388,13.67),(0,0,17.3),156,(1,.94,.844),2.4,shadow=True)
        for frame,value in ((768,0),(769,102),(888,102),(889,0)):
            fill.data.energy=value
            fill.data.keyframe_insert('energy',frame=frame)
    light('South window',(0,-9.19,7.21),(0,4,6.17),612,(1,.811,.692),6.8)
    light('Paver bounce',(0,-2.03,4.02),(0,1,15.388),478,(1,.791,.61),8.53,shadow=False)
    for s in [-1,1]:
        light('Paper screen light',(s*13.955,.36,5.56),(0,.3,6.61),660,(.957,.88,.803),8.94)
        light('Throne side light',(s*4.33,1,7.47),(0,6,6),158,(1,.781,.54),3.8)
    light('Pond bounce',(-99,126,.27),(-99,126,6.671),1005,(1,.87,.669),19,shadow=False)
    for idx,start,end,title,a,b in sequence():
        for frame in (start,end):
            mix.inputs[0].default_value=float(idx>=8)
            mix.inputs[0].keyframe_insert('default_value',frame=frame)
            bg.inputs[1].default_value=.55 if idx<8 else .36
            bg.inputs[1].keyframe_insert('default_value',frame=frame)
            sun.data.energy=6.05 if idx<8 else 0
            sunset.data.energy=4.38 if idx>=8 else 0
            for o in [sun,sunset]:o.data.keyframe_insert('energy',frame=frame)
            sc.view_settings.exposure=[.16,.16,.16,.16,.06,.43,.14,.38,.31,.31][idx]
            sc.view_settings.keyframe_insert('exposure',frame=frame)
    sc.frame_set(1)

def setup():
    collection('09 · Cinematography')
    camera()
    lights()
    ee=sc.eevee
    ee.taa_render_samples=12
    ee.use_shadows=True
    ee.shadow_pool_size='1024'
    ee.use_raytracing=True
    ee.ray_tracing_options.resolution_scale='2'
    ee.ray_tracing_options.trace_max_roughness=.66
    ee.use_fast_gi=True
    ee.fast_gi_distance=3.4
    ee.fast_gi_ray_count=2
    ee.fast_gi_step_count=6
    ee.fast_gi_quality=.5
    sc.render.resolution_x=1920
    sc.render.resolution_y=1080
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGB'
    sc.render.film_transparent=False
    sc.render.use_persistent_data=True
    sc.render.filepath='//frames/'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.clip_end=8300
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
    sc['Attribution']='© 2026 AIB Inc. https://www.aib.vote | Three-dimensional interpretation, c. 1889. Irworobongdo (public domain), Poly Haven (CC0), reconstructed landscapes informed by 1880s photographs.'

def save(name):
    sc.frame_set(288)
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(root/name),compress=True)
    print('Saved',name,'meshes',len(bpy.data.meshes),'faces',sum(len(m.polygons) for m in bpy.data.meshes),flush=True)

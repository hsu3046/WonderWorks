"""Render a restartable section of the film as high quality intra-frames."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import bpy,sys,time
from pathlib import Path
argv=sys.argv[sys.argv.index('--')+1:]
s=bpy.context.scene
out=Path(argv[0]).resolve()
out.mkdir(exist_ok=True,parents=True)
s.render.resolution_percentage=int(argv[1])
s.eevee.taa_render_samples=int(argv[2])
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=98
s.render.image_settings.color_mode='RGB'
s.render.filepath=str(out)+'/f'
s.render.use_overwrite=False
s.render.use_placeholder=False
s.frame_start=int(argv[3])
s.frame_end=int(argv[4])
# Allow more than 2,048 shadow pages for the lights inside the throne hall.
hall = s.frame_start<=888 and s.frame_end>=601
s.eevee.shadow_pool_size='1024' if hall or s.render.resolution_percentage>=200 else '512'
if argv[5:]==['--lead']:
    # Extend the opening shot back along its entrance tangent in this render
    # process only. Frame 48 is one camera step before the first master frame.
    from mathutils import Quaternion
    cam=s.camera
    def view(frame):
        s.frame_set(frame)
        return cam.location.copy(),cam.rotation_quaternion.copy(),cam.data.lens
    p,q,lens=view(1)
    next_p,next_q,next_lens=view(2)
    next_q.make_compatible(q)
    for f in range(1,49):
        offset=f-49
        cam.location=p+(next_p-p)*offset
        cam.rotation_quaternion=Quaternion(tuple(a+(b-a)*offset for a,b in zip(q,next_q))).normalized()
        cam.data.lens=lens+(next_lens-lens)*offset
        cam.keyframe_insert('location',frame=f)
        cam.keyframe_insert('rotation_quaternion',frame=f)
        cam.data.keyframe_insert('lens',frame=f)
elif len(argv)>5 and argv[5:]!=['--60']:
    s.frame_step=int(argv[5])
    s.render.resolution_x,s.render.resolution_y=1280,720
    s.eevee.fast_gi_ray_count=1
    s.eevee.fast_gi_step_count=4
# The planar mirror only contributes in the pond sequence.
if s.frame_end <= 600:
    s.eevee.use_raytracing=False
    bpy.data.objects['Pond mirror'].hide_render=True
    bpy.data.objects['Pond ripples'].hide_render=True
if s.frame_start >= 889:
    s.eevee.fast_gi_ray_count=1
    s.eevee.fast_gi_step_count=4
    s.eevee.ray_tracing_options.trace_max_roughness=.32
if s.frame_end <= 144 or s.frame_start>=889:
    for obj in s.objects:
        if obj.type=='LIGHT' and obj.data.type=='AREA' and obj.name!='Pond bounce':
            obj.hide_render=True
# Distant rooms behind opaque walls need no shadow or reflection passes.
if s.frame_end<=144:
    hidden = ('03',)
elif 145 <= s.frame_start <= s.frame_end <= 600:
    hidden = ('10','11','12')
elif 601 <= s.frame_start <= s.frame_end <= 888:
    hidden = ('01','04','05','06','08','10','11','12')
    bpy.data.objects['Pond bounce'].hide_render=True
    s.eevee.fast_gi_ray_count=1
    s.eevee.fast_gi_step_count=5
    s.eevee.ray_tracing_options.trace_max_roughness=.36
elif 889 <= s.frame_start <= s.frame_end <= 1440:
    hidden = ('00','01','03','04')
else:
    hidden = ()
for col in bpy.data.collections:
    if col.name[:2] in hidden:
        col.hide_render=True
if argv[5:]==['--60']:
    # Sixty pictures a second, for the preview film. Blender then reads the
    # animation between the keys. Across a cut that would fly the camera from
    # one set to the next, so each shot carries on by itself until the next begins.
    cuts=[m.frame-1 for m in s.timeline_markers if m.frame>1]
    for curve in [c for action in bpy.data.actions for layer in action.layers
                  for strip in layer.strips for bag in strip.channelbags for c in bag.fcurves]:
        points=curve.keyframe_points
        keys={round(k.co.x) for k in points}
        held=[(cut+.95,curve.evaluate(cut)+.95*(curve.evaluate(cut)-curve.evaluate(cut-1)))
              for cut in cuts if {cut,cut+1}<=keys]
        for x,value in held:
            points.insert(x,value)
        # Straight lines from frame to frame. A curve would still lean towards the other set.
        for k,after in zip(points[:-1],points[1:]):
            if k.co.x%1:
                k.interpolation='CONSTANT'
            elif after.co.x-k.co.x<=1 and k.interpolation!='CONSTANT':
                k.interpolation='LINEAR'
    first,last=s.frame_start,s.frame_end
    s.render.frame_map_old,s.render.frame_map_new=24,60
    # The first picture stands 1/120 s after the first key, as 2.5 is no whole number.
    s.frame_start,s.frame_end=(first*5+1)//2,((last+1)*5-1)//2
s.frame_set(s.frame_start)
s.render.use_persistent_data=True
t=time.time()
bpy.ops.render.render(animation=True)
print('Seconds',time.time()-t,flush=True)

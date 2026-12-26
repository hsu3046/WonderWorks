# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Validate a reopened studio file and render proofs without saving scene changes."""
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
import bpy
import json
import hashlib
import numpy as np
import sys
import struct

assert bpy.app.background and bpy.data.filepath
args=sys.argv[sys.argv.index("--")+1:]
out=Path(args[0]).resolve()
out.mkdir(parents=True,exist_ok=True)
scenes=sorted(bpy.data.scenes, key=lambda s:s.name)
root=Path(bpy.data.filepath)
report={"application":bpy.app.version_string,"sha256":hashlib.sha256(root.read_bytes()).hexdigest(),"scenes":[]}
assert bpy.context.scene==scenes[2]
assert len(scenes)==4
assert len(bpy.data.libraries)==0
assert bpy.data.texts["SKYLINE - SOURCES"].as_string().startswith("# Skyline")
metadata=json.loads(bpy.data.texts["SKYLINE - MODEL DATA"].as_string())
assert len(metadata["models"])==20
spec={m["id"]:m["metresToTip"] for m in metadata["models"]}
report["packedTextures"]=len([im for im in bpy.data.images if im.packed_file])
report["openingScene"]=bpy.context.scene.name
assert report["packedTextures"]>51
sky=next(n.image for n in scenes[3].world.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
assert sky.packed_file and tuple(sky.size)==(6144,3072) and sky.is_float
assert not any(c.type=='FONT' for c in scenes[3].objects)
assert len([o for o in scenes[3].objects if o.type=='LIGHT' and o.data.type=='POINT'])==270
# The unopened night scene still has identity world matrices on file load.
scenes[3].view_layers[0].update()
projectors=[o for o in scenes[3].objects if o.type=='LIGHT' and o.data.type=='SPOT']
assert len(projectors)==254
assert all(o.data.energy>0 and o.data.use_shadow and o.matrix_world.col[2].z<0 for o in projectors)
assert all(any(n.type=='LIGHT_FALLOFF' for n in o.data.node_tree.nodes) for o in projectors)
washes=[o for o in scenes[3].objects if o.type=='LIGHT' and o.data.type=='AREA']
assert len(washes)==14 and all(o.data.use_shadow and o.data.energy>0 for o in washes)
report['spotlights']=len(projectors)
report['monumentWashes']=len(washes)
assert all(not o.data.use_shadow for o in scenes[3].objects if o.type=='LIGHT' and o.data.type=='SUN')
report['starMap']={'pixels':list(sky.size),'bytes':sky.packed_file.size,'siteLights':270}
assert "SKYLINE - DATA LICENCES" in bpy.data.texts
assert all(c.type!='FONT' for c in bpy.context.scene.objects)
assert any(c.type=='FONT' for c in scenes[1].objects)
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image:
                assert n.image.packed_file, (m.name,n.image.name)
                assert n.image.size[0]>0
# Capture metadata only after Cycles writes a complete image. The report
# ties the delivered PNG to a specific scene and camera in this exact file.
report['renders'] = {}
def render(sc, basename):
    path = out / (basename + '.png')
    sc.render.filepath = str(path)
    result = bpy.ops.render.render(write_still=True, scene=sc.name)
    assert "FINISHED" in result
    content = path.read_bytes()
    assert content.startswith(b'\x89PNG\r\n\x1a\n') and content[-8:-4] == b'IEND'
    width, height = struct.unpack('>II', content[16:24])
    scale = sc.render.resolution_percentage
    assert (width, height) == (sc.render.resolution_x*scale//100, sc.render.resolution_y*scale//100)
    key = sc.camera.name.split()[0]
    assert key not in report['renders']
    report['renders'][key] = dict(file=path.name, scene=sc.name[:2], camera=sc.camera.name,
                                 width=width, height=height, percent=scale, samples=sc.cycles.samples,
                                 engine=sc.render.engine, device=sc.cycles.device,
                                 sha256=hashlib.sha256(content).hexdigest())
    print('RENDER CHECK', key, width, height, sc.cycles.samples, flush=True)


shared={}
for sc,expected in zip(scenes,[5,2,20,20]):
    bpy.context.window.scene=sc
    bpy.context.view_layer.update()
    assert sc.unit_settings.scale_length==1 and sc.unit_settings.system=="METRIC"
    assert sc.camera and sc.camera.name in sc.objects
    objs=[o for o in sc.objects if "id" in o]
    assert len(objs)==expected
    data={"name":sc.name,"metresPerUnit":sc.unit_settings.scale_length,"models":[],"cameras":[]}
    for c in sc.objects:
        if c.type=="CAMERA":
            data["cameras"].append(c.name)
            if not c.data.clip_end>c.data.clip_start>0:raise ValueError(c.name)
    for o in objs:
        tag=o["id"]
        if tag in shared:assert o.data==shared[tag]
        shared[tag]=o.data
        corners=[o.matrix_world@Vector(p) for p in o.bound_box]
        base=min(v.z for v in corners)
        top=max(v.z for v in corners)
        assert max(abs(top-spec[tag]),abs(base))<.001
        screen=[world_to_camera_view(sc,sc.camera,v) for v in corners]
        limits=[min(v.x for v in screen),max(v.x for v in screen),min(v.y for v in screen),max(v.y for v in screen)]
        data["models"].append({"id":tag,"bounds":limits,"base":base,"tip":top})
        assert min(limits)>.013 and max(limits)<.987, (sc.name,tag,limits)
    if sc==scenes[2]:
        data["plazaViews"]={}
        # A framing test on the actual pavement vertices catches cropped steps
        # without forcing the top of the tower into the close-up.
        for initial,tag in zip("KLM",("lotte","skytree","petronas")):
            camera=next(o for o in sc.objects if o.type=="CAMERA" and o.name.startswith(initial+"   /"))
            obj=next(o for o in objs if o["id"]==tag)
            xyz=np.empty(len(obj.data.vertices)*3,dtype=np.float32)
            obj.data.vertices.foreach_get("co",xyz)
            xyz=xyz.reshape((-1,3))
            xyz=xyz[xyz[:,2]<5]
            assert len(xyz)
            transform=np.array(camera.matrix_world.inverted()@obj.matrix_world,dtype=np.float64)
            eye=xyz@transform[:3,:3].T+transform[:3,3]
            assert np.all(eye[:,2]<0.)
            xy=eye[:,:2]/-eye[:,2:3]*(camera.data.lens/camera.data.sensor_width)
            xy[:,1]*=sc.render.resolution_x/sc.render.resolution_y
            xy+=.5
            limits=[float(xy[:,0].min()),float(xy[:,0].max()),float(xy[:,1].min()),float(xy[:,1].max())]
            print("GROUND COVERAGE",tag,limits,flush=True)
            data["plazaViews"][tag]=limits
            assert min(limits)>.025 and max(limits)<.975,tag
    report["scenes"].append(data)
    print("STUDIO VERIFICATION",sc.name,len(objs),sc.camera.name,sc.camera.data.type,flush=True)
    if "skip" in args or ("night" in args and sc!=scenes[3]):continue
    sc.render.threads_mode='FIXED'
    sc.render.threads=4
    if "full" not in args:
        sc.render.resolution_percentage=50
        sc.cycles.samples=5
        sc.cycles.max_bounces=2
    render(sc, sc.name[:2])
if "skip" not in args and ("extras" in args or "near" in args or "night" in args):
    for sc in scenes:
        bpy.context.window.scene=sc
        for camera in sorted([o for o in sc.objects if o.type=="CAMERA" and o!=sc.camera],key=lambda o:o.name):
            if "night" in args and camera.name[0] not in "NPQR":continue
            if "extras" not in args and camera.name[0] not in "JKLMNPQR":continue
            sc.camera=camera
            if "full" not in args:
                sc.render.resolution_percentage=36
                sc.cycles.samples=3
            render(sc, camera.name[:1])
assert len(shared)==20
assert sorted(name.split()[0] for view in report['scenes'] for name in view['cameras'])==list('ABCDEFGHIJKLMNOPQR')
if 'extras' in args and 'skip' not in args and 'night' not in args:
    assert sorted(report['renders'])==list('ABCDEFGHIJKLMNOPQR')
report["uniqueModels"]=len(shared)
(out/"studio-check.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
print('CHECK PASS',report['uniqueModels'],'models',report["packedTextures"],'images')


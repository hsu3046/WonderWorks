"""Check that the Blender project travels independently of its build inputs."""
# SPDX-License-Identifier: GPL-3.0-only
import bpy
import math
import re
s = bpy.context.scene
assert (s.frame_start, s.frame_end, s.render.fps, s.render.fps_base) == (1,1440,24,1)
assert (s.render.resolution_x, s.render.resolution_y) == (1920,1080)
assert s.camera and s.camera.animation_data and s.camera.data.animation_data
assert sorted(m.frame for m in s.timeline_markers) == [1,145,313,457,601,769,889,1033,1177,1321]
images = [i for i in bpy.data.images if i.source in ('FILE','GENERATED') and i.name not in ('Render Result','Viewer Node')]
print('Packed files', [(i.name, bool(i.packed_file)) for i in images])
assert len(images) == 18 and all(i.packed_file for i in images)
assert not bpy.data.libraries
officers = [o for o in s.objects if re.fullmatch('Official [0-9]+',o.name)]
assert len(officers)==56 and all(len(o.children)==4 for o in officers)
walkers=[o for o in officers if 'Stride frames' in o]
assert len(walkers)==4
for ob in officers:
    assert len([c for c in ob.children if c.name.startswith('Boot ')])==2
    assert any(child.name.startswith('Head and samo') for child in ob.children_recursive)
# Each shoe should remain on the same slab during its support phase.
previous={}
lift={shoe.name:0 for ob in walkers for shoe in ob.children if shoe.name.startswith('Boot ')}
contacts=0
for f in range(889,1033):
    s.frame_set(f)
    for ob in walkers:
        t=(f-889)/ob['Stride frames']+ob['Phase']
        for shoe in ob.children:
            if not shoe.name.startswith('Boot '):continue
            phase=(t+.5*shoe.name.endswith(' -1'))%1
            foot=shoe.matrix_world.translation.copy()
            assert -77.95<foot.x<-64.6 and 103.8<foot.y<106.2
            lift[shoe.name]=max(lift[shoe.name],foot.z-1.267)
            if phase<=.59:
                assert abs(foot.z-1.267)<.0001
                if shoe.name in previous:
                    assert (foot-previous[shoe.name]).length<.0001
                    contacts+=1
                previous[shoe.name]=foot
            else:
                previous.pop(shoe.name,None)
assert contacts>550 and min(lift.values())>.07
print('Planted shoe intervals',contacts,'peak lift',min(lift.values()),max(lift.values()))
# Check distinct carved meshes and continuous vertical projection below the horizon.
coffer=s.objects['Seven-clawed dragons (칠조룡)']
canopy=s.objects['Canopy dragons (당가) · B004613']
assert canopy.data!=coffer.data and len(canopy.data.polygons)>1000
views=[o for o in s.objects if 'Coverage (degrees)' in o]
assert len(views)==8
for obj in views:
    me=obj.data
    assert not obj.visible_shadow
    assert len(me.polygons)==(144*23 if obj['Layer']=='Ridge' else 96*8)
    # Test the elevation angle rather than height, since radius now varies.
    uv=me.uv_layers.active.data
    def elevation(loop):
        x,y,z=me.vertices[me.loops[loop].vertex_index].co
        return z/math.hypot(x+54,y-40)
    def slope(poly):
        a,b=poly.loop_indices[0],poly.loop_indices[3]
        return (uv[b].uv.y-uv[a].uv.y)/(elevation(b)-elevation(a))
    assert math.isclose(slope(me.polygons[0]),slope(me.polygons[1]),rel_tol=.00002)
for f in (1,144,145,600,601,888,889,1032,1033,1176,1177,1320,1321,1440):
    s.frame_set(f)
    assert sorted(obj['Layer'] for obj in views if not obj.hide_render)==['Foothill','Ridge']
cloth=[m for m in bpy.data.materials if 'Textile repeat (m)' in m]
assert len(cloth)==4
for mat in cloth:
    bs=mat.node_tree.nodes.get('Principled BSDF')
    assert bs.inputs['Roughness'].default_value>.98
    assert bs.inputs['Specular IOR Level'].default_value==0
    assert any(n.type=='TEX_IMAGE' and n.image.name=='Woven yarns' for n in mat.node_tree.nodes)
water=s.objects['Pond ripples']
assert all(abs(i-j)<.001 for i,j in zip(water.dimensions,(128,113,0)))
assert water.data.polygons[0].normal.z > .99 and water.hide_probe_plane
assert water.data.materials[0].use_backface_culling
assert s.objects['Pond mirror'].data.type=='PLANE'
assert s.objects.get('Three east bridges') and s.objects.get('24 square and 24 round piers')
for start in sorted(m.frame for m in s.timeline_markers):
    s.frame_set(start)
    pos = s.camera.location.copy()
    s.frame_set(start+48)
    assert (pos - s.camera.location).length > 0.1
    assert all(math.isfinite(n) for n in s.camera.rotation_quaternion)
print("VERIFIED",len(officers),"officials",len(bpy.data.meshes),"meshes",
      sum(len(m.polygons) for m in bpy.data.meshes),"unique faces",len(s.objects),"objects")

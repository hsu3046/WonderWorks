"""World-fixed mountain relief and nearer, independently projected foothills."""
# SPDX-License-Identifier: GPL-3.0-only
from studio import *

# Base panorama, heading, field of view, horizon line, exposure and shot range.
VIEWS = [
    ('Bugaksan (북악산) · morning','north',8,136,.235,1.13,1,1032),
    ('Inwangsan (인왕산) · morning','ridge',-87,113,.184,1.16,1033,1176),
    ('Hanyang (한양) · east','east',31,112,.262,1.17,1177,1320),
    ('Inwangsan (인왕산) · evening','west',-55,110,.252,1.24,1321,1440),
]

def register(name,span,start,end,layer):
    ob=flush(name)
    ob.visible_shadow=False
    ob['Coverage (degrees)']=span
    ob['Layer']=layer
    ob['Use']='Artistic reconstruction of the late Joseon (조선) landscape.'
    for f in sorted({1,1440,start,end,max(1,start-1),min(1440,end+1)}):
        ob.hide_render=ob.hide_viewport=not start<=f<=end
        ob.keyframe_insert('hide_render',frame=f)
        ob.keyframe_insert('hide_viewport',frame=f)

def terrain(key,bearing,span,rows,segments):
    # Radius changes down the slope. Azimuth and elevation stay continuous
    # across every triangle. All movement comes from the animated camera.
    def at(u,h,depth):
        a=radians(bearing+span*(u-.5))
        r=depth*(1+.064*sin(8*a+1.9*h)+.027*sin(23*a-3*h)+.009*sin(57*a))
        if key.startswith('hill_'):
            # Vary height independently on either side of a texture join.
            h+=.009*sin(11*a)+.005*cos(18*a)+.002*sin(43*a)
            if key=='hill_west':
                h-=.022+.009*cos(8*a)
        return (-54+r*sin(a),40+r*cos(a),r*h)
    def project(t):
        if not key.startswith('hill_'):
            return t
        # Keep the trees at their native aspect. Crop the backlit edge.
        cycles=3 if key=='hill_north' else 2
        phase=.69 if key=='hill_west' else 0
        u=1-abs((cycles*t+phase)%2-1)
        return .101+.883*u
    for i in range(segments):
        u,v=i/segments,(i+1)/segments
        for (z,lo,r),(h,hi,s) in zip(rows,rows[1:]):
            face([at(u,z,r),at(v,z,r),at(v,h,s),at(u,h,s)],'ffffff',key,(project(u),lo,project(v),hi))

def material(key,name):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    materials[key]=mat
    tree=mat.node_tree
    tree.nodes.clear()
    return graph(tree)

def remap(N,L,src,a,b,c,d,x,y):
    node=N('MapRange',x,y,interpolation_type='SMOOTHERSTEP')
    for i,k in enumerate((a,b,c,d),1):node.inputs[i].default_value=k
    L(src,node.inputs[0])
    return node.outputs[0]

def mountain(name,key,bearing,span,horizon,gain,start,end):
    N,L=material(key,name)
    uv=N('TexCoord',-1770,200).outputs['UV']
    axis=N('SeparateXYZ',-1530,-300)
    L(uv,axis.inputs[0])
    base=N('TexImage',-1100,20,image=img(key+'.jpg'),extension='EXTEND')
    L(uv,base.inputs[0])
    color=base.outputs[0]
    emit=N('Emission',530,15)
    emit.inputs[1].default_value=gain
    if key in ('north','west'):
        # Give the principal ridge its own image. Fade into the wide plate
        # at the edges, away from the opening and closing camera axes.
        file,left,width,low,height=(
            ('summit',.076,.634,.092,.773) if key=='north'
            else ('granite',.033,.936,.024,.899))
        center=N('VectorMath',-1520,440,operation='SUBTRACT')
        center.inputs[1].default_value=(left,low,0)
        L(uv,center.inputs[0])
        scale=N('VectorMath',-1280,480,operation='MULTIPLY')
        scale.inputs[1].default_value=(1/width,1/height,1)
        L(center.outputs[0],scale.inputs[0])
        detail=N('TexImage',-940,625,image=img(file+'.jpg'),extension='EXTEND')
        L(scale.outputs[0],detail.inputs[0])
        dist=N('VectorMath',-980,330,operation='SUBTRACT')
        L(scale.outputs[0],dist.inputs[0])
        dist.inputs[1].default_value=(.5,.5,0)
        edge=N('VectorMath',-740,235,operation='ABSOLUTE')
        L(dist.outputs[0],edge.inputs[0])
        split=N('SeparateXYZ',-529,320)
        L(edge.outputs[0],split.inputs[0])
        horizontal=remap(N,L,split.outputs[0],.459,.499,1,0,-335,501)
        vertical=remap(N,L,split.outputs[1],.387,.499,1,0,-332,241)
        weight=N('Math',-115,444,operation='MULTIPLY')
        L(horizontal,weight.inputs[0])
        L(vertical,weight.inputs[1])
        overlay=N('MixRGB',85,392)
        L(weight.outputs[0],overlay.inputs[0])
        L(color,overlay.inputs[1])
        L(detail.outputs[0],overlay.inputs[2])
        color=overlay.outputs[0]
        if key=='west':
            # The solar disc is only 15 pixels wide in the western exposure.
            aspect=N('VectorMath',-931,961,operation='MULTIPLY')
            aspect.inputs[1].default_value=(5.1,1,1)
            L(scale.outputs[0],aspect.inputs[0])
            spot=N('VectorMath',-674,907,operation='DISTANCE')
            L(aspect.outputs[0],spot.inputs[0])
            spot.inputs[1].default_value=(.1184*5.1,.5765,0)
            hot=remap(N,L,spot.outputs[1],.008,.014,12,gain,-458,856)
            L(hot,emit.inputs[1])
    veil=remap(N,L,axis.outputs[1],.079,.694,.319,.06,-813,-350)
    air=N('MixRGB',96,103)
    air.inputs[2].default_value=(.178,.217,.263,1) if start<1177 else (.242,.169,.135,1)
    L(veil,air.inputs[0])
    L(color,air.inputs[1])
    fade=remap(N,L,axis.outputs[1],.865,.998,0,1,-524,-320)
    sky=N('MixRGB',327,53)
    sky.inputs[2].default_value=(.079,.212,.461,1) if start<1177 else (.18,.221,.341,1)
    L(fade,sky.inputs[0])
    L(air.outputs[0],sky.inputs[1])
    L(sky.outputs[0],emit.inputs[0])
    L(emit.outputs[0],N('OutputMaterial',764,0).inputs[0])
    slope=(.8-horizon)/(.22 if key=='north' else .247)
    rows=[((v-horizon)/slope,v,894+625*v+85*v*v) for v in grid(0,.8,20)]
    rows.extend([(.29,.895,1570),(.384,.998,1620),(1.63,.999,1670)])
    terrain(key,bearing,span,rows,144)
    register(name,span,start,end,'Ridge')

def foothills(name,key,bearing,span,horizon,gain,start,end):
    label=name+' · wooded slopes'
    mat='hill_'+key
    N,L=material(mat,label)
    evening=start>=1177
    tex=N('TexImage',-900,270,image=img('village.png' if evening else 'grove.png'),extension='EXTEND')
    air=N('MixRGB',-522,228)
    air.inputs[0].default_value=.149 if evening else .112
    air.inputs[2].default_value=(.235,.142,.112,1) if evening else (.138,.163,.183,1)
    L(tex.outputs[0],air.inputs[1])
    emit=N('Emission',-261,191)
    emit.inputs[1].default_value=.87 if evening else .99
    L(air.outputs[0],emit.inputs[0])
    mix=N('MixShader',-17,20)
    L(tex.outputs[1],mix.inputs[0])
    L(N('BsdfTransparent',-253,-94).outputs[0],mix.inputs[1])
    L(emit.outputs[0],mix.inputs[2])
    L(mix.outputs[0],N('OutputMaterial',200,0).inputs[0])
    # A separate mesh for occlusion and parallax. No camera-facing constraints.
    rows=[(-.099+(.273 if key=='north' else .262)*v,v,388+178*v) for v in grid(0,1,8)]
    terrain(mat,bearing,span,rows,96)
    register(label,span,start,end,'Foothill')

def horizons():
    collection('07 · Panoramas of Hanyang (한양)')
    for view in VIEWS:
        mountain(*view)
        foothills(*view)

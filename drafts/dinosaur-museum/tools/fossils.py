"""Generate articulated museum reconstructions. Coordinates in metres, Y up, +Z rostral.
Run with the path to a local cache of the CC0 GLBs listed in SOURCE_NOTICE.md.
Requires numpy, scipy, Pillow, trimesh, manifold3d and gltf-transform on PATH.
"""
from pathlib import Path
import json, struct, sys, subprocess
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.interpolate import CubicSpline
from PIL import Image, ImageDraw

cache = Path(sys.argv[1])
public = Path(__file__).resolve().parents[1] / 'public' / 'models'
public.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(897)
vec = lambda *p: np.array(p, dtype=float)
def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v,axis=-1,keepdims=True))

class Mount:
    def __init__(self):
        self.parts = {}
        self.legs = {}
        self.caudals = []
        self.chunk_joints = []
        self.pivot('body', [0,0,0], None)

    def pivot(self, name, at, parent='body'):
        self.parts[name] = (np.array(at), parent, [])
        return name

    def add(self, name, xyz, faces, tone=1.):
        if name == 'tail':
            self.chunk_joints.append(self.caudal)
        self.parts[name][2].append((xyz, faces, np.broadcast_to(tone, len(xyz))))

    def bone(self, name, a, b, r, *, bend=(0,0,0), style='long', sides=8, flat=1., tone=1.):
        # Profiles along a quadratic centreline. Narrow the shaft between the articular ends.
        profiles = {
            'long': ([0,.035,.12,.27,.51,.78,.91,.975,1],[.55,1.32,1.13,.83,.73,.91,1.25,1.35,.68]),
            'thin': ([0,.08,.47,.92,1],[.68,1.07,.64,1.04,.59]),
            'plate': ([0,.23,.55,.8,1],[.36,.79,1,.52,.018]),
            'knob': ([0,.11,.32,.58,.8,1],[.26,.66,.98,1,.84,.23]),
            'spike': ([0,.1,.37,.7,1],[.9,1,.68,.36,.015]),
            'rib': ([0,.07,.2,.35,.55,.74,.86,.98,1],[1.25,1.03,.94,.87,.84,.73,.63,.38,.16]),
        }
        t,rad=profiles[style]
        t=np.array(t)[:,None]
        a,b,k=map(np.asarray,(a,b,bend))
        centers=a+(b-a)*t+4*t*(1-t)*k
        tangent=unit(b-a+4*(1-2*t)*k)
        ref=[1,0,0] if abs(unit(b-a)[0])<.85 else [0,1,0]
        v=unit(np.cross(tangent,ref))
        u=np.cross(v,tangent)
        theta=np.arange(sides)*2*np.pi/sides
        dirs=u[:,None,:]*np.cos(theta)[:,None]*flat+v[:,None,:]*np.sin(theta)[:,None]
        xyz=centers[:,None,:]+dirs*(r*np.array(rad)[:,None,None]*rng.uniform(.90,1.1,(len(t),sides,1)))
        rings=len(t)
        i=np.arange((rings-1)*sides)
        j=i+1-(i%sides==sides-1)*sides
        cap=np.arange(1,sides-1)
        f=np.concatenate((np.stack([i,j,i+sides],1),np.stack([j,j+sides,i+sides],1),
                          np.stack([0*cap,cap+1,cap],1),(rings-1)*sides+np.stack([0*cap,cap,cap+1],1)))
        self.add(name,xyz.reshape(-1,3),f,tone*rng.uniform(.79,1.)*rng.uniform(.90,1.08,rings*sides))

    def export(self, name):
        # Low-frequency occlusion from two radii around the rest pose, independent of the lighting.
        points=np.concatenate([p for _,_,chunks in self.parts.values() for p,_,_ in chunks])
        low,high=points.min(0),points.max(0)
        delta=max(high-low)/290
        vox=(points-low)/delta+10
        grid=np.zeros(np.ceil(vox.max(0)).astype(int)+11,dtype='f')
        grid[tuple(vox.round().astype(int).T)]=1
        ao=np.zeros(len(points))
        for size,w in [(2,4),(6,7)]:
            ao+=w*map_coordinates(gaussian_filter(grid,size),vox.T,order=1)
        ao=.24+.76*np.exp(-ao)
        art=Image.new('L',(1200,840))
        draw=ImageDraw.Draw(art)
        proj=(points[:,[2,1]]-(low+high)[[2,1]]/2)*min(1170/(high-low)[2],820/(high-low)[1])*[1,-1]+[600,420]
        if name=='pteranodon':
            proj=points[:,[0,2]]*[178,-178]+[600,530]
        blob=bytearray()
        g=dict(asset=dict(version='2.0'),buffers=[],bufferViews=[],accessors=[],scenes=[dict(nodes=[0])],scene=0,nodes=[],meshes=[])
        def acc(data,dim,typ,**extra):
            idx=len(g['accessors'])
            g['bufferViews'].append(dict(buffer=0,byteLength=data.nbytes,byteOffset=len(blob)))
            blob.extend(data.tobytes())
            blob.extend(bytes(-len(blob)%4))
            g['accessors'].append(dict(bufferView=idx,componentType=typ,count=len(data),type=dim,**extra))
            return idx
        names=list(self.parts)
        offset=0
        for part,(origin,parent,chunks) in self.parts.items():
            p=np.concatenate([v for v,_,_ in chunks])
            offsets=np.cumsum([0]+[len(v) for v,_,_ in chunks])
            f=np.concatenate([c[1]+i for i,c in zip(offsets,chunks)])
            for triangle in proj[offset:][f]:
                draw.polygon(triangle.flatten().tolist(),fill=255)
            weight=np.concatenate([c[2] for c in chunks])*ao[offset:offset+len(p)]
            offset+=len(p)
            # Weld UV seam duplicates before computing smooth normals.
            p,idx,remap=np.unique(p.round(5),axis=0,return_index=True,return_inverse=True)
            f=remap.ravel()[f]
            v=p[f]
            fn=unit(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]))
            n=np.zeros_like(p)
            for i in range(3):
                np.add.at(n,f[:,i],fn)
            n=unit(n)
            rgb=np.clip(weight[idx,None]*[255,246,222],1,255).astype('u1')
            p=(p-origin).astype('<f')
            attrs=dict(POSITION=acc(p,'VEC3',5126,min=p.min(0).tolist(),max=p.max(0).tolist()),
                       NORMAL=acc(n.astype('<f'),'VEC3',5126),
                       COLOR_0=acc(np.column_stack((rgb,np.full(len(p),255,'u1'))),'VEC4',5121,normalized=True))
            # One draw call for the entire tail. Each vertebra, its spines,
            # chevron and any armour share a single rigid transform.
            if part=='tail':
                joints=np.zeros((len(p),4),dtype='u1')
                joints[:,0]=np.repeat(self.chunk_joints,np.diff(offsets))[idx]
                weights=np.zeros_like(joints)
                weights[:,0]=255
                attrs.update(JOINTS_0=acc(joints,'VEC4',5121),
                             WEIGHTS_0=acc(weights,'VEC4',5121,normalized=True))
            prim=dict(attributes=attrs,indices=acc(f.astype('<I').ravel(),'SCALAR',5125))
            node=dict(name=part,translation=(origin-(self.parts[parent][0] if parent else 0)).tolist(),mesh=len(g['meshes']))
            if part=='tail':
                node['skin']=0
                g['scenes'][0]['nodes'].append(len(g['nodes']))
            if part=='body' and self.legs:
                node['extras']={'legs':self.legs}
            children=[i for i,k in enumerate(names) if self.parts[k][1]==part]
            if children: node['children']=children
            g['nodes'].append(node)
            g['meshes'].append(dict(primitives=[prim]))
        if self.caudals:
            joints=list(range(len(g['nodes']),len(g['nodes'])+len(self.caudals)-1))
            inv=np.tile(np.eye(4,dtype='<f'),(len(joints),1,1))
            g['nodes'][0]['children'].append(joints[0])
            for i,pt in enumerate(self.caudals[:-1]):
                at=pt-self.caudals[i-1] if i else pt
                link=dict(name='caudal'+str(i),translation=at.tolist())
                if i+1<len(joints): link['children']=[joints[i+1]]
                g['nodes'].append(link)
                inv[i,3,:3]=-pt # glTF stores matrices column-major
            g['skins']=[dict(joints=joints,skeleton=joints[0],inverseBindMatrices=acc(inv,'MAT4',5126))]
            g['nodes'][0]['extras']['tailEnd']=(self.caudals[-1]-self.caudals[-2]).tolist()
        g['buffers'].append(dict(byteLength=len(blob)))
        meta=json.dumps(g).encode()
        meta+=b' '*(-len(meta)%4)
        source=cache/(name+'-mount.glb')
        source.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(blob),len(meta),b'JSON')+meta+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
        subprocess.run(['gltf-transform','meshopt',str(source),str(public/(name+'.glb'))],check=True)
        print(name,(high-low).round(2), low.round(2),high.round(2),flush=True)
        ink=art.crop(art.getbbox())
        ink.thumbnail((820,480),Image.Resampling.LANCZOS)
        diagram=Image.new('RGBA',ink.size,(255,255,255))
        diagram.putalpha(ink)
        diagram.save(public/(name+'.png'),optimize=True)

def beak_skull(m,spec,at,L):
    # Frame the orbits and temporal openings with paired arches. All
    # coordinates below are expressed relative to the skull length.
    head=m.pivot('head',at,'neck3')
    jaw=m.pivot('jaw',at+vec(0,-.12,.07)*L,head)
    wide={'pachy':.34,'para':.20,'galli':.21,'styra':.32}[spec]
    def bone(part,a,c,r,**opts):
        m.bone(part,at+np.array(a)*L,at+np.array(c)*L,r*L,sides=12,**opts)
    def blob(center,radii):
        # A closed, slightly irregular bone plate.
        h=np.linspace(.001,np.pi-.001,18)
        t=np.arange(32)*np.pi/16
        p=np.stack([np.outer(np.sin(h),np.cos(t)),np.outer(np.cos(h),np.ones(32)),
                    np.outer(np.sin(h),np.sin(t))],axis=-1)
        p=p.reshape(-1,3)*rng.uniform(.984,1.016,(p.size//3,1))*radii
        i=np.arange(17*32)
        j=i+1-(i%32==31)*32
        f=np.concatenate((np.stack([i,j,i+32],1),np.stack([j,j+32,i+32],1),
                          np.stack([np.zeros(30,dtype=int),np.arange(2,32),np.arange(1,31)],1),
                          544+np.stack([np.zeros(30,dtype=int),np.arange(1,31),np.arange(2,32)],1)))
        m.add(head,at+(np.array(center)+p)*L,f)
    duck=spec in ('para','galli')
    tip=.21 if duck else .074
    blob((0,.058,.09),(wide*.87,.18,.18))
    for s in (-1,1):
        x=wide*s
        # Cheek, orbital rim, maxilla, nasal bridge and the paired lower jaws.
        cheek=(x,-.086,.21)
        brow=(x*.81,.17,.28)
        nose=(x*.58,.07,.55)
        for a,c,r in [((x*.73,-.11,0),cheek,.068),(cheek,(x*.88,-.06,.48),.052),
                    ((x*.8,.12,.07),cheek,.05),((x*.74,.1,.07),brow,.076),
                    (brow,nose,.062),((x*.88,-.06,.48),nose,.046),
                    ((x*.91,-.06,.46),(tip*s,-.12,.95),.055),
                    (nose,(s*tip*.8,-.04,.89),.038),((x*.6,.05,.55),(x*.69,-.108,.6),.045)]:
            bone(head,a,c,r,style='thin')
        bone(head,(x*.66,.1,.17),(x*.41,.14,.46),.074)
        bone(head,(0,.08,.18),brow,.088)
        bone(head,(x*.9,-.12,.04),(x*.75,.081,.032),.051)
        bone(jaw,(x*.8,-.13,.05),(x*.75,-.23,.44),.068)
        bone(jaw,(x*.75,-.23,.44),(tip*s,-.23,.9),.049,style='thin')
        if spec!='galli':
            for k in range(10):
                z=.405+.029*k
                bone(head,(x*(1.11-.73*z),-.106,z),(x*(1.11-.73*z),-.179,z+.008),.017,style='spike')
    bone(head,(-tip,-.119,.91),(tip,-.119,.91),.068,style='knob',bend=vec(0,-.023,.069)*L)
    bone(jaw,(-tip,-.23,.9),(tip,-.23,.9),.042,style='thin',bend=vec(0,0,.066)*L)
    if spec=='pachy':
        blob((0,.206,.185),(.41,.38,.432))
        for a in np.linspace(-1.72,1.72,15):
            p=vec(.348*np.sin(a),.19,.16-.38*np.cos(a))
            bone(head,p,p+vec(.145*np.sin(a),.083,-.19*np.cos(a)),.08,style='spike')
            blob(p,(.09,.093,.08))
        for s in [-1,1]:
            for z in np.linspace(.56,.79,4):
                blob((s*.142,.114-(z-.56)*.41,z),(.043,.058,.06))
    elif spec=='para':
        # Backward pointing hollow nasal crest with a rounded return.
        bone(head,(0,.135,.46),(0,.938,-1.14),.136,style='thin',bend=vec(0,.085,0)*L,flat=.78)
        bone(head,(0,.074,.02),(0,.823,-1.17),.082,style='thin',flat=.83)
        blob((0,.88,-1.146),(.099,.129,.123))
    elif spec=='styra':
        bone(head,(0,.055,.76),(0,.795,.84),.139,style='spike',bend=vec(0,0,-.034)*L)
        bone(head,(0,.064,.3),(0,.823,-.49),.084)
        for s in [-1,1]:
            last=vec(0,.815,-.469)
            for k,a in enumerate(np.linspace(.18,1.62,10)):
                p=vec(s*.73*np.sin(a),.785*np.cos(a)+.035,-.435*np.cos(a)-.066)
                bone(head,last,p,.088,style='thin')
                if k in (0,3,6,8):
                    reach=.66 if k<5 else .44
                    bone(head,p,p+vec(s*.66*np.sin(a),.6*np.cos(a),-.59)*reach,.092,style='spike')
                if k==6: bone(head,(s*.245,.08,.12),p,.086)
                last=p
            bone(head,last,(s*.23,-.09,.17),.105)


def skull(m, species, at, length):
    if species in ('pachy','para','galli','styra'):
        return beak_skull(m,species,at,length)
    original=species
    species={'carno':'allo','dilo':'allo','compy':'raptor'}.get(species,species)
    # Trim the mounts on two source skulls and isolate the mandibles at the hinge.
    file,back,y,scale={
        'rex':('tyrannosaurus-rex-skull',-.80,.50,1),
        'trike':('triceratops-skull-fossil',-.31,-.08,.90),
        'allo':('allosaurus-skull',-.80,.46,.90),
        'spino':('spinosaurus-skull',-.80,.44,1),
        'anky':('ankylosaurus-skull',-.56,.08,.75),
        'stego':('stegosaurus-skull',-.82,.09,1),
        'raptor':('dinosaur-skull',-.82,.21,.83),
        'brachio':('brachiosaurus-skeleton',.80,.86,1),
        'diplo':('diplodocus-skeleton',.81,.645,1)
    }[species]
    raw=(cache/(file+'.glb')).read_bytes()
    size=int.from_bytes(raw[12:16],'little')
    g=json.loads(raw[20:20+size])
    def read(k):
        a=g['accessors'][k]
        view=g['bufferViews'][a['bufferView']]
        width=3 if a['type']=='VEC3' else 1
        return np.frombuffer(raw,offset=28+size+view.get('byteOffset',0)+a.get('byteOffset',0),
            dtype={5126:'f',5125:'I',5123:'H'}[a['componentType']],count=a['count']*width).reshape(-1,3)
    prim=g['meshes'][0]['primitives'][0]
    xyz=read(prim['attributes']['POSITION']).astype(float)
    faces=read(prim['indices']).astype(int)
    cavities=[]
    if species=='trike':
        import trimesh
        base=trimesh.Trimesh(xyz,faces)
        punches=[]
        for cy,cz,ry,rz in [(-.202,.045,.108,.091),(-.32,-.157,.092,.064),
                            (-.534,.463,.135,.105),(-.59,.25,.082,.048)]:
            # The source has shallow impressions. Open the orbit, temporal and nasal fenestrae.
            cut=trimesh.creation.icosphere(subdivisions=3)
            cut.apply_scale([.92,ry,rz])
            cut.apply_translation([0,cy,cz])
            punches.append(cut)
            cavities.append((cy,cz,ry,rz))
        base=trimesh.boolean.difference([base]+punches,engine='manifold')
        xyz,faces=np.asarray(base.vertices),np.asarray(base.faces)
    x,h,z=xyz.T
    if species=='rex':
        # The steel pin passes through the open mouth as well as the lower jaw.
        mx,my,mz=xyz[faces].mean(1).T
        pin=(np.abs(mx)<.078)&(np.abs(mz+.382)<.09)&(my<.124)
        faces=faces[(my>-.7)&~pin&((my>-.43)|(mz>-.25))]
    if species=='spino':
        mx,my,mz=xyz[faces].mean(1).T
        pin=(np.abs(mx)<.09)&(np.abs(mz+.436)<.108)&(my<.22)
        faces=faces[(my>-.48)&~pin&((my>-.215)|(mz>-.23))]
    if species in ['brachio','diplo']:
        faces=faces[(z[faces].mean(1)>back-.017)&(h[faces].mean(1)>y-.075)]
    s=length/(z.max()-back)
    if original=='carno': scale*=1.39
    p=(xyz-[0,y,back])*s*[.78 if original=='carno' else 1,scale,1]+at
    def put(part,triangles):
        ids,f=np.unique(triangles,return_inverse=True)
        shade=np.ones(len(ids))*.94
        for cy,cz,ry,rz in cavities:
            rho=((h[ids]-cy)/ry)**2+((z[ids]-cz)/rz)**2
            shade*=.16+.84*np.clip((rho-.84)*1.93,0,1)
        m.add(part,p[ids],f.reshape(-1,3),shade)
    head=m.pivot('head',at,'neck3')
    if species in ('rex','allo','spino','raptor'):
        hinge,hy,slope={'rex':(-.73,.22,.37),'allo':(-.76,.06,.41),
            'spino':(-.72,.28,.19),'raptor':(-.74,-.03,.34)}[species]
        bottom=(h[faces].mean(1)<hy-(z[faces].mean(1)-hinge)*slope)
        jaw=m.pivot('jaw',at+vec(0,(hy-y)*scale,hinge-back)*s,head)
        put(jaw,faces[bottom])
        faces=faces[~bottom]
    put(head,faces)
    if original in ('carno','dilo'):
        for side in [-1,1]:
            if original=='carno':
                base=at+vec(side*.13,.101,.28)
                m.bone(head,base,base+vec(side*.304,.307,-.079),.117,
                       bend=(side*.04,.02,0),style='spike',sides=13)
            else:
                for j in range(12):
                    u=j/11
                    base=at+vec(.094*side,.087-.093*u,.119+.43*u)
                    m.bone(head,base-vec(0,.062,0),base+vec(.037*side,.25*(1-u)**.6+.028,-.051),
                           .044,style='plate',flat=.44,sides=10)
    if species=='trike':
        # Accentuate the nasal horn and add the missing lower jaw behind the beak.
        m.bone(head,at+vec(0,-.39,1.34),at+vec(0,.31,1.52),.171,
               bend=(0,0,-.03),style='spike',sides=13)
        for side in [-1,1]:
            m.bone(head,at+vec(.41*side,-.6,.32),at+vec(.06*side,-1.31,1.44),.174,
                   bend=(.046*side,-.19,.015),style='knob',sides=12,flat=.62)


def limb(m,top,knee,ankle,foot,r,theropod=False,claw=False,front=False):
    b=m.bone
    s=np.sign(top[0])
    # Independent rigid pieces. Keep the true joint centres in metres, since
    # mesh compression recentres each mesh at its own bounding box centre.
    name=('front' if front else 'back')+('L' if s<0 else 'R')
    m.legs[name]=[v.tolist() for v in (top,knee,ankle,foot)]
    upper=m.pivot(name+'Upper',top)
    shin=m.pivot(name+'Shin',knee)
    paw=m.pivot(name+'Foot',ankle)
    b(upper,top,knee,r,bend=(s*.35*r,min(.04,r*.75),r*.8),sides=11)
    b(shin,knee,ankle,r*.79,bend=(-s*r*.25,0,.25*r),sides=10)
    b(shin,knee+vec(s*r*.83,-r*.3,-r*.3),ankle+vec(s*r*.72,0,0),r*.33,bend=(s*r*.55,0,-r*.44))
    for j in range(-1,2):
        tip=foot+vec(j*r*.68,0,0)
        b(paw,ankle+vec(j*r*.44,0,0),tip,.44*r,bend=(j*r*.14,0,0))
        if claw and j*s<0:
            tip=tip+vec(0,r*1.4,0)
            b(paw,foot+vec(j*r*.68,0,0),tip,.40*r)
        end=tip+vec(j*r*1.06,0,r*(3.3-abs(j)*.8 if theropod else 1.3))
        for step in range(3):
            b(paw,tip+(end-tip)*step/3,end-(end-tip)*(2-step)/3,r*(.45-step*.05),style='thin')
        b(paw,end,end+vec(.21*j*r,-.40*r,r*(1.9 if claw and j*s<0 else 1)),.38*r,style='spike',bend=(0,r*(.92 if claw and j*s<0 else .13),0))

# Hip height, shoulder height, trunk, tail, neck (y,z pairs), skull, chest radius, chest depth.
designs={
    'rex': (3.68,3.86,2.50,6.45,[(4.02,2.86),(4.79,3.35),(4.89,3.96)],1.65,.90,1.53),
    'trike':(2.37,2.22,2.66,3.55,[(2.06,3.08),(1.98,3.45),(1.91,3.70)],1.63,.98,1.69),
    'brachio':(4.47,5.59,4.27,8.35,[(6.5,5.36),(9.84,6.87),(11.55,8.3),(11.72,8.93)],.86,1.28,2.52),
    'stego':(2.62,1.91,2.24,4.35,[(1.64,2.64),(1.33,3.07),(1.24,3.61)],.52,.83,1.48),
    'spino':(2.42,2.64,3.1,6.82,[(2.74,3.68),(3.07,4.34),(3.02,4.95)],1.65,.78,1.33),
    'anky':(1.58,1.49,2.40,3.36,[(1.35,2.71),(1.2,2.96),(1.15,3.23)],.69,1.04,1.04),
    'allo':(2.67,2.91,1.97,4.99,[(3.09,2.37),(3.58,2.85),(3.52,3.45)],1.03,.63,1.13),
    'raptor':(.59,.58,.30,.96,[(.60,.35),(.75,.47),(.74,.58)],.23,.123,.22),
    'diplo':(3.73,3.31,3.7,12.9,[(3.31,4.36),(3.92,6.6),(5.31,10.55),(5.59,11.69)],.69,.92,1.9),
    'pachy':(1.1,1.12,.65,1.42,[(1.22,.82),(1.42,.95),(1.5,1.18)],.39,.258,.525),
    'para':(2.64,2.13,2.04,4.33,[(2.54,2.61),(3.04,3.05),(3.14,3.77)],.87,.81,1.33),
    'carno':(2.46,2.69,1.66,4.38,[(2.8,2.06),(3.24,2.39),(3.06,2.81)],.77,.542,1.06),
    'galli':(1.94,2.04,1.1,3.02,[(2.22,1.52),(2.64,1.65),(3.22,1.77),(3.38,2.42)],.524,.36,.764),
    'dilo':(1.93,2.26,1.48,3.61,[(2.37,1.84),(2.86,2.16),(2.76,2.68)],.71,.47,.91),
    'styra':(1.66,1.49,1.76,2.13,[(1.36,2.02),(1.36,2.25),(1.33,2.42)],.93,.68,1.06),
    'compy':(.217,.239,.123,.37,[(.248,.16),(.31,.20),(.31,.26)],.076,.045,.088)
}

def dinosaur(spec):
    hip,shoulder,L,tail,neck,head,w,d=designs[spec]
    m=Mount()
    b=m.bone
    predator=spec in ('rex','spino','allo','raptor','pachy','carno','galli','dilo','compy')
    longneck=spec in ('brachio','diplo')
    r=w*.21
    # Axial skeleton. Chain short groups of vertebrae. Rotations propagate towards each end.
    def spine(points, count, kind):
        line=CubicSpline(np.linspace(0,1,len(points)),points)
        pts=line(np.linspace(0,1,count+1))
        parent='body'
        if kind=='tail':
            if spec=='anky':
                # A flexible root and a straight, reinforced distal handle.
                pts=np.linspace(vec(0,hip,0),vec(0,hip*.49,-tail),count+1)
                u=np.linspace(0,1,count+1)
                pts[:,1]+=hip*.094*np.sin(np.pi*np.minimum(1,u/.61))**2
                pts[:,0]=-.081*w*(1-np.cos(np.pi*np.minimum(1,u/.54)))
            parent=m.pivot('tail',[0,0,0],None)
            m.caudals=list(pts)
        for i,(a,c) in enumerate(zip(pts,pts[1:])):
            u=i/count
            if kind=='tail': m.caudal=i
            if kind=='neck' and i%(count//4)==0:
                parent=m.pivot(kind+str(i*4//count),a,parent)
            p=(a+c)*.5
            axis=unit(c-a)
            up=unit(np.cross(axis,[1,0,0]))*(-1 if kind=='tail' else 1)
            radius=r*({'tail':(1-.94*u)**1.28,'neck':.98-u*.52,'body':1.1}[kind])
            if spec=='anky' and kind=='tail': radius=max(.075,radius)
            b(parent,a,c,radius,style='thin',sides=7)
            b(parent,p,p+up*1.47*radius,radius*.86,style='knob',sides=6)
            height=2.6*radius
            if spec=='spino':
                if kind=='body': height=.65+1.39*np.sin((u+.12)*2.83)**.68
                if kind=='tail': height=.86*(1-u)**.49
            b(parent,p+up*radius,p+up*height-axis*radius*.52,
              min(radius*.63,np.linalg.norm(c-a)*.41),flat=.54,style='thin',sides=6)
            if kind=='tail':
                b(parent,p-up*radius*.65,p-up*radius*2.8+axis*radius*1.2,radius*.35,style='spike',sides=6)
            for sign in [-1,1]:
                b(parent,p+up*radius,p+up*radius*1.27+vec(sign*radius*1.92,0,0)-axis*radius*.66,
                  radius*.38,style='thin',sides=5)
                if kind=='neck' and longneck:
                    b(parent,p+vec(sign*radius,0,0),p+vec(sign*radius,0,0)-axis*radius*4.7-up*radius,radius*.27,style='spike',sides=6)
            if kind=='body' and i>=1:
                arch=(.33+.67*np.sin(np.pi*u)**.61)
                for sign in [-1,1]:
                    W=sign*w*arch
                    tip=p+vec(W*.48,-d*arch,-L*.29*(1-u))
                    b(parent,p+up*r*.89,tip,r*.30,style='rib',bend=(W*.7,d*.06,-.10*w),flat=.83)
                    b(parent,p+vec(0,r*.45,0),p+vec(W*.48,-.06*w,-.05*w),r*.37,style='thin')
                    if spec=='anky':
                        for j in range(3):
                            loc=p+vec(W*j*.39,.48-w*j*j*.082,0)
                            b(parent,loc-vec(0,.09,0),loc+vec(j*.09*sign,.18,0),.18,style='plate',tone=.73)
                        b(parent,p+vec(W,0,0),p+vec(W*1.39,0,-.21),.105,style='spike')
            if spec=='stego' and ((kind=='body' and i%2==0) or (kind=='tail' and i%3==1 and u<.66) or (kind=='neck' and i%2==1)):
                h={'body':1.05-.43*u,'tail':1.12-.95*u,'neck':.53-.37*u}[kind]
                side=(-1)**(i//(3 if kind=='tail' else 2))
                base=p+vec(.11*side,r*.92,0)
                b(parent,base,base+vec(side*.14,h,-.14),h*.267,flat=.199,style='plate',tone=.83,bend=(0,0,.05))
            if spec=='stego' and kind=='tail' and i in [count-3,count-6]:
                for sign in [-1,1]: b(parent,p,p+vec(sign*.71,.25,-.37),.094,style='spike')
        if spec=='anky' and kind=='tail':
            # Preserve the random stream for everything outside the club.
            for s in [-1,1]:
                b(parent,pts[-1]+vec(.188*s,0,.42),pts[-1]+vec(.16*s,0,-.39),.248,style='knob',sides=11,flat=1.1)
            state=rng.bit_generator.state
            for s in [-1,1]:
                b(parent,pts[-1]+vec(.116*s,0,-.204),pts[-1]+vec(.096*s,0,-.54),.147,style='knob',sides=9)
                for j in range(3):
                    shift=vec(s*.092,.056*j-.077,0)
                    b(parent,pts[18+j]+shift,pts[-1]+shift,.024,style='thin',sides=6)
            rng.bit_generator.state=state
    spine([vec(0,hip,0),vec(0,(hip+shoulder)*.5+r*.92,L*.5),vec(0,shoulder,L)],15,'body')
    spine([vec(0,shoulder,L)]+[vec(0,y,z) for y,z in neck],16 if longneck else 8,'neck')
    # Start level at the sacrum, slope down in a shallow S and lift the
    # taper. Use a smooth transverse curve even in the static daylight mount.
    end=.56 if spec=='diplo' else .405
    t=np.linspace(0,1,13)
    u=1-(1-t)*(1-.16*t)
    drop=(1-end+.065)*(1-np.cos(np.pi*np.minimum(u/.805,1)))*.5
    curl=.065*(1-np.cos(np.pi*np.maximum(0,(u-.805)/.195)))*.5
    sway=w*(.48*np.sin(2*np.pi*u)-.56)*np.sin(2.5*u)**2
    spine(np.stack([sway,hip*(1-drop+curl),-tail*u],1),52 if longneck else 32,'tail')
    skull(m,spec,vec(0,*neck[-1]),head)
    for side in [-1,1]:
        X=side*w
        # Ilium, pubis, ischium and the narrow bars at the lower edge of the pelvis.
        H=vec(X*.59,hip-r,0)
        b('body',H+vec(0,.04*w,-.94*w),H+vec(0,.10*w,.93*w),r*1.65,flat=.48,bend=(X*.08,.17*w,0),style='knob')
        b('body',H+vec(-X*.53,r,0),H,r*1.13)
        base=H+vec(-X*.44,-d*.74,w*.27 if predator else -w*.34)
        b('body',H,base,r*.71)
        rear=H+vec(-X*.47,-d*.53,-w*1.11)
        b('body',H,rear,r*.55,bend=(0,-r*.42,0))
        b('body',base,rear,r*.34,style='thin')
        b('body',base,base+vec(-X*.26,0,.31*w),r*.95,style='knob')
        # Keep some flexion in the standing pose for the stance phase.
        k=hip/w
        shift=side*w*(.24 if predator else .11)
        top=H+vec(X*.11,0,0)
        knee=vec(X*.78,hip*.57,(.83 if predator else .42)*w+shift*.6)
        ankle=vec(X*.57,hip*(.235 if predator else .185),shift-(.42 if predator else .13)*w)
        radius=r*(1.1 if k>2 else .80)
        limb(m,top,knee,ankle,vec(X*.58,.43*radius,shift+.12*w),radius,predator,spec=='raptor')
        scap=vec(X*.71,shoulder-d*.49,L)
        b('body',scap,scap+vec(X*.05,d*.51,-.46*L),r*.94,flat=.51,bend=(.11*X,0,0))
        b('body',scap,scap+vec(-X*.49,-d*.24,.082*L),r*1.39,flat=.52,style='knob')
        if predator:
            arm=m.pivot('armL' if side<0 else 'armR',scap)
            q=w*({'rex':.63,'spino':1.1,'allo':1.05,'raptor':1.94,'pachy':1.24,'carno':.45,'galli':2.7,'dilo':1.56,'compy':1.94}[spec])
            elbow=scap+vec(.24*side,-.66,-.24)*q
            wrist=elbow+vec(.1*side,-.26,.58)*q
            b(arm,scap,elbow,q*.12)
            for j in [-1,1]:
                b(arm,elbow+vec(0,0,q*j*.065),wrist+vec(0,0,q*j*.055),q*.054)
            for j in range(2 if spec in ('rex','compy') else 4 if spec=='carno' else 3):
                a=wrist+vec(0,-j*.055,.043*j)*q if spec in ('carno','compy') else wrist+vec(0,-j*.081,.06*j)*q
                finger=a+vec((j-.5)*side*.10,-.13,.37-j*.05)*q
                b(arm,a,finger,q*.043)
                b(arm,finger,finger+vec(-.06*side,-.23,.11)*q,q*.06,style='spike',bend=vec(0,0,.069)*q)
        else:
            ankle=vec(X*.69,shoulder*.158,L-shift)
            elbow=vec(X*(.8 if longneck else .99),shoulder*.45,L-shift*.45-.42*w)
            limb(m,scap,elbow,ankle,vec(X*.64,radius*.43,L-shift+.1*w),radius*(.94 if longneck else .8),front=True)
    m.export(spec)

def flier():
    m=Mount()
    b=m.bone
    b('body',[0,0,-.47],[0,0,.18],.046)
    for z in np.linspace(-.34,.16,9):
        for s in [-1,1]:
            b('body',[0,0,z],[0,-.222,z-.04],.014,bend=(s*.14,0,-.03),style='rib')
    for s in [-1,1]:
        b('body',[0,.01,.13],[.23*s,.0,.13],.047)
        b('body',[0,-.21,.09],[.21*s,0,.13],.037)
        wing=m.pivot('wingL' if s<0 else 'wingR',[.18*s,0,.13])
        b(wing,[.18*s,0,.13],[.57*s,.19,-.034],.047)
        for k in [-1,1]: b(wing,[.57*s,.19,k*.031-.034],[1.08*s,.26,.32+k*.025],.032)
        b(wing,[1.08*s,.26,.32],[1.66*s,.26,.38],.038)
        hand=m.pivot('fingerL' if s<0 else 'fingerR',[1.66*s,.26,.38],wing)
        for j in [-1,0,1]: b(hand,[1.66*s,.26,.38],[s*(1.66+j*.09),.2,.59],.018,style='spike')
        prev=[1.66*s,.26,.38]
        for i,c in enumerate([[2.1*s,.14,.23],[2.6*s,.02,.06],[3.02*s,-.06,-.17],[3.34*s,-.08,-.5]]):
            b(hand,prev,c,.033-.005*i,style='spike' if i==3 else 'long')
            prev=c
        b('body',[0,0,-.39],[s*.28,-.09,-.46],.034)
        b('body',[s*.28,-.09,-.46],[s*.30,-.21,-.87],.024)
        for j in [-1,0,1]: b('body',[s*.3,-.21,-.87],[s*.3+j*.059,-.22,-1.07],.015,style='spike')
    last='body'
    for i in range(4):
        last=m.pivot('neck'+str(i),[0,.054*i,.14+i*.122],last)
        b(last,[0,.054*i,.14+i*.122],[0,.054*(i+1),.14+(i+1)*.122],.052)
    head=m.pivot('head',[0,.216,.628],last)
    b(head,[0,.226,.68],[0,.54,-.05],.084,flat=.44,style='spike')
    b(head,[0,.236,.58],[0,.27,.88],.104,style='knob')
    b(head,[0,.23,.79],[0,.02,1.74],.088,flat=.69,style='spike')
    jaw=m.pivot('jaw',[0,.15,.68],head)
    for s in [-1,1]:
        b(head,[.072*s,.17,.67],[.034*s,.18,.97],.026)
        b(jaw,[.072*s,.17,.67],[0,-.155,1.62],.031,style='spike')
    m.export('pteranodon')

# Preserve the same measurements for the procedurally skinned outdoor rigs.
dimensions = {
    name: [hip, shoulder, L, *neck[-1], head, w, d]
    for name, (hip, shoulder, L, tail, neck, head, w, d) in designs.items()
}
(public.parents[1]/'src'/'proportions.json').write_text(json.dumps(dimensions, indent=1)+'\n')
selected=sys.argv[2:] or [*designs,'pteranodon']
for spec in selected:
    if spec=='pteranodon': flier()
    else: dinosaur(spec)

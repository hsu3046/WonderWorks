# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
"""Run with Blender in background. Build eight mascots from parametric fabric panels.
Coordinates here are millimetres, Y up, Z toward the window. Each plush gets one
mesh. Vertex colour is the dye, UV stores nap and bend. The second UV stores AO and hard trim groups.
"""
import bpy, os, sys, math, random
from math import sin, cos, pi, sqrt, exp, atan2
from mathutils import Vector, Euler
from mathutils.bvhtree import BVHTree
from pathlib import Path
from functools import lru_cache

if not bpy.app.background:
    raise RuntimeError("Run in a dedicated background process")
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True,parents=True)
sides=(-1,1)
cream='fff3da'
milk='fffbf2'
choco='452538'
ink='332334'
rose='f78b97'
ruby='ed3f62'
gold='ffb535'
peach='ff9c5c'
seeds=random.Random(405)
@lru_cache(None)
def rgb(code):
    return tuple(((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4])
def tint(c,s): return tuple(min(1,t*s) for t in c)
def power(x,p):return math.copysign(abs(x)**p,x)
def turn(x=0,y=0,z=0):
    return Euler((x,y,z),'XYZ').to_matrix()

class Pattern:
    def __init__(self,name):
        self.xyz=[]; self.faces=[]; self.rgb=[]; self.uv=[]; self.name=name
        self.flex=0
        self.trim=[]; self.group=0
    def v(self,p,c,fuzz):
        self.xyz.append(tuple(p))
        self.rgb.append((*c,1))
        self.trim.append(self.group)
        w=self.flex(p) if callable(self.flex) else self.flex
        self.uv.append((fuzz,1-max(0,min(w,1))))
        return len(self.xyz)-1

    def panel(self,center,radii,dye,rot=(0,0,0),q=1,n=20,h=12,nap=1,sew=0,shape=None):
        """A sewn volume. A shallow groove, dart puckers and irregular loft break the highlight."""
        mat=turn(*rot)
        base=Vector(center)
        phase=seeds.random()*6.28
        start=len(self.xyz)
        for j in range(h+1):
            v=pi*(j/h-.5)
            cv=power(cos(v),q);sv=power(sin(v),q)
            for i in range(n if 0<j<h else 1):
                u=2*pi*i/n
                a=cv*power(sin(u),q)
                b=sv
                c=cv*power(cos(u),q)
                factor=1
                if sew:
                    ridge=abs(c + .08*a*b)
                    seam=exp(-((ridge/.069)**2))
                    dart=exp(-(a/.045)**2)*max(0,(-b-.24)/.76)**2
                    puff=.011*sin(3*u+phase+sv)*cv**2+.008*sin(4*v+phase)+.005*sin(7*u+5*v)*cv
                    gather=.010*sin(31*u+phase)*max(0,abs(sv)-.56)*2*cv
                    f=1+sew*(puff+gather-.037*seam-.026*dart)
                    factor=1-sew*(.26*seam+.18*dart-.017*sin(5*u+phase)*cv)
                    a*=f;b*=f;c*=f
                pt=Vector((a*radii[0],b*radii[1],c*radii[2]))
                if shape:pt=Vector(shape(*pt))
                p=mat@pt+base
                color=dye(*pt) if callable(dye) else dye
                self.v(p,tint(rgb(color) if isinstance(color,str) else color,factor),nap)
        for i in range(n):
            k=(i+1)%n
            self.faces.append((start,start+1+k,start+1+i))
            for j in range(h-2):
                s=start+1+j*n
                self.faces.append((s+i,s+k,s+n+k,s+n+i))
            end=start+1+(h-1)*n
            self.faces.append((end-n+i,end-n+k,end))
        # Use the actual outside of the sewn volume to fit embroidery and appliqués.
        def wrap(x,y):
            v=max(.015,1-(abs(y)/radii[1])**(2/q)-(abs(x)/radii[0])**(2/q))
            return radii[2]*v**(q*.5)+base.z
        return wrap

    def thread(self,points,r,color,nap=.13,sides=6):
        # A tubular satin cord swept along smooth sampled stitches.
        points=[Vector(p) for p in points]
        for i,p in enumerate(points):
            tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            up=Vector((0,0,1)) if abs(tangent.z)<.9 else Vector((0,1,0))
            b=tangent.cross(up).normalized()
            n=tangent.cross(b)
            s=len(self.xyz)
            for j in range(sides):
                a=2*pi*j/sides
                self.v(p+(b*cos(a)+n*sin(a))*r,rgb(color),nap)
            if i==0:self.faces.append(tuple(range(s+sides-1,s-1,-1)))
            if i:
                for j in range(sides):
                    k=(j+1)%sides
                    self.faces.append((s-sides+j,s-sides+k,s+k,s+j))
        self.faces.append(tuple(range(s,s+sides)))

    def ribbon(self,x,y,z,color,sz=1):
        for s in sides:
            self.panel((x+s*10*sz,y,z),(11*sz,8*sz,5*sz),color,rot=(0,0,s*.19),q=.76,n=16,h=10,nap=.35,
                       shape=lambda a,b,c:(a,b*(.77+.28*a*s/(11*sz)),c))
            self.panel((x+s*5*sz,y-8*sz,z-2*sz),(3.6*sz,7.6*sz,1.4*sz),color,rot=(0,0,s*.49),q=.63,n=12,h=7,nap=.22)
        self.panel((x,y,z+3*sz),(5.3*sz,6*sz,4*sz),color,q=.79,n=14,h=8,nap=.26)

    def flower(self,x,y,z,dye,mid):
        for i in range(5):
            t=i*2*pi/5
            self.panel((x+sin(t)*7,y+cos(t)*7,z),(4.5,6.2,3),dye,(0,0,-t),n=12,h=7,nap=.7)
        self.panel((x,y,z+2.3),(5,5,3),mid,n=12,h=7,nap=.52)

    def star(self,x,y,z,r,c):
        path=[]
        for i in range(10):
            a=i*pi/5
            path.append((x+sin(a)*r*(.56 if i%2 else 1),y+cos(a)*r*(.56 if i%2 else 1),z))
        self.thread(path+[path[0]],1.5,c,.42)
        for side in [-1,1]:
            s=self.v((x,y,z+side*2.2),rgb(c),.33)
            ids=[self.v(p,rgb(c),.38) for p in path]
            for i in range(10):
                tri=(s,ids[(i+1)%10],ids[i])
                self.faces.append(tri if side==1 else tri[::-1])

    def tag(self):
        # A folded fabric care label with a flash of colour and two woven rules on its face.
        self.flex=.33
        self.panel((46,-57,-10),(14,7,.65),milk,rot=(0,.18,-.21),q=.32,n=16,h=8,nap=.06)
        for dy,length,c in [(2,9,ruby),(-1,7,'883f62'),(-3,9,'883f62')]:
            self.thread([(47+u,-57+dy-u*.21,-9-u*.187) for u in [0,length]],.76 if c==ruby else .39,c,0)
        self.flex=0

    def finish(self,seat):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x*.001,-z*.001,y*.001) for x,y,z in self.xyz],[],self.faces)
        mesh.update()
        for p in mesh.polygons:p.use_smooth=True
        col=mesh.color_attributes.new(name='Dye',type='FLOAT_COLOR',domain='POINT')
        col.data.foreach_set('color',[v for c in self.rgb for v in c])
        mesh.color_attributes.active_color=col
        # Each vertex gets the same cosine-weighted sky samples. Smooth once within each patch.
        bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],self.faces)
        rays=[]
        for i in range(24):
            u=(i+.5)/24;phi=2.39996323*i
            rays.append(Vector((cos(phi)*sqrt(u),sin(phi)*sqrt(u),sqrt(1-u))))
        ao=[]
        for v in mesh.vertices:
            n=v.normal
            origin=v.co+n*.00055
            M=n.to_track_quat('Z','Y').to_matrix()
            occ=0
            for ray in rays:
                loc,normal,index,dist=bvh.ray_cast(origin,M@ray,.039)
                if loc is not None:occ+=(1-dist/.039)**1.37
            ao.append(max(.29,1-.87*occ/len(rays)))
        weights=[1]*len(ao);smooth=ao.copy()
        for e in mesh.edges:
            a,b=e.vertices
            weights[a]+=.6;weights[b]+=.6
            smooth[a]+=.6*ao[b];smooth[b]+=.6*ao[a]
        for name,values in [('NapFlex',self.uv),('Occlusion',[(o/w,1-g*.25) for o,w,g in zip(smooth,weights,self.trim)])]:
            uv=mesh.uv_layers.new(name=name)
            uv.data.foreach_set('uv',[f for l in mesh.loops for f in values[l.vertex_index]])
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=(seat*.22,0,{'seal':.052,'chick':.057}.get(self.name,.083))
        mat=bpy.data.materials.new('Cotton_'+self.name)
        mat.use_nodes=True
        node=mat.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name='Dye'
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        mat.node_tree.links.new(node.outputs[0],bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value=.87
        mesh.materials.append(mat)
        print(self.name, len(self.xyz),'vertices',tuple(round(t*1000,1) for t in obj.dimensions),'mm',flush=True)
        return obj

def eyes(p,x,y,z,r=5.2,expression='bright'):
    if expression=='closed':
        p.thread([(x+t*r,y+1.7*(1-t*t),z+.72) for t in [i/6 for i in range(-7,8)]],1.62,choco)
        return
    # Each eye and both glints follow a single stitch when the face is squeezed.
    p.group=1 if x<(-48 if p.name=='seal' else 0) else 2
    a=atan2((x+(48 if p.name=='seal' else 0))*.72,52)
    p.panel((x,y,z+.05),(r,1.15*r,2.65),ink,rot=(0,a,0),n=20,h=12,nap=.06)
    p.panel((x-r*.26,y+r*.44,z+2.46+r*.26*sin(a)),(1.56,1.65,.59),milk,n=10,h=6,nap=0)
    if r>=5:
        p.panel((x+r*.34,y-r*.39,z+2.55-r*.34*sin(a)),(.8,.8,.42),'e8b4a5',n=8,h=5,nap=0)
    p.group=0

def make(name):
    p=Pattern(name)
    rabbit=name=='rabbit';bear=name=='bear';cat=name=='cat'
    peng=name=='penguin';frog=name=='frog';dog=name=='puppy'
    color={'rabbit':'ff9eba','bear':'da9055','cat':'fff6df','penguin':'64b7ea','frog':'91d786','puppy':'c2abec'}[name]
    lining={'rabbit':'ffdae1','bear':'ffcb90','cat':'ffb39d','penguin':cream,'frog':'d6f1ab','puppy':'e4d8f7'}[name]
    radius={'rabbit':(66,56,54),'bear':(68,57,56),'cat':(69,54,53),'penguin':(65,58,55),'frog':(70,49,54),'puppy':(65,55,53)}[name]
    by=-29 if peng else -35
    body=(59,55,51) if peng else (46,48,42)
    def rump(x,y,z):
        return x*(1-.08*y/body[1]),max(y,-82-by),z*(1-.07*y/body[1])
    p.panel((0,by,1),body,color,n=36,h=24,q=.88,shape=rump,sew=1)
    if not cat:
        p.panel((0,by-3,24 if not peng else 28),(31 if not peng else 45,37 if not peng else 48,21 if not peng else 26),
                cream if not frog else 'fff4c4',sew=.28,n=28,h=17)
    # Slipper feet, separate sewn arms with a tucked-in shoulder.
    for s in sides:
        p.flex=lambda v:max(0,-v[1]-55)/85
        p.panel((s*28,-70 if peng else -64,25),(26,13,27) if peng else (22,19,26),gold if peng else color,
                rot=(0,s*.15,s*.07),q=.86,n=22,h=12,sew=.86,shape=lambda x,y,z:(x,max(-12 if peng else -18,y),z))
        if not peng:
            p.panel((s*30,-65,48.7),(12,10,4.5),lining if not cat else rose,rot=(.16,s*.14,0),n=16,h=10,nap=.63)
        p.flex=lambda v:max(0,-v[1]-16)/76
        p.panel((s*(57 if peng else 45),-27,10),(15,31,17) if peng else (16,26,18),color,
                rot=(-.41,-s*.08,s*(.51 if peng else .22)),n=20,h=12,q=.88,sew=.8)
    p.flex=0
    p.tag()
    if cat:
        p.flex=.34
        p.panel((40,-53,-39),(17,16,35),lambda x,y,z:'864a3b' if z< -8 else 'ee9950',rot=(.25,-.57,-.18),q=.8,sew=1)
        p.flex=0
    elif not peng and not frog:
        p.panel((0,-50,-38),(21 if rabbit else 17,18,19),milk if rabbit else color,sew=1,n=18,h=11)
    # The gusset under the chin and the seam running over each side of the head.
    def faceColor(x,y,z):
        if cat:
            for d,shade in [(max(math.hypot(x-43,y-48)-44,2-x),'ec9a45'),
                            (math.hypot(x+48,y-44)-39,'794237'),(max(z,math.hypot(x-14,y+9)-25),'ef9a40')]:
                if d<4:
                    t=max(0,min(1,.5-.125*d))
                    return tuple((1-t)*a+t*b for a,b in zip(rgb(color),rgb(shade)))
        return color
    head_y=27 if not peng else 23
    q=.93 if not frog else .9
    def cheek(x,y,z): return x*(1-.058*y/radius[1]),y,z
    front=p.panel((0,head_y,0),radius,faceColor,n=100 if cat else 68,h=55 if cat else 38,q=q,sew=1,shape=cheek)
    def depth(x,y):
        return front(x/(1-.058*(y-head_y)/radius[1]),y-head_y)
    def applique(x,y,w,h,col,thick=1.45,nap=.6,angle=0):
        # Ruched edge wraps the cheeks so even the outer stitches touch the face.
        def fit(i,j,k):
            a=i*cos(angle)-j*sin(angle);b=j*cos(angle)+i*sin(angle)
            return x+a,y+b,k+depth(x+a,y+b)+.43
        p.panel((0,0,0),(w,h,thick),col,n=28 if w>14 else 16,h=12 if w>14 else 8,shape=fit,nap=nap)
    # Outer ear patterns, then an inset inner-ear facing.
    for s in sides:
        if rabbit:
            tilt=-s*(.12 if s<0 else .24)
            p.flex=lambda v:(v[1]-63)/76
            p.panel((s*31,100,0),(19,43 if s<0 else 40,16),color,rot=(.064*s,0,tilt),n=28,h=21,q=.87,sew=1)
            p.panel((s*31,102,11.3),(12,32 if s<0 else 29,6),lining,rot=(.064*s,0,tilt),n=22,h=14,q=.9)
        if bear:
            p.panel((s*50,70,-3),(22,23,16),color,n=22,h=15,sew=.9)
            p.panel((s*51,71,9),(13.7,14,5.5),lining,n=18,h=12,sew=.28)
        if cat:
            def tip(x,y,z):return x*(.72-.44*y/26),y,z*(.78-.35*y/26)
            p.flex=lambda v:(v[1]-58)/76
            p.panel((s*46,70,0),(27,27,19),'ef9a40' if s==1 else '794237',rot=(0,-s*.06,-s*.27),n=24,h=18,shape=tip,q=.68,sew=.7)
            p.panel((s*47,73,11),(17,17,7),lining,rot=(-.12,0,-s*.27),n=18,h=12,shape=tip,q=.76)
        if frog:
            p.panel((s*39,72,9),(25,26,23),color,n=26,h=15,sew=.72)
            p.panel((s*39,72,26),(18,18,8),cream,n=22,h=14)
            eyes(p,s*37,72,33,6.3)
        if dog:
            p.flex=lambda v:(62-v[1])/82
            p.panel((s*65,19,6),(19,46,24),'9971cb',rot=(.035,.0,s*.20),n=30,h=18,q=.91,sew=1,
                    shape=lambda x,y,z:(x*(1-.2*y/46),y,z*(1-.24*y/46)))
            p.panel((s*68,8,26),(12,27,8),lining,rot=(.035,.0,s*.20),n=18,h=12)
        p.flex=0
    if rabbit:p.ribbon(43,72,26,ruby,1)
    if frog:p.flower(-54,51,38,milk,gold)
    if dog:
        p.panel((10,76,1),(32,10,27),'fac253',rot=(0,0,-.13),n=26,h=15,q=.86,sew=.75)
        p.panel((11,87,1),(5,5,5),peach,n=12,h=7)
    if peng:
        for s in sides:
            applique(s*18,18,32,38,cream,1.6,.85,-s*.13)
        applique(0,2,41,25,cream,1.8,.83)
        for i in range(2):
            p.panel((i*11-7,78,0),(6,11-i*2,7),color,rot=(0,0,-.37+i*.5),n=14,h=9)
        p.star(-37,-12,41,10,gold)
    if bear:p.ribbon(0,-21,45,'2db2a4',1.29)
    if cat:
        p.panel((0,-17,0),(47,7,44),ruby,n=28,h=10,q=.85,nap=.35)
        p.group=3
        p.panel((0,-22,45),(9,10,7),gold,n=18,h=10,nap=.18)
        p.thread([(-6,-22,50.5),(0,-22,52),(6,-22,50.5)],.84,'aa5523')
        p.panel((0,-24,51.5),(1.8,1.8,1),'81462a',n=10,h=6)
        p.group=0
    for s in sides:
        if not frog:
            x=s*(25 if cat or dog else 23)
            y=28 if not peng else 23
            eyes(p,x,y,depth(x,y)+(2.2 if peng else .49),5.5 if not dog else 5.9)
        cx=s*(41 if not frog else 47);cy=22 if frog else 15 if not peng else 12
        applique(cx,cy,10 if not bear else 9,5.9,rose if not rabbit else 'f46280',1.36 if not peng else 3.1,.42,.11*s)
        if not bear and not peng:
            for j in [-1,1]:
                t=cx+j*2.6
                p.thread([(t+i,cy+2*i,depth(t+i,cy+2*i)+1.96) for i in [-1,0,1]],.67,'ffccd0')
        if cat:
            for i in [0,1]:
                p.thread([(s*a,23-i*8+(a-45)*(.19-.24*i),depth(a,23-i*8+(a-45)*(.19-.24*i))+.94) for a in range(46,60,2)],.88,'805048')
    if bear or dog or rabbit:
        width=22 if dog else 19 if bear else 15
        p.panel((0,15,depth(0,15)-1),(width,width*.72,9 if not rabbit else 7),cream,n=28,h=16,sew=.35)
    if peng:
        p.panel((0,12,57),(12,7,8),gold,n=24,h=12,q=.85,nap=.57)
        p.thread([(a,11,57+8*sqrt(1-(a/12)**2)) for a in range(-10,11,2)],.72,'ca672c')
    elif frog:
        p.thread([(a,21+.012*a*a,depth(a,21+.012*a*a)+1) for a in range(-20,21,2)],1.62,choco)
        for s in sides:p.panel((s*5,33,depth(s*5,33)+.9),(1.37,1.9,.96),'4d7146',n=10,h=6)
    else:
        z=depth(0,15)+(7.3 if bear or dog else 5.65 if rabbit else 0)
        nose='cb6279' if cat or rabbit else choco
        p.panel((0,19,z+.72),(7.2 if dog or bear else 4.4,4.8 if dog or bear else 3.35,2.6),nose,
                n=18,h=12,nap=.14,shape=lambda x,y,z:(x*(1+.085*y),y,z))
        p.thread([(0,17,z+1),(0,12,z+1)],1.02,choco)
        for s in sides:
            def smile(t):
                a=t*s*8.1; b=12-3.05*sin(pi*t)
                frontZ=z+1.02-1.42*t*t if not cat else depth(a,b)+.83
                return a,b,frontZ
            p.thread([smile(i/10) for i in range(11)],1.16,choco)
    return p

def pillow(name):
    # The two cushions use broad gussets and shorter brushed fabric.
    p=Pattern(name)
    if name=='chick':
        yolk='ffd464'
        def poof(x,y,z):
            w=1-.116*y/59
            return x*w,max(-54,y),z*w
        wrap=p.panel((0,0,0),(62,58,56),yolk,q=.91,n=72,h=40,sew=.82,shape=poof)
        def depth(x,y):
            w=1-.116*y/59
            return wrap(x/w,y)*w
        for s in sides:
            p.flex=lambda v:max(0,-v[1]-34)/25
            p.panel((s*23,-48,18),(18,9,21),'ff993a',rot=(.09,s*.2,-s*.08),q=.73,n=22,h=14,sew=.6)
            p.flex=lambda v:(abs(v[0])-51)/21
            p.panel((s*58,-11,4),(14,22,25),'ffc751',rot=(.31,0,s*.41),q=.83,n=27,h=17,sew=.59)
            p.flex=0
            eyes(p,s*21,6,depth(21,6)+.8,5)
            p.panel((s*35,-5,depth(35,-5)),(9,5,2.7),rose,rot=(0,s*.58,s*.13),n=19,h=10,nap=.39)
            for i in [-1,1]:
                p.thread([(s*35+i*2+a,-5+1.8*a,depth(s*35+i*2+a,-5+1.8*a)+2.63) for a in [-1,0,1]],.56,'ffe1cd')
        # Two padded halves, separated by the orange mouth seam.
        p.panel((0,-5,57),(12,5.8,8.7),'ef8a2f',q=.78,n=24,h=14,nap=.39)
        p.panel((0,-1,57),(12.5,5.8,9),'ff9c33',q=.82,n=24,h=14,nap=.45)
        p.thread([(x,-3.2,57+9.4*sqrt(1-(x/12.5)**2)) for x in range(-11,12)],.86,'c95a32')
        p.flex=lambda v:(v[1]-52)/18
        for i in [-1,0,1]:
            p.panel((i*8,56-abs(i)*1.6,0),(5,14-abs(i)*3,7),'ffb534',rot=(.1*i,0,-.33*i-.15),q=.92,n=15,h=10,sew=.45)
        p.flex=.6
        p.panel((-7,-10,-51),(16,14,12),'ffbf56',sew=.55)
        p.flex=.25
        p.panel((48,-40,-12),(12,5,.64),milk,rot=(0,-.22,.21),q=.36,n=14,h=7,nap=.08)
        p.flex=0
        return p
    # A floppy long seal. The tail and fins grow away from the weight of the head.
    linen='fcf5e9'
    p.flex=lambda v:max(0,v[0]-26)/137
    p.panel((19,-5,-8),(79,49,51),linen,q=.91,n=60,h=34,sew=1,
            shape=lambda x,y,z:(x,max(-46,y*(1-.255*x/79))+6*(max(0,x)/79)**2,z*(1-.271*x/79)))
    for s in sides:
        p.flex=lambda v:(v[0]-72)/58
        p.panel((97,11,s*16-7),(27,9.5,16.8),'efe8e1',rot=(-s*.21,-s*.58,.54),n=27,h=18,q=.78,sew=.64)
        p.flex=.45
        p.panel((-32,-37,32*s+8),(28,15,28),'f1ece6',rot=(s*.18,s*.23,.15),n=28,h=16,q=.85,sew=.82)
    p.flex=.37
    p.panel((49,-42,27),(14,7,.64),milk,rot=(.29,-.26,.05),q=.34,n=15,h=8,nap=.08)
    p.thread([(x,-42,28+(x-48)*.28) for x in [38,58]],.74,'bba5c6')
    p.flex=0
    wrap=p.panel((-48,3,10),(60,54,52),linen,q=.88,sew=.95,n=74,h=42)
    for s in sides:
        eyes(p,-48+s*24,9,wrap(s*24,6),4.95)
        p.panel((-48+36*s,-2,wrap(36,-5)),(9,5.7,2.66),'ffadad',rot=(0,.59*s,.08*s),n=17,h=11,nap=.52)
        p.panel((-48+9*s,1,59),(13.4,11.5,9.6),'fffaf7',n=24,h=14,sew=.22,nap=.61)
        for a,b in [(8,3),(13,2),(10,-1)]:
            p.panel((-48+s*a,1+b,68.4),(.9,.83,.64),'a4706d',n=8,h=6,nap=.08)
        # Each whisker is a curved strand of silver thread.
        for line in [-1,1]:
            p.thread([(-48+s*(18+i*3),1+line*(2+.52*i),66-i*.65-.1*i*i) for i in range(8)],.66,'886d75',.28)
    p.panel((-48,8,68),(6,4.3,3.6),ink,q=.85,n=19,h=10,nap=.05,shape=lambda x,y,z:(x*(1+.08*y),y,z))
    p.thread([(-48,5,69),(-48,-2,69)],1.06,choco)
    for s in sides:
        p.thread([(-48+s*i,-2-3*sin(pi*i/9),69-.032*i*i) for i in range(10)],1.15,choco)
    # Mint neckerchief tied where the two pattern pieces meet.
    p.panel((-4,3,3),(6,45,44),'65cbcf',rot=(0,.04,.13),n=36,h=25,nap=.25)
    p.ribbon(7,-11,51,'44bcc6',.98)
    return p

objects=[(pillow(name) if name in ('chick','seal') else make(name)).finish(i-3.5)
         for i,name in enumerate(('rabbit','bear','cat','penguin','frog','puppy','chick','seal'))]
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Plush-Parlor.blend'),compress=True)
for obj in objects:obj.location=(0,0,0)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(out/'friends.glb'),export_format='GLB',export_vertex_color='ACTIVE',
                          export_materials='EXPORT',export_yup=True,export_texcoords=True,export_normals=True,
                          export_copyright='© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3')

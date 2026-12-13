"""Surrounding wards, Korean red pine silhouettes and palace grounds."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from timber import *

def grounds():
    collection('05 · Palace ground')
    box(-51,17,-2.49,464,400,1.74,'383b23','land')
    for x,y,w,d in [(58,17,242,400),(-239,17,88,400),(-129,-56,132,251),(-129,199,132,33)]:
        box(x,y,-.713,w,d,.908,'927e5a','land')
    flush('Palace precinct')

def wing(x,y,w,d,h,rot=False,large=False):
    def pt(u,v,z):return (x-v,y+u,z) if rot else (x+u,y+v,z)
    def block(u,v,z,b,t,height,c,m='wood'):
        box(*pt(u,v,z),t if rot else b,b if rot else t,height,c,m)
    block(0,0,.39,w+1.344,d+1.166,.838,rock,'stone')
    block(0,0,h/2,w,d,h,'c9b491')
    for s in [-1,1]:
        n=max(3,int(w/2.987))
        for i in range(n):
            block(-w/2+(i+.5)*w/n,s*d/2,h*.5,w/n-.36,.117,h*.58,'5a5940')
        for a in grid(-w/2,w/2,n):
            post(*pt(a,s*d/2,0),h,.185,red,'wood',7)
        for j in range(4):
            block(0,s*(d/2+j*.293),h-.51+.25*j,w+.635*j,.364,.306,[mal,red,green,mint][j])
    a,b=w/2+1.485,d/2+1.464
    shade0=shade(choice(['373738','45413c','333336']),U(.837,1.2))
    r=max(.78,a-.766*b)
    for s in [-1,1]:
        def coord(u,t):
            return pt(u*(a-(a-r)*t),s*b*(1-t),h+.653+.751*abs(u)**4+.494*b*t**1.684)
        for j in range(5):
            for i in range(20):
                u,v=i*.1-1,(i+1)*.1-1
                face([coord(u,j/5),coord(v,j/5),coord(v,(j+1)/5),coord(u,(j+1)/5)],shade0,'tile')
        for e in [-1,1]:
            for j in range(5):
                p,q=coord(e,j/5),coord(e,(j+1)/5)
                rod(p,q,.121,'9a9284','tile',5)
                face([pt(e*a,0,h+.533),p,q],shade0,'tile')
            face([pt(e*a,0,h+.533),coord(e,1),pt(e*r,0,h+.334)],red)
        for j in range(20):
            rod(coord(j*.1-1,0),coord((j+1)*.1-1,0),.131,'625847','tile',5)
        if large:
            for i in grid(-1,1,round(6.12*a)):
                ridge([coord(i,j/5) for j in range(6)],.056,'605c56','tile',4)
    ridge([coord(i,1) for i in grid(-1,1,24)],.186,'b1a893','tile',6)

def wards():
    collection('05 · Outer halls')
    # Values beyond the main court are an interpretation of roof masses, not room plans.
    for x,y,w,d,h in [(0,59,19,10,6.42),(-29,59,14,8,4.8),(27,59,14,8,4.8),
        (0,97,34,13,6.35),(-32,97,13.53,11,4.8),(32,97,13.53,11,4.8),
        (0,137,31,14,6.914),(-32,139,14,11,4.921),(34,139,17,12,5.52),
        (-97,34,31,11.32,5.573),(91,6,27,13,5.481)]:
        wing(x,y,w,d,h,large=True)
    for y in [76,117,158]:
        wing(0,y,90,4.6,3.61)
    for s in [-1,1]:wing(s*47,97,126,4.32,3.631,True)
    for s in [-1,1]:
        for y in [-76,-47,-22]:
            for k in range(3):
                wing(s*(84+k*41+U(-2,2)),y+U(-3,3),U(20,34),U(6,12),U(3.53,5.22))
    for x in [79,121,166]:
        for y in [34,62,90,118,147,179]:
            wing(x+U(-3.1,3.1),y+U(-5,5),U(21,33),U(6,12),U(3.61,6.37))
    flush('Sajeongjeon (사정전) and Gangnyeongjeon (강녕전)')
    for s in [-1,1]:
        wing(53*s,-136,83,6,3.9,True)
        wing(32*s,-180,58,6.3,3.965)
    wing(0,-180,16,9.46,7.831)
    box(0,-137,-.049,7.89,89,.232,rock,'stone')
    for x in [-33,33]:
        box(x,-132,-.164,54,6.65,.158,'283934','land')
        for y in [-135.14,-128.83]:
            box(x,y,.096,54,.74,.56,'9e907b','stone')
    flush('Yeongjegyo (영제교) and corridors')

templates=[]
def make_tree(pine,fall):
    bark='503b2e'
    green0=['33462b','425329','4f5d2c','30432a'] if not fall else ['994016','be751e','996125','9b401d']
    if pine:green0=['253825','1e3024','344128','39462d']
    stem=[(0,0,0),(.114,-.129,1.88),(-.416,.336,3.98),(.203,.561,5.2),(-.017,.469,7.69)]
    for i in range(4):rod(stem[i],stem[i+1],.235-i*.044,bark,'wood',8,.197-i*.044)
    for j in range(18):
        t=j*2.39
        r=U(2.15,3.71)*(1-.62*(j/18)**2)
        p=Vector(stem[2 if j<10 else 3])
        q=Vector((cos(t)*r,sin(t)*r,4.24+j*.216+U(-.424,.408)))
        m=p.lerp(q,.546)+Vector((.07,.06,-.321))
        rod(p,m,.078,bark,'wood',6,.057)
        rod(m,q,.057,bark,'wood',5,.023)
        color=choice(green0)
        for k in range(6):
            a=q+Vector((U(-.96,.96),U(-.86,.86),U(-.28,.281) if pine else U(-.911,.911)))
            rod(q,a,.026,bark,'wood',4,.007)
            radius=U(.581,1.02)
            # Broken irregular sprays, with a denser opaque heart and torn leaf edges.
            for leaf in range(38):
                theta=U(0,tau)
                rr=radius*sqrt(U(0,1))
                v=a+Vector((rr*cos(theta),rr*sin(theta),U(-.314,.39)*(.56 if pine else 1.35)))
                size=U(.12,.341)
                v1=Vector((size*cos(theta),size*sin(theta),U(-.182,.136)))
                v2=Vector((-.63*size*sin(theta),.63*size*cos(theta),U(-.123,.086)))
                face([v+v1,v+v2,v-v1,v-v2],shade(color,U(.46,1.54)),'leaf')
    return flush('Pine' if pine else 'Maple' if fall else 'Broadleaf')

def tree(x,y,z=0,scale=1,kind=None):
    template=templates[choice([0,0,1,1,2,3,4]) if kind is None else kind]
    ob=link(template.name,template.data,(x,y,z))
    ob.rotation_euler[2]=U(0,tau)
    ob.scale=(scale,scale,scale*U(.884,1.136))

def grove():
    collection('06 · Garden trees')
    for i in range(5):
        proto=make_tree(i<2,i==4)
        proto.location=(26+i*9,247,0)
        templates.append(proto)
    for j in range(28):
        tree(-182+j*12.9+U(-2,2),U(186,201),0,U(.8,1.622))
    for j in range(10):
        tree(165,U(-91,175),0,U(.93,1.43))
    for j in range(58):
        s=choice([-1,1])
        tree(s*U(59.9,62.5),U(-79,179) if s==1 else U(-79,49),0,U(.74,1.454))
    for x,y in [(-72,21),(-78,53),(-129,45),(-114,20),(44,66),(-45,81),(-31,174),(30,168)]:
        tree(x,y,0,1.39)


def beyond_walls():
    """Reduce the open strip under the Inwangsan skyline. Only distant masses."""
    collection('12 · Western boundary')
    for x in [-217,-256]:
        for y in range(-48,211,38):
            wing(x,y,24.54,9.81,U(3.818,5.316))
        wing(x-16.4,78,226,4.47,3.19,True)
    for i in range(12):
        box(-281,-162+i*31,2.01,1.45,31,4.557,'9c8c75','stone')
        box(-281,-162+i*31,4.37,2.01,31,.417,clay,'tile')
    flush('Wall and galleries')
    for i in range(13):
        tree(U(-267,-233),-20+i*19.1,-.8,U(.94,1.752),choice([0,1,2]))

    # Irregular silhouettes screen the outer wall. Far clumps use one batched mesh.
    fringe=Random(101)
    for i in range(116):
        w=i<58
        x,y=(-274+U(-2,6),-105+5.7*i) if w else (-246+7.3*(i-58),202+U(-5,6))
        h=U(5.2,12.8)
        rod((x,y,-1),(x+.31,y,h*.89),.345,'533932','wood',6,.137)
        tint=choice(['495125','263e29','583c23','524724','26372c'])
        for j in range(13):
            a=2.41*j
            r=U(2.2,4.67)*(1-j*.048)
            cx,cy,cz=x+r*cos(a),y+r*sin(a),h*(.44+j*.042)+U(-.5,.52)
            rx,ry,rz=U(1.57,3.49),U(1.5,3.7),U(.8,2.46)
            c=shade(tint,U(.63,1.23))
            # Broken sprays prevent a row of polygonal spheres against the hills.
            # A few tilted clusters share one opaque material and one draw batch.
            for k in range(18):
                angle=2.4*k
                radius=fringe.uniform(.3,1)
                px=cx+rx*cos(angle)*radius
                py=cy+ry*sin(angle)*radius
                pz=cz+rz*fringe.uniform(-.72,.91)
                u=fringe.uniform(.13,.355)
                slope=fringe.uniform(-.25,.25)
                face([(px-rx*u,py,pz+rz*slope),(px,py-ry*u,pz-rz*.19),
                      (px+rx*u,py,pz-rz*slope),(px,py+ry*u,pz+rz*.20)],
                     shade(c,fringe.uniform(.59,1.54)),'leaf')
    flush('Trees at the perimeter')

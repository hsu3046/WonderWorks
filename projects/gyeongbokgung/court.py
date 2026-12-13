"""Geunjeongjeon. Origin at the crossing of the hall's column axes."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from timber import *

# Pixel ratios read from B004580 / B004543. Scale anchored to a 30 m facade.
X=[(u-394.5)*30/401 for u in [194,264,349,440,525,595]]
Y=[(439-u)*30/401 for u in [579,509,462,416,369,299]]
Z=3.48
GATE=-88.65
marks=[-40.42-i*2.72 for i in range(12)]

def rail(a,b,z,space=1.24,carved=False):
    length=hypot(a[0]-b[0],a[1]-b[1])
    n=max(1,round(length/space))
    angle=atan2(b[1]-a[1],b[0]-a[0])
    points=list(zip(grid(a[0],b[0],n),grid(a[1],b[1],n)))
    for t,r in [(.15,.102),(.79,.085)]:
        rod((*a,z+t),(*b,z+t),r,rock,'stone',8)
    for i,(x,y) in enumerate(points):
        if i==0 or i==n or (carved and i%9==0):
            box(x,y,z+.44,.324,.324,.91,rock,'stone')
            box(x,y,z+.9,.4,.4,.093,rock,'stone')
            if carved:
                oval(x,y,z+1.116,.208,.167,.205,rock)
                oval(x+.118*cos(angle),y+.118*sin(angle),z+1.309,.168,.144,.165,'aea899')
                for s in [-1,1]:
                    oval(x+.118*cos(angle)-s*.113*sin(angle),y+.118*sin(angle)+s*.113*cos(angle),
                         z+1.44,.052,.052,.078,rock,n=5,k=3)
        else:
            lathe(x,y,z,[(.13,.156),(.19,.177),(.25,.112),(.44,.069),(.63,.17),(.7,.167),(.74,.103)],shade(rock,U(.84,1.08)),'stone',8)
    for (x,y),(u,v) in zip(points,points[1:]):
        rod((x,y,z+.063),(u,v,z+.063),.118,rock,'stone',4)

def stairs(x,y,z,rise,width,run,n=8,side=0,relief=False):
    # side=0 south, 2 north, 1 east, -1 west
    def to(u,t,h):
        if side==2:return (x-u,y+t,z+h)
        if side==0:return (x+u,y-t,z+h)
        return (x+side*t,y+side*u,z+h)
    for j in range(n):
        h=rise*(1-j/n)
        w,d=width,run/n
        if abs(side)==1:w,d=d,w
        box(*to(0,run*(j+.5)/n,h/2),w,d,h,shade(rock,U(.91,1.12)),'stone')
    for offset in [-width/2,width/2]+([-1.15,1.15] if relief else []):
        rod(to(offset,0,rise+.135),to(offset,run,.185),.185,rock,'stone',8)
        if abs(offset)==width/2:
            rod(to(offset,0,rise+.46),to(offset,run,.485),.129,rock,'stone',10)
            for t,h in [(0,rise),(run,0)]:
                lathe(*to(offset,t,h),[(0,.298),(.6,.21),(.7,.265),(.845,.12)],rock)
                oval(*to(offset,t+.12,h+.745),.188,.188,.22,rock)
    if relief:
        def q(u,v,dh=.16):return to(u,v*run,rise*(1-v)+dh)
        face([q(-1.145,1),q(1.145,1),q(1.145,0),q(-1.145,0)],'b2a68e','stone')
        # Twin birds and cloud scrolls in low relief on the central dapdo.
        for sign in [-1,1]:
            for i in range(8):
                path=[q(sign*(.12+.71*t+.09*sin(t*pi*2+i*.18)),.25+i*.048+.19*sin(t*pi),.198)
                      for t in grid(0,1,9)]
                ridge(path,.022,cream,'stone',6)
            oval(*q(sign*.2,.25,.21),.138,.14,.087,cream)
            for i in range(5):
                path=[q(sign*(.13+i*.19+.07*cos(t)),.82+.049*sin(t),.19) for t in grid(0,5.56,10)]
                ridge(path,.018,ivory,'stone',6)

def stonefield():
    # Larger individual rough-hewn slabs with chipped corners and irregular width.
    box(0,-25,-.225,105,129,.405,'766d56','stone')
    y=-85.4
    while y<36:
        h=U(.85,1.37)
        x=-50.25
        while x<50.25:
            w=U(.81,1.6)
            if not (-24<x<24 and -32<y<20):
                g=U(.005,.017)
                a,b=x+g,y+g
                v,u=x+w-g,y+h-g
                cut=U(.018,.083)
                poly=[(a,b+cut),(a+cut,b),(v-cut,b),(v,b+cut),(v,u-cut),(v-cut,u),(a+cut,u),(a,u-cut)]
                top=U(-.012,.014)
                tint=shade(choice(['b0a994','b0a18c','b9b3a7','a69f8f','b8ae9b']),U(.85,1.12))
                face([(i,j,top) for i,j in poly],tint,'stone')
                for k,(i,j) in enumerate(poly):
                    l,m=poly[k-1]
                    face([(l,m,-.034),(i,j,-.034),(i,j,top),(l,m,top)],tint,'stone')
            x+=w
        y+=h
    for i in range(41):
        y=-84.6+1.19*i
        for j in range(-3,4):
            h=.179 if abs(j)<2 else .097
            box(j*1.026,y,h/2,1.013,1.177,h,shade(rock,U(.81,1.18)),'stone')
    for sign in [-1,1]:
        for i,y in enumerate(marks):
            x=sign*(9.35+(.55 if i<=5 else 0))
            box(x,y,.149,.77,.6,.292,'a79e8d','stone')
            box(x,y,.641,.435,.246,.729,rock,'stone')
            panel(x,y-.126,.649,.377,.672,RANK[i])
            rod((x-.151,y,.991),(x+.151,y,.991),.126,rock,'stone',12)
            for s in [-1,1]:oval(x+s*.149,y,.978,.072,.122,.11,rock,n=6,k=4)
        for y in [-68,-54,-39]:
            for x in [14,27,40]:
                pts=[(sign*x,y+.11*sin(a),.067+.11*cos(a)) for a in grid(0,tau,16)]
                ridge(pts,.024,ink,'bronze',6)
    flush('Court, triple path and 24 rank stones')

def terrace(level,x,south,north,base,top):
    cy=(south+north)*.5
    depth=north-south
    height=top-base
    box(0,cy,(base+top)/2,2*x-.18,depth-.18,height-.1,'877b69','stone')
    for i in range(3):
        h=height/3
        for side in [-1,1]:
            for a,b in zip(grid(-x,x,30),grid(-x,x,30)[1:]):
                box((a+b)/2,cy+side*(depth/2-.137),base+h*(i+.5),b-a-.014,.264,h-.011,shade(rock,U(.77,1.06)),'stone')
            for a,b in zip(grid(south,north,29),grid(south,north,29)[1:]):
                box(side*(x-.136),(a+b)/2,base+h*(i+.5),.266,b-a-.014,h-.011,shade(rock,U(.77,1.06)),'stone')
    for y in (south,north):
        box(0,y,top-.121,x*2+.25,.54,.201,rock,'stone')
    for sign in [-1,1]:
        box(sign*x,cy,top-.121,.54,depth,.201,rock,'stone')
        rail((sign*3.55,south),(sign*x,south),top,carved=True)
        rail((sign*1.45,north),(sign*x,north),top,carved=True)
        for a,b in [(south,-15.73),(-12.65,-1.44),(1.44,north)]:
            rail((sign*x,a),(sign*x,b),top,carved=True)
        for y in [-14.2,0]:
            stairs(sign*x,y,base,height,2.92,2.17,side=sign)
    stairs(0,south,base,height,6.98,3.06,relief=True)
    stairs(0,north,base,height,2.81,2,side=2)
    rows=round(depth/1.08)
    for row in range(rows):
        y=south+(row+.5)*depth/rows
        for a,b in zip(grid(-x,x,37),grid(-x,x,37)[1:]):
            if level==1 and abs(a)<20 and -25<y<16:continue
            if level==2 and abs(a)<15 and abs(y)<10:continue
            box((a+b)/2,y,top-.031,b-a-.014,depth/rows-.012,.063,shade(rock,U(.84,1.14)),'stone')
    flush('Terrace '+str(level)+' · Rails and reliefs')

def incense():
    for sign in [-1,1]:
        x=sign*6.42
        y=-15.43
        lathe(x,y,3,[(0,.74),(.19,.727),(.251,.63)],rock)
        lathe(x,y,3.24,[(0,.46),(.14,.48),(.19,.29),(.4,.22),(.49,.39),(.61,.42),
              (.87,.53),(1.01,.49),(1.11,.587),(1.19,.59),(1.22,.48),(1.5,.34),(1.58,.13),(1.72,.08)],'504434','bronze',24)
        for dz in [.17,.49,1.1,1.22]:
            post(x,y,3.24+dz,3.27+dz,.496 if dz<1 else .6,'a08a5e','bronze',24)
        for i in range(12):
            a=i*tau/12
            oval(x+.425*cos(a),y+.425*sin(a),4.575,.053,.052,.065,ink,'bronze',7,4)
        for a in [-1,1]:
            ridge([(x+.45*a,y,4.03),(x+.69*a,y,4.22),(x+.684*a,y,4.71),(x+.538*a,y,4.722),(x+.523*a,y,4.408)],.049,'776047','bronze')
        oval(x,y,5.05,.151,.15,.17,'514431','bronze')
        lathe(sign*17.8,-14.11,3,[(0,.68),(.19,.81),(.44,.94),(.56,1),(.63,.956),(.5,.84)],'463c31','bronze',24)
    flush('Bronze burners and basins')


def ceiling(x,y,z,w,d,unit=.61,col=0):
    nx,ny=round(w/unit),round(d/unit)
    for i in range(nx):
        for j in range(ny):
            a,b=x-w/2+i*w/nx,y-d/2+j*d/ny
            face([(a,b,z),(a,b+d/ny,z),(a+w/nx,b+d/ny,z),(a+w/nx,b,z)],lime,'enamel',COFFER if z>15 else LOTUS)
    for a in grid(x-w/2,x+w/2,nx):
        box(a,y,z-.025,.049,d,.063,mal)
    for b in grid(y-d/2,y+d/2,ny):
        box(x,b,z-.028,w,.049,.073,red)

def vault():
    ceiling(0,0,17.93,20.19,14.24,.65)
    for x in [-9.825,-3.4,3.4,9.825]:
        band(x,0,17.55,14.33,.48,.69,2,True)
    for y in [-7,-3.7,3.7,7]:
        band(0,y,17.54,19.64,.41,.72)
    for i in range(4):
        z=17.47-i*.206
        s=3.06+i*.161
        for sign in [-1,1]:
            band(0,sign*s,z,s*2+.18,.23,.222,i%3)
            band(sign*s,0,z,s*2,.233,.222,i%3,True)
    # Narrow painted ribs and corner bosses below the recessed crane panels.
    for i,a in enumerate(grid(-10.095,10.095,31)):
        box(a,0,17.869,.017,14.24,.014,cream)
        for j,b in enumerate(grid(-7.12,7.12,22)):
            if abs(a)<3.52 and abs(b)<3.52:continue
            box(a,b,17.853,.117,.117,.038,mal)
            face([(a-.055,b-.055,17.831),(a-.055,b+.055,17.831),
                  (a+.055,b+.055,17.831),(a+.055,b-.055,17.831)],ivory,'enamel',LOTUS)
    for b in grid(-7.12,7.12,22):
        box(0,b,17.857,20.19,.016,.014,gilt)
    flush('Painted coffers')
    from canopy import dragons
    dragons()

def hall():
    collection('02 · Geunjeongjeon Hall (근정전)')
    box(0,0,3.223,34.07,25.03,.447,'9f947f','stone')
    stairs(0,-12.51,3,.45,6.91,1.006,3)
    for x in grid(-14.75,14.75,59):
        for y in grid(-10.225,10.225,41):
            box(x,y,Z-.024,.493,.491,.044,shade('514138',U(.757,1.24)),'floor')
    for s in [-1,1]:
        for i in range(4):
            box(s*3.7,-6.1+2.08*i,Z+.143,.54,.92,.247,dark)
            box(s*3.7,-6.1+2.08*i,Z+.285,.59,.99,.091,'683e2d')
    box(0,0,Z-.071,30.043,20.937,.038,'aa9080','stone')
    flush('Floor and plinth')
    for i,x in enumerate(X):
        for j,y in enumerate(Y):
            if i in [0,5] or j in [0,5]:
                pillar(x,y,Z,4.56,.365)
            elif i in [1,4] or j in [1,4]:
                pillar(x,y,Z,12.13,.4)
                for h in (4.56,7.81):
                    post(x,y,Z+h,Z+h+.12,.412,dark,'bronze',24)
                if i in [1,4] and j in [1,4]:
                    pillar(1.388*x,1.284*y,Z,5.63,.38)
    doorwall(0,0,Z,4.519,X,Y)
    flush('Lower posts')
    brackets(0,0,7.965,X,Y,1.284)
    flush('Bracket sets')
    roof('Geunjeongjeon (근정전) lower roof',0,0,9.42,19.97,15.23,3.042,lift=.96,skirt=(12.23,8.129),fig=5)
    xs=[-12.43,-8.13,-2.91,2.91,8.13,12.43]
    ys=[-8.46,-5.17,-1.76,1.76,5.17,8.46]
    for x in xs:
        for y in ys:
            if abs(x)>12 or abs(y)>8:pillar(x,y,11.91,3.025,.278)
    doorwall(0,0,12.04,2.85,xs,ys,True)
    brackets(0,0,14.84,xs,ys,1.331)
    plaque(0,-9.27,14.647,4.07,0)
    flush('Upper windows and plaque')
    roof('Geunjeongjeon (근정전) upper roof',0,0,16.33,17.54,13.24,8.42,9.774,lift=1.26)
    collection('03 · Geunjeongjeon (근정전) interior')
    for s in [-1,1]:
        ceiling(12.491*s,0,9.757,5.58,20.91)
        if s<0:
            ceiling(0,-8.734,9.757,19.63,3.92)
        else:
            # Interrupt the low side ceiling at the raised throne canopy.
            for sign in (-1,1):
                ceiling(sign*6.33,8.734,9.757,6.97,3.92)
            ceiling(0,9.674,9.757,5.69,2.04)
    for j,h in enumerate([8.192,8.667,9.251,9.74,10.339,11.07,14.686,15.397,16.095,16.752]):
        for s in [-1,1]:
            for side in [False,True]:
                row=Y[1:5] if side else X[1:5]
                for u,v in zip(row,row[1:]):
                    if not side and s==1 and u<0<v and j<6:continue
                    x,y=(s*9.78,(u+v)/2) if side else ((u+v)/2,s*6.99)
                    band(x,y,h,v-u,.531,.435,j%3,side)
                    if j in [0,1,2,6,7,8,9]:
                        for t in grid(u,v,round((v-u)/.664)):
                            a,b=(x,t) if side else (t,y)
                            box(a,b,h-.192,.643,.601,.237,choice([mint,red,mal]))
                            box(a,b,h+.075,.448,.45,.421,cream,'enamel',LOTUS)
        if j in [3,6]:
            for x in X[1:5]:band(x,0,h,21.038,.406,.635,1,True)
    for s in [-1,1]:
        for y in [-6.905,6.882]:
            x=9.7*s
            post(x,y,7.57,10,.039,ink)
            post(x,y,6.51,7.86,.438,ivory,'lamp',8)
            for z in [6.464,7.88]:
                post(x,y,z,z+.1,.512,dark,'wood',8)
            for a in grid(0,tau,8)[:-1]:
                post(x+.435*cos(a),y+.435*sin(a),6.52,7.91,.027,ink)
    flush('Interior beams')
    from interior import dais,corbels,carved_trim,vault_trim
    dais(Z)
    corbels()
    carved_trim(Z)
    vault()
    vault_trim()
    # A smaller pair above the seat, set in a stepped recess after B004613.
    from canopy import canopy_relief
    canopy_relief()
    for i in range(6):
        w=2.028+.109*i
        for a in [-1,1]:
            band(0,6.11+a*w,10.258-.057*i,w*2,.128,.096,i%3)
            band(a*w,6.11,10.258-.057*i,w*2,.128,.096,i%3,True)
    flush('Canopy border')


def colonnade(a,b,v,side=False,outer=1):
    n=round((b-a)/3.07)
    nodes=grid(a,b,n)
    def pt(u,k):
        return (v+k*outer,u) if side else (u,v+k*outer)
    def block(u,k,z,w,d,h,c,m='wood',tex=None):
        box(*pt(u,k),z,d if side else w,w if side else d,h,c,m,tex)
    u=(a+b)/2
    block(u,0,.176,b-a,6.8,.35,rock,'stone')
    block(u,3,1.906,b-a,.24,3.202,'af8d69','stone')
    for x in nodes:
        for offset in [-3,0,3]:
            post(*pt(x,offset),.32,3.626,.172,red)
            block(x,offset,3.41,.56,.471,.31,mint)
        block(x,0,3.743,.226,7.723,.178,mal)
    for l,r in zip(nodes,nodes[1:]):
        for s in [-1,1]:
            block((l+r)/2,3*s,3.726,r-l,.302,.452,lime,'paint',BAND[0])
            block((l+r)/2,4*s,4.073,r-l,.274,.217,red)
    for k in [-1,1]:
        for i in range(3):
            a1=4.186*(1-i/3)
            b1=4.186*(1-(i+1)/3)
            z0=4.233+1.481*(i/3)**1.55
            z1=4.233+1.481*((i+1)/3)**1.55
            face([(*pt(a,k*a1),z0),(*pt(b,k*a1),z0),(*pt(b,k*b1),z1),(*pt(a,k*b1),z1)],clay,'tile')
            for t in grid(a,b,n*10):
                rod((*pt(t,k*a1),z0),(*pt(t,k*b1),z1),.076,'555355','tile',5,caps=False)
    rod((*pt(a,0),5.78),(*pt(b,0),5.78),.158,'97927e','tile')

def gates():
    collection('01 · Geunjeongmun Gate (근정문)')
    for s in [-1,1]:
        colonnade(-91.7,42.21,s*53.1,True,s)
        a,b=sorted([7.26*s,50.11*s])
        colonnade(a,b,GATE,outer=-1)
        a,b=sorted([4.54*s,50.11*s])
        colonnade(a,b,39.02)
    flush('Double galleries')
    for rear in [False,True]:
        x1=7.26 if not rear else 4.54
        y=GATE if not rear else 39.02
        w=x1/3
        a=[-x1,-w,w,x1]
        b=[-3.57,0,3.57] if not rear else [-2.73,0,2.73]
        name='Sajeongmun (사정문)' if rear else 'Geunjeongmun (근정문)'
        box(0,y,.394,2*x1+2.386,10.01,.824,rock,'stone')
        for s in [-1,1]:
            stairs(0,y+5*s,0,.799,2*x1+2.3,1.36,5,side=2 if s>0 else 0)
        for x in a:
            for j in b:pillar(x,y+j,.812,4.279,.335)
        for v in [-1,1]:
            for i in range(6):
                x=v*(w-.4)
                box(x,y+1.22+i*.29,2.645,.143,.304,3.64,'8c3324')
                for z in [1.23,2.37,3.58,4.14]:
                    oval(x-v*.081,y+1.248+.29*i,z,.037,.055,.055,'a48d68','bronze',7,4)
        brackets(0,y,5.06,a,b,1.02)
        ceiling(0,y,5.59,2*x1,2*b[-1])
        if rear:
            plaque(0,y-3.05,5.317,2.21,3)
            flush(name)
            roof(name,0,y,6.493,6.845,4.88,3.291,lift=.58,fig=3,detail=False)
        else:
            roof(name+' lower level',0,y,6.54,10.79,7.112,2.184,lift=.697,skirt=(5.696,2.313),fig=5)
            ux=[-5.693,-1.943,1.943,5.693]
            uy=[-2.331,0,2.331]
            doorwall(0,y,8.51,2.623,ux,uy,True)
            for i in ux:
                for j in uy:
                    if abs(j)>1 or abs(i)>5:pillar(i,y+j,8.21,2.984,.267)
            brackets(0,y,11.12,ux,uy,.989)
            plaque(0,y-2.876,11.17,3.179,1)
            flush(name+' upper level')
            roof(name+' upper level',0,y,12.528,9.183,5.944,3.604,lift=.83,fig=7)

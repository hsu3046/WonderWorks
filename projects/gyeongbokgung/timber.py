"""Tiled hip, hip-and-gable and skirt roofs, eaves and bracket work."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from studio import *

def ridge(points,r,c,m='tile',sides=8):
    for a,b in zip(points,points[1:]):
        rod(a,b,r,c,m,sides,caps=False)

def beast(p,scale,sign):
    x,y,z=p
    s=scale
    oval(x,y,z+s*.15,.115*s,.11*s,.18*s,'353331','tile',7,4)
    oval(x,y-.065*s*sign,z+s*.34,.104*s,.121*s,.11*s,'44423d','tile',7,4)
    rod((x,y,z+s*.19),(x,y+.23*s*sign,z+s*.34),s*.054,'4c4842','tile',6,.025*s)

def roof(name,x,y,z,a,b,h,g=0,lift=1.12,skirt=None,fig=7,detail=True):
    """Half spans a/b; g is the half ridge at the gable. z is the centre drip height."""
    count=13 if detail else 5
    if skirt:
        aw,bw=skirt
        end=1
    else:
        aw,bw=(g or max(.08,a-b)),0
        end=.46 if g else 1
    def surface(t,side,sg,u):
        rx=a-(a-aw)*min(t/end,1)
        ry=b-(b-bw)*t
        xx,yy=(sg*rx,u*ry) if side else (u*rx,sg*ry)
        # A circular-looking an‑heori line and raised corners on the same warped surface.
        lx,ly=abs(xx)/a,abs(yy)/b
        bulge=lift*(.21*lx**3+.21*ly**3+1.01*(lx*ly)**4)
        if g:bulge+=lift*.54*(abs(xx)/a)**3*t+lift*.43*(xx/g)**2*max(t-.65,0)**2
        return (x+xx,y+yy,z+h*(.36*t+.64*t*t)+bulge)
    for side in (False,True):
        stop=end if side else 1
        length=b if side else a
        n=max(14,round(2*length/(.295 if detail else .49)))
        ts=sorted(set(grid(0,stop,count)+[end]))
        for sg in (-1,1):
            def pos(t,u,dz=0):
                px,py,pz=surface(t,side,sg,u)
                return (px,py,pz+dz)
            for i in range(n):
                u,v=-1+2*i/n,-1+2*(i+1)/n
                q=shade('35383c',U(.82,1.21))
                for l,r in zip(ts,ts[1:]):
                    quad=[pos(l,u),pos(l,v),pos(r,v),pos(r,u)]
                    if (not side and sg>0) or (side and sg<0):quad.reverse()
                    face(quad,q,'tile')
                    if l==0 or detail:
                        face([(xx,yy,zz-.21) for xx,yy,zz in quad[::-1]],mal)
                # Convex roll tile over each joint, with separated end-cap at the eave.
                points=[pos(t,u,.01) for t in ts]
                if detail:
                    ridge(points,.078,shade('555658',U(.82,1.24)),'tile',7)
                elif i%2==0:ridge(points,.082,'494840','tile',4)
                e0,e1=pos(0,u),pos(0,v)
                face([e0,e1,pos(0,v,-.22),pos(0,u,-.22)],'3f403d','tile')
                for j,(dz1,dz2,color) in enumerate([(-.22,-.32,red),(-.32,-.41,mal),(-.41,-.47,cream)]):
                    face([pos(0,u,dz2),pos(0,v,dz2),pos(0,v,dz1),pos(0,u,dz1)],color)
                if detail:
                    dx,dy=(.12*sg,0) if side else (0,.12*sg)
                    rod(e0,(e0[0]+dx,e0[1]+dy,e0[2]-.022),.098,'777368','tile',10)
                    # Exposed rafter ends with painted flowers.
                    off=.5*(u+v)
                    p=pos(0,off,-.512)
                    t=min(.79,2.9/(b-bw))
                    if side:t=min(stop,2.9*end/(a-aw))
                    rod(p,pos(t,off,-.57),.105,mint,'wood',8)
                    ex,ey,ez=p
                    panel(ex+dx*.32,ey+dy*.32,ez,.175,.175,FLOW,vertical=side)
            if not side:
                for sign in [-1,1]:
                    hip=[pos(t,sign,.15) for t in grid(0,end,14)]
                    ridge(hip,.181 if detail else .13,'a9a396')
                    ridge([(xx,yy,zz+.138) for xx,yy,zz in hip],.092,'494640')
                    if detail:
                        for i in range(fig):
                            xx,yy,zz=pos(.032+i*.035,sign,.34)
                            beast((xx,yy,zz),1.39 if i==fig-1 else 1,sg)
                        if g:
                            seq=[pos(t,sign,.16) for t in grid(end,1,10)]
                            ridge(seq,.201,'cdc5ae')
                            ridge([(xx,yy,zz+.17) for xx,yy,zz in seq],.08,clay)
    if not skirt:
        half=g if g else max(.08,a-b)
        # An u-jingak roof also finishes on a short longitudinal ridge.
        if g:
            for sign in (-1,1):
                xx=x+sign*(g-.32)
                for sy in [-1,1]:
                    for i in range(18):
                        t0,t1=end+(1-end)*i/18,end+(1-end)*(i+1)/18
                        p0=surface(t0,False,sy,sign)
                        p1=surface(t1,False,sy,sign)
                        bottom=surface(end,True,sign,0)[2]-.37
                        face([(xx,p0[1],bottom),(xx,p1[1],bottom),(xx,p1[1],p1[2]),(xx,p0[1],p0[2])],red)
                        box(xx+sign*.034,p1[1],(p1[2]+bottom)/2,.075,.105,p1[2]-bottom,dark)
        cap=[(px,y,z+h+.17+.52*(abs(px-x)/half)**3) for px in grid(x-half,x+half,28)]
        for dz,r,color in [(0,.28,'cfc5ac'),(.24,.148,'bdb7a5'),(.35,.091,'514e49')]:
            ridge([(xx,yy,zz+dz) for xx,yy,zz in cap],r,color)
        for sg in (-1,1):
            px=x+sg*half
            for i in range(4):
                box(px+.046*sg*i,y,z+h+.72+.16*i,.66-.091*i,.63-.086*i,.2,'585448','tile')
            if detail:beast((px-.22*sg,y,z+h+1.14),1.85,1)
    flush(name+' · Tiles and end caps')

def band(x,y,z,length,width,height,i=0,side=False):
    if side:box(x,y,z,width,length,height,lime,'enamel',LINING[i])
    else:box(x,y,z,length,width,height,lime,'enamel',LINING[i])

def brackets(cx,cy,z,xs,ys,depth=1.,spacing=1.43):
    for side in [False,True]:
        row=ys if side else xs
        edge=xs[-1] if side else ys[-1]
        for sign in (-1,1):
            def center(u,q):
                return (cx+sign*(edge+q),cy+u) if side else (cx+u,cy+sign*(edge+q))
            for a,b in zip(row,row[1:]):
                for j in range(2):
                    band(*center((a+b)/2,.015),z+.28*j,b-a,.43,.285,j,side)
                n=max(2,round((b-a)/spacing))
                for u in grid(a,b,n)[:-1]:
                    for j in range(4):
                        dz=z+.5+j*.215
                        reach=(.47+j*.315)*depth
                        xx,yy=center(u,reach*.45)
                        box(xx,yy,dz,reach+.35 if side else .188,.188 if side else reach+.35,.194,choice([mint,mal,green]))
                        xx,yy=center(u,reach)
                        band(xx,yy,dz+.072,.47+.12*j,.21,.16,j%3,side)
                        xx,yy=center(u,reach+.119)
                        box(xx,yy,dz+.12,.18,.18,.23,red if j%2 else '6b9260')
                        if j==3:panel(*center(u,reach+.22),dz+.105,.171,.191,FLOW,vertical=side)
            for j in range(3):
                span=row[-1]*2+depth*(1+.73*j)
                xx,yy=center(0,(.47+.36*j)*depth)
                box(xx,yy,z+.76+j*.223,.23 if side else span,span if side else .23,.21,[red,mal,mint][j])

def pillar(x,y,z,h,r=.36):
    lathe(x,y,z,[(0,r*1.45),(.135,r*1.43),(.24,r*1.26),(.29,r*1.16)],rock,'stone',16)
    post(x,y,z+.22,z+h,r,shade(red,U(.88,1.115)),'wood',24,r*.945)
    for dz,t,c in [(.28,.07,dark),(h-.52,.16,mal),(h-.37,.04,cream),(h-.27,.11,mint),(h-.14,.075,red)]:
        post(x,y,z+dz,z+dz+t,r*1.023,c,'wood',20)

def doorwall(cx,cy,z,h,xs,ys,upper=False):
    for side in [False,True]:
        row=ys if side else xs
        edge=xs[-1] if side else ys[-1]
        for sign in (-1,1):
            def block(u,dx,dz,w,d,v,c,mat='wood',tex=None):
                a,b=(sign*(edge+dx),u) if side else (u,sign*(edge+dx))
                box(cx+a,cy+b,z+dz,d if side else w,w if side else d,v,c,mat,tex)
            for idx,(a,b) in enumerate(zip(row,row[1:])):
                u,w=(a+b)/2,b-a
                for dz in [.16,h-.91,h-.1]:
                    block(u,0,dz,w,.23,.18,red)
                block(u,0,h-.51,w,.085,.63,lime,'paper',LATTICE[0])
                if not upper and not side and sign<0 and idx==2:
                    for sg in (-1,1):
                        for j in range(3):
                            box(cx+sg*(w/2-.42-.105*j),cy-edge+.48,z+(h-.82)/2,.108,1.04,h-1.09,lime,'paint',LATTICE[0])
                    continue
                # The faces of the doors differ in colour on the outside and inside.
                count=4 if w<6.6 else 6
                low=.6 if not upper else .18
                high=h-1.04
                for i in range(count):
                    width=w/count
                    pos=a+(i+.5)*width
                    block(pos,.004,(low+high)/2,width-.081,.09,high-low,lime,'paint',LATTICE[0])
                    if not cx and not cy and not upper:
                        # Each paper sheet covers a near-square grid. Use only the
                        # inward face to avoid seams and redundant hidden box faces.
                        cols=max(6,round((width-.075)/.118))
                        rows=max(1,round((high-low)/(.118*8)))
                        u,v,r,t=LATTICE[1]
                        crop=(u,v,u+(r-u)*min(cols,16)/16,t)
                        for row_index in range(rows):
                            height=(high-low)/rows
                            center=low+height*(row_index+.5)
                            inside=sign*(edge-.0925)
                            p,q=(inside,pos) if side else (pos,inside)
                            panel(p,q,z+center,width-.075,height,crop,'paper',side)
                        for joint in [low+.74,low+1.54]:
                            block(pos,-.097,joint,width,.033,.035,'513326')
                    else:
                        block(pos,-.07,(low+high)/2,width-.075,.045,high-low,lime,'paper',LATTICE[1])
                    block(pos-width/2,0,h*.426,.092,.22,h-.93,green)
                    for q in [low,high,(high-low)*.77+low]:
                        block(pos,0,q,width,.19,.089,green)
                    if not upper:
                        block(pos,0,.36,width-.085,.12,.36,mal)
                        block(pos,.134,1.53,.18,.045,.076,ink,'bronze')
                        block(pos,-.13,1.53,.13,.04,.06,gilt,'gold')

def plaque(x,y,z,w,i):
    h=w*.34
    box(x,y,z,w+.16,.213,h+.16,'512d1d')
    box(x,y-.117,z,w,.066,h,ink)
    panel(x,y-.157,z,w,h,PANEL[i])
    for sign in (-1,1):
        box(x,y-.17,z+h/2*sign,w+.12,.065,.06,gilt,'gold')

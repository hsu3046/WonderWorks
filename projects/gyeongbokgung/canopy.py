"""Carved dragon pair. Landmarks estimated on B004610, 749 x 1000 px."""
# SPDX-License-Identifier: GPL-3.0-only
from timber import *

def dragons():
    gold='ffd777'
    edge='ffe7a3'
    ruby='9e1828'
    amber='c88739'
    # A dark, stepped recess inside the central coffer.
    box(0,0,17.773,6.23,6.23,.118,'0c2624')
    for j in range(9):
        for s in [-1,1]:
            w=2.73+j*.047
            z=17.67-j*.049
            for x,y in [(0,s*w),(s*w,0)]:
                box(x,y,z,w*2+.08 if y else .073,w*2+.08 if x else .073,.069,
                    ['10332e','1d4e43','153835'][j%3])
    # The jewel has a turned, concentric border.
    for h,r,c in [(17.11,.337,amber),(17.05,.31,gold),(16.99,.261,edge),(16.958,.224,gold)]:
        oval(0,0,h,r,r,.078,c,'gold',40,8)

    for sign in [-1,1]:
        def p(u,v,z):
            # Viewed upward from the throne hall floor, east is screen left.
            return ((370-u)*.0162*sign,(505-v)*.0162*sign,z)
        def lump(x,y,z,w,d,h,c=gold,m='gold',n=14):
            oval(*p(x,y,z),w*.0162,d*.0162,h*.0162,c,m,n,max(4,n//2))
        def stroke(path,z,r,c=gold,m='gold',end=.14,n=8):
            for i,(a,b) in enumerate(zip(path,path[1:])):
                def rad(j):return r*.0162*(1+(end-1)*j/(len(path)-1))
                rod(p(*a,z),p(*b,z),rad(i),c,m,n,rad(i+1))
                if i:lump(*a,z,rad(i)*61,rad(i)*61,rad(i)*61,c,m,n)

        # Polychrome cloud scrolls behind the sculpture, with gilt outlines.
        for j,(u,v,a) in enumerate([(228,405,.05),(258,396,-.76),(295,384,-.44),
               (371,381,.09),(422,378,.54),(466,386,.47),(501,392,.9),(520,414,.96),
               (530,464,1.38),(525,502,-1.1),(523,537,1.41),(314,464,.7),(317,438,.2),
               (336,451,-.72),(408,486,.7),(421,556,-.6),(436,545,.76),(411,529,.59),
               (464,508,.37),(452,484,.85),(487,466,-.58),(281,494,.42)]):
            stroke([(u-9*cos(a),v-9*sin(a)),(u+6*cos(a),v+6*sin(a)),
                (u+11*cos(a)-4*sin(a),v+11*sin(a)+4*cos(a)),
                (u+21*cos(a)-3*sin(a),v+21*sin(a)+3*cos(a))],
                17.61,5.01,edge,end=.038)
            for k in [-1,0,1]:
                x=u+7*k*cos(a)-3*abs(k)*sin(a)
                y=v+7*k*sin(a)+3*abs(k)*cos(a)
                c=['146b69','9b3032','32527f','d78f29'][(j+k)%4]
                h=17.59+.021*k-.006*(j%4)
                lump(x,y,h,6.34,5.84,1.41,edge,'gold',10)
                lump(x,y,h-.012,5.83,5.38,1.51,c,'wood',10)
                stroke([(x+.64*t*cos(t+a),y+.64*t*sin(t+a)) for t in grid(0,7,15)],
                    h-.035,.61,edge,end=1,n=5)
        # Catmull–Rom spine through the positions of the jaw, shoulders, hips and tail.
        pts=[(423,407,16.94,11),(424,428,17.03,11.5),(438,451,17.09,12),
             (474,464,17.22,11.1),(497,487,17.35,10),(494,523,17.21,9.4),
             (482,548,17.09,9),(458,578,17.19,8.4),(433,584,17.33,7.8),
             (410,578,17.38,7),(400,592,17.36,5.3),(415,609,17.28,3.6)]
        path=[pts[0]]+pts+[pts[-1]]
        nodes=[]
        for j in range(len(pts)-1):
            for t in grid(0,1,7)[:-1]:
                x,y,z,r=[.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)
                         for a,b,c,d in zip(*path[j:j+4])]
                nodes.append((x,y,z,r))
        for j,(a,b) in enumerate(zip(nodes,nodes[1:])):
            x,y,z,r=a
            tx,ty=b[0]-x,b[1]-y
            d=max(.001,hypot(tx,ty))
            rod(p(x,y,z),p(*b[:3]),r*.0162,amber,'gold',14,b[3]*.0162)
            # Small, overlapping rows of gilt scales, raised above the core.
            for k in range(-2,3):
                u=x+(k*.342*r*ty+tx*.41*(k%2))/d
                v=y-(k*.342*r*tx-ty*.41*(k%2))/d
                lump(u,v,z-r*.016*(1-(.342*k)**2)**.5,
                    .266*r,.266*r,.158*r,edge if (j+k)%4==0 else gold,'gold',8)
        # Swept ridges of red lacquer on the mane, limbs, spine and tip of the tail.
        for a,b,c,d in [(434,443,467,423),(449,455,492,429),(496,514,523,481),
                        (483,548,512,520),(463,569,482,536),(414,608,452,621),
                        (416,601,443,589),(435,449,466,455)]:
            for k in [-1,0,1]:
                stroke([(a,b+k*3),(.7*a+.3*c,.67*b+.33*d-5+k*5),
                        (.44*a+.56*c,.37*b+.63*d+1+k*4),(c-k*5,d+k*6)],17.095,
                        5.45 if k==0 else 3,ruby,'wood',.025)
        # Two forelimbs and two hindlimbs. Seven separate hooked talons on each foot.
        for x,y,u,v,i,j,h in [(435,448,421,467,382,463,16.987),(465,462,492,434,513,438,17.13),
              (482,551,454,542,437,511,17.0),(471,565,498,554,518,580,17.051)]:
            stroke([(x,y),(u,v),(i,j)],h,5.3,gold,end=.423)
            lump(i,j,h,5,5,4)
            for k in range(7):
                a=tau*k/7+.41
                end=(i+18*cos(a),j+18*sin(a))
                toe=(i+12.5*cos(a-.212),j+12.5*sin(a-.212))
                stroke([(i,j),toe,end],h-.03,2.06,edge,end=.47,n=7)
                rod(p(*end,h-.03),p(end[0]+1,end[1]-1.78,h-.097),.016,gold,'gold',7,.001)
        # Stag horns, swept eyebrows and fine carved cheek hair.
        for k in range(2):
            a=8*k
            stroke([(427+a,410),(439+a,400),(442+a,392),(448+a,381),(450+a,373)],16.923,3.3,edge)
            stroke([(440+a,398),(438+a,390),(441+a,381)],16.923,2.53,gold)
            stroke([(442+a,390),(452+a,387),(456+a,379)],16.915,1.97,edge)
        for k in range(11):
            x=428+k
            y=395+k*3.91
            stroke([(423,409),(x,403+k*2.9),(x+10,y-2),(x+23,y-10),(x+29,y-9)],16.851+.011*k,
                4.02,gold if k%2 else edge,end=.046)
        # Open mouth, extended lower jaw, tongue, teeth and nose around a central pearl.
        lump(420,410,16.91,18.5,17,13,gold,n=24)
        stroke([(416,417),(406,423),(393,439),(384,443),(380,440)],16.83,7.05,gold,end=.39)
        stroke([(410,420),(396,428),(384,438)],16.786,4.9,ruby,'wood',.38)
        stroke([(405,423),(391,430),(384,442),(378,449),(371,450)],16.742,2.47,'ece3d1','wood',.22)
        stroke([(419,413),(405,414),(392,415),(381,410)],16.761,8.71,gold,end=.55,n=12)
        for k in range(7):
            x=387+k*3.64
            rod(p(x,418,16.737),p(x-1.15,422+(3.61 if k in (0,5) else 0),16.72),.021,edge,'gold',8,.003)
        lump(382,411,16.748,7.49,6.21,5.59,gold)
        lump(379,409.5,16.676,2.3,1.81,1.3,'6b351c','bronze')
        lump(417,409,16.713,6.94,6.21,3.32,amber)
        lump(415,409,16.669,5.31,4.71,2.19,'fceac0','gold')
        lump(413,410,16.643,2.64,2.75,1.41,'562618','bronze')
        lump(412,408,16.621,1.1,1,1,edge)
        for k in range(4):
            stroke([(405,407-k),(412,402-k),(425,401-k),(434,395-k),(446,393-2*k)],
                16.676-k*.014,2.45,edge if k%2 else gold)
        for k in range(8):
            stroke([(421,416),(421+k,425+k*.618),(417+k*2,438+k*.87),(424+3*k,449-k*.75)],
                16.744+.011*k,2.75,edge if k%2 else amber,end=.018)
        stroke([(385,407),(372,398),(356,395),(351,400),(352,408),(358,412),(361,409)],16.707,.94,edge,end=.53)
        stroke([(385,413),(367,413),(356,420),(351,431),(355,437),(358,437)],16.694,.94,edge,end=.49)
        stroke([(370,505),(379,508),(395,528),(392,547),(401,565),(398,579)],16.902,6.14,ruby,'wood',.04)
        stroke([(370,505),(378,512),(383,532),(377,545),(380,556)],16.891,4.5,ruby,'wood',.04)
    flush('Seven-clawed dragons (칠조룡)')

def canopy_relief():
    """The oblong, clipped-corner canopy in B004613. Coordinates on the 520 px study."""
    gold, light, shadow = 'e5a438', 'ffdb81', '995625'
    x0,y0=0,6.1
    def at(u,v,h):
        return ((260-u)*.0116, y0+(341-v)*.0087, h)
    corners=[(118,80),(402,80),(448,126),(448,556),(402,602),(118,602),(72,556),(72,126)]
    prism([at(*xy,0)[:2] for xy in reversed(corners)],10.18,10.29,'153a32')
    for k,c in enumerate([gold,mal,red,mint]):
        outline=[at(260+(x-260)*(1-k*.021),341+(y-341)*(1-k*.021),10.143)
                 for x,y in corners]
        ridge(outline+[outline[0]],.024,c,'gold' if not k else 'wood',6)
    for r,h,c in [(.227,9.95,shadow),(.207,9.914,gold),(.164,9.884,light)]:
        oval(x0,y0,h,r,r,.045,c,'gold',20,6)
    # Two different silhouettes coiling horizontally around the pearl.
    for sign in (1,-1):
        def pt(x,y,z):
            return at(260+sign*(x-260),341+sign*(y-341),z)
        def sweep(points,z,r0,r1,c,material='gold'):
            for j,(a,b) in enumerate(zip(points,points[1:])):
                r=lambda i:r0+(r1-r0)*i/(len(points)-1)
                rod(pt(*a,z),pt(*b,z),r(j),c,material,7,r(j+1),False)
        control=[(160,299),(135,276),(151,246),(187,246),(216,255),
                 (245,239),(282,204),(310,215),(332,236),(362,225),
                 (389,209),(416,224),(420,252),(407,286),(415,306),(432,302)]
        if sign<0:
            control=[(122,287),(137,254),(175,228),(204,231),(227,254),
                     (253,240),(270,215),(294,211),(335,237),(378,227),
                     (398,207),(414,188),(411,163),(396,148),(388,168)]
        knots=[control[0]]+control+[control[-1]]
        path=[]
        for j in range(len(control)-1):
            for t in (0,.25,.5,.75):
                path.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+
                             (3*b-a-3*c+d)*t**3) for a,b,c,d in zip(*knots[j:j+4])))
        for j,(a,b) in enumerate(zip(path,path[1:])):
            x,y=a
            r=.131*(1-.79*(j/len(path))**3)
            h=10.013+.043*cos(.28*j)
            rod(pt(x,y,h),pt(*b,10.013+.043*cos(.28*(j+1))),r,gold,'gold',9,r*.985,False)
            for k in (-1,0,1):
                oval(*pt(x,y+5*k,h-r*(1-.11*abs(k))),.041,.033,.012,
                     light if (j+k)%3 else shadow,'gold',6,3)
        for x,y,u,v in [(207,247,235,152),(203,250,288,289),
                        (334,223,353,154),(378,214,361,266)]:
            sweep([(x,y),(x-7,(y+v)/2),(u,v)],9.963,.052,.023,light)
            for k in range(7):
                a=k*tau/7
                sweep([(u,v),(u+11*cos(a),v+12*sin(a)),
                    (u+17*cos(a+.29),v+18*sin(a+.29))],9.931,.018,.003,light)
        x,y=control[0]
        oval(*pt(x,y,9.919),.183,.15,.103,gold,'gold',14,7)
        for k in range(8):
            sweep([(x+6,y-8+k*2),(x+29,y-13+4*k),(x+46,y-39+6*k)],
                  9.836,.023,.002,light)
        sweep([(x+5,y),(x-20,y-5),(x-42,y+1)],9.84,.088,.05,gold)
        sweep([(x+6,y+3),(x-16,y+15),(x-37,y+19)],9.845,.054,.023,light)
        for r,z,c in [(.053,9.802,light),(.026,9.785,ink)]:
            oval(*pt(x-6,y-4,z),r,r,.014,c,'gold',10,4)
        for h in (-1,1):
            sweep([(x,y-8),(x-21,y-17),(x-31,y-28+h*8)],9.82,.026,.003,light)
        # Carved clouds around the rim and inside each loop.
        for k,(a,b) in enumerate([(126,157),(157,122),(198,124),(276,128),(328,118),
                                  (401,148),(107,215),(100,354),(172,360),(313,267),(327,306)]):
            for i in range(3):
                cx=a+(i-1)*11
                cy=b+6*(i%2)
                oval(*pt(cx,cy,10.127),.085,.061,.019,light,'gold',8,3)
                oval(*pt(cx,cy,10.107),.068,.049,.013,
                     ['277367','9d352f','315480'][(k+i)%3],'wood',8,3)
                sweep([(cx+.9*t*cos(t),cy+.9*t*sin(t)) for t in grid(0,6,8)],
                      10.091,.008,.005,light)
    flush('Canopy dragons (당가) · B004613')

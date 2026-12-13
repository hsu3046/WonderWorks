"""Geunjeongjeon (근정전). Woodwork after plates B004607–9 and the current throne."""
# SPDX-License-Identifier: GPL-3.0-only
from timber import *

vermilion='922014'
oxblood='601817'
gold='ffd371'
celadon='54966e'

def dais(z):
    # Three flights, staggered red panels and a green handrail above the platform.
    for level,w,d,h,c in [(.09,6.49,5.42,.18,'ae9570'),(.23,6.28,5.27,.16,red),
        (.72,6.12,5.13,.87,oxblood),(1.17,6.26,5.29,.16,vermilion),(1.286,6.37,5.36,.08,red)]:
        box(0,6.31,z+level,w,d,h,c)
    for i in range(4):
        for j in range(9):
            x=-2.92+j*.72+i%2*.34
            if abs(x)>2.86:continue
            box(x,3.712,z+.397+i*.21,.688,.105,.184,shade(vermilion,1+.068*sin(i+j)))
    for i in range(5):
        for s in [-1,1]:
            box(s*(4.49-i*.29),6.66,z+.13*(i+1),.294,1.56,.26*(i+1),red)
        box(0,2.38+i*.295,z+.13*(i+1),1.91,.309,.26*(i+1),vermilion)
        box(0,2.36+i*.295,z+.26*(i+1),1.945,.332,.055,'a43020')
        for sign in [-1,1]:
            box(sign*.925,2.234+i*.295,z+.26*(i+1),.081,.043,.032,gold,'gold')
    for s in [-1,1]:
        for j in range(7):
            x=(1.017+j*.344)*s
            lathe(x,3.638,z+1.27,[(0,.06),(.125,.049),(.22,.035),(.33,.059),(.426,.043)],red,'wood')
            oval(x,3.638,z+1.734,.051,.051,.067,gold,'gold')
            if j:
                box(x-s*.172,3.646,z+1.45,.317,.056,.068,celadon)
        for level,c in [(1.34,mint),(1.61,mal),(1.666,celadon)]:
            box(s*2.049,3.644,z+level,2.197,.134,.053,c)
        rod((s*.98,2.21,z+.394),(s*.98,3.708,z+1.68),.063,oxblood)
        post(s*.98,2.21,z,z+.44,.066,mint)
        for y in [3.807,8.51]:
            post(s*2.87,y,z+1.31,z+7.34,.129,red,'wood',20)
            for dz in [1.4,1.72,5.54,6.21,6.55]:
                post(s*2.87,y,z+dz,z+dz+.055,.138,gold,'gold')
        for x in [1.45,2.244]:
            lathe(s*x,4.69,z+1.319,[(0,.146),(.09,.173),(.15,.145),(.4,.106),(.47,.075),
                (.54,.097),(.584,.06),(.61,.068)],'9a723f','bronze',14)
            rod((s*x,4.69,z+1.93),(s*x,4.69,z+2.35),.011,gold,'gold')
    # The painted screen is continuous across eight angled leaves.
    box(0,8.69,z+3.655,6.21,.265,4.767,red)
    for i in range(8):
        x=-3.03+i*.7575
        a,b=(8.531,8.381) if i%2==0 else (8.381,8.531)
        face([(x,a,z+1.31),(x+.7575,b,z+1.31),(x+.7575,b,z+5.811),(x,a,z+5.811)],
             lime,'screen',(i/8,0,(i+1)/8,1))
        post(x,a-.013,z+1.31,z+5.81,.009,'a29861','gold')
    flush('Throne dais and Sun, Moon and Five Peaks (일월오봉도)')
    # Narrow painted soffit strips, overlapping brackets and three pendant bays.
    for j in range(11):
        y=3.577-.066*j
        w=5.9+j*.149
        for x in grid(-w*.5,w*.5,32+j):
            box(x,y,z+6.28+.064*j,.151,.294,.085,celadon if j%2 else mint)
            box(x,y-.146,z+6.28+.064*j,.137,.022,.032,'b5ad65')
    for zz,w,y,h,orn in [(7.35,7.74,2.793,.27,1),(7.18,7.56,2.785,.106,2),
                          (7.024,7.482,2.794,.186,1),(6.24,6.259,3.397,.157,2),(5.901,6.24,8.201,.234,3)]:
        band(0,y,z+zz,w,.341,h,orn)
    for row in range(2):
        for side in [0,1]:
            y=3.637 if not side else 8.338
            h=z+5.846+row*.192
            box(0,y,h,6.125,.112,.195,oxblood)
            for j in range(12):
                x=(j-5.5)*.493
                box(x,y-.062,h,.454,.034,.146,'367152')
                box(x,y-.085,h,.29,.019,.066,'92642c','bronze')
    for x in [-2.94,-.98,.98,2.94]:
        post(x,3.606,z+5.144,z+6.31,.065,red,'wood',8)
        for h,c in [(5.14,gold),(5.247,'257752'),(5.336,gold),(5.433,ink)]:
            post(x,3.606,z+h,z+h+.037,.077,c,'gold',8)
        oval(x,3.606,z+5.085,.087,.083,.1,'a32a22')
        panel(x,3.519,z+5.085,.106,.106,LOTUS,'enamel')
    for x in grid(-2.87,2.87,20):
        panel(x,3.547,z+5.718,.261,.135,LOTUS,'enamel')
        for sign in [-1,1]:
            rod((x,3.581,z+5.754),(x+sign*.135,3.581,z+5.591),.033,celadon,'wood',6,.013)
    for side in [-1,1]:
        for i in range(5):
            y=4.473+i*.831
            band(side*2.856,y,z+6.135,.851,.212,.488,1,True)
            post(side*2.856,y,z+5.39,z+6.11,.056,red)
            for level in [5.41,5.51,5.74]:
                post(side*2.856,y,z+level,z+level+.034,.072,mal if level==5.51 else gold,'wood',8)
            oval(side*2.856,y,z+5.32,.085,.08,.109,gilt,'gold')
    flush('Royal canopy (당가) · pendant rails')
    # Cinnabar folding back, gilded crest and the lower seat in front.
    for i in range(7):
        x=(i-3)*.434
        y=6.708-(.325 if abs(i-3)==3 else 0)
        top=3.154+.368*cos((i-3)*.585)
        box(x,y,z+(1.395+top)*.5,.44,.133,top-1.395,'77221c')
        for j in range(5):
            h=(top-1.41)/5
            level=z+1.414+(j+.5)*h
            box(x,y-.083,level,.384,.037,h-.032,'9e221b')
            box(x,y-.104,level,.334,.016,h-.079,'77130e')
            # Fine inset lines catch the light along the lacquered back.
            for side in [-1,1]:
                box(x+side*.157,y-.115,level,.014,.015,h-.065,'b84226')
                box(x,y-.115,level+side*(h-.073)*.5,.324,.015,.014,'b84226')
            oval(x,y-.129,level,.036,.014,.039,gold,'gold',8,4)
        box(x,y-.012,z+top,.441,.163,.053,gold,'gold')
        for k in range(9):
            u=x+(k-4)*.05
            h=top+.092+.058*cos(.716*k)
            oval(u,y-.078,z+h,.058,.047,.051,gold,'gold',8,4)
    for i in range(2):
        box(0,5.568,z+1.382+i*.096,2.291-i*.182,1.581-i*.127,.132,oxblood)
        box(0,5.568,z+1.455+i*.096,2.298-i*.182,1.59-i*.127,.029,gilt,'gold')
    for x in [-.836,.836]:
        for y in [5.176,6.238]:
            lathe(x,y,z+1.53,[(0,.117),(.18,.082),(.37,.097),(.68,.048),(.81,.083),(.92,.055)],red,'wood')
            oval(x,y,z+2.49,.073,.079,.09,gold,'gold')
        box(x,5.71,z+2.385,.114,1.216,.11,'9f2824')
    box(0,6.217,z+2.402,1.938,.193,.857,red)
    panel(0,6.115,z+2.54,1.787,.401,LINING[3],'enamel')
    for h in [2.298,2.754,2.836]:
        box(0,6.204,z+h,1.91,.229,.042,gold,'gold')
    box(0,5.704,z+1.934,1.876,1.327,.171,'692118')
    box(0,5.67,z+2.05,1.604,1.086,.129,'641c1c','cloth')
    box(0,4.689,z+1.434,1.397,.583,.224,red)
    flush('Gilded throne (어좌) and lacquered folding back')

def corbels():
    # Descending stacks from the interior brackets in plates B004607 and B004608.
    for side in [-1,1]:
        for x in [side*(3.46+.994*k) for k in range(7)]:
            for i in range(5):
                z=8.316+.293*i
                length=.631+.328*i
                y=9.968-length*.5
                box(x,y,z,.176,length,.209,'387a5d')
                box(x,y-.5*length,z,.153,.071,.181,lime,'enamel',LOTUS)
                for a in [-1,1]:
                    rod((x,9.916-length,z+.026),(x+a*.353,9.916-length,z+.026),.076,mal,'wood',8)
                    rod((x+a*.34,9.916-length,z+.026),(x+a*.435,9.916-length,z+.154),.077,mint,'wood',8)
                    for s,c in [(0,'efe0be'),(.031,'993832')]:
                        rod((x,9.826-length,z+.025+s),(x+a*.353,9.826-length,z+.025+s),.014,c)
                        rod((x+a*.35,9.826-length,z+.025+s),(x+a*.435,9.826-length,z+.155+s),.014,c)
        # Warm paper lanterns with polygonal cages and decorated borders.
        x,y=side*6.13,1.14
        rod((x,y,8.577),(x,y,9.801),.025,ink,'bronze')
        post(x,y,7.227,8.578,.395,'d8ae7c','lamp',8)
        for h in [7.255,7.448,8.373,8.572]:
            post(x,y,h,h+.043,.432,dark,'bronze',8)
        for i in range(8):
            a=i*pi/4
            post(x+.395*cos(a),y+.395*sin(a),7.17,8.628,.028,dark)
            a2=a+pi/4
            for h in [7.286,8.418]:
                u,v=x+.4*cos(a),y+.4*sin(a)
                r,t=x+.4*cos(a2),y+.4*sin(a2)
                face([(u,v,h),(r,t,h),(r,t,h+.135),(u,v,h+.135)],lime,'enamel',LINING[1])
    flush('Brackets (공포) and suspended lanterns')

def carved_trim(z):
    """Relief on the canopy valance, cinnabar panels and throne, in a single batch."""
    def rosette(x,y,h,r):
        # Raised petals in front elevation. Use planar lobes for the small pierced motifs.
        for k in range(8):
            a=tau*k/8
            dx,dz=cos(a)*r,sin(a)*r
            face([(x,y,h),(x+dx*.57-dz*.24,y-.006,h+dz*.57+dx*.24),
                  (x+dx,y,h+dz),(x+dx*.57+dz*.24,y-.006,h+dz*.57-dx*.24)],
                 gold if k%2 else 'd3973d','gold')
        oval(x,y-.011,h,r*.29,.012,r*.29,'f4c551','gold',8,3)

    def flourish(x,y,h,w,amplitude):
        # Scalloped gold crest with carved tendrils breaking its silhouette.
        for sign in [-1,1]:
            for j in range(2):
                points=[]
                for t in grid(0,1,24):
                    dz=amplitude*((1-t)**2+.09*cos(6*pi*t)+.16*j)
                    points.append((x+sign*t*w,y-.01*j,h+dz))
                ridge(points,.024 if not j else .012,gold,'gold',5)
            for i in range(5):
                t=(i+.46)/5
                center=x+sign*t*w
                height=h+amplitude*((1-t)**2+.23)
                rosette(center,y-.018,height,w*.072)
                curl=[(center+sign*w*.011*t*cos(t),y-.022,
                       height+w*.011*t*sin(t)) for t in grid(0,7.2,17)]
                ridge(curl,.009,'f4b638','gold',5)
        rosette(x,y-.028,h+amplitude*1.22,.123*w)
    flourish(0,6.507,z+3.38,1.071,.319)
    flourish(0,6.063,z+2.844,.922,.151)
    for side in (-1,1):
        flourish(side*.826,5.056,z+2.39,.263,.132)
        for k in range(6):
            x=side*(1.189+.344*k)
            panel(x,3.565,z+1.51,.263,.118,LINING[3],'enamel')
            box(x,3.564,z+1.29,.29,.041,.151,oxblood)
            panel(x,3.541,z+1.29,.238,.093,LINING[1],'enamel')
        for i in range(6):
            dz=1.26-.14*i
            box(side*2.078,3.577,z+dz,2.165,.076,.041,
                ['95231c','681e15','ad3f25'][i%3])
        for j in range(5):
            # Tapered stair rail, carved joints and lacquer mouldings.
            y=2.219+j*.295
            height=.26*(j+1)
            box(side*.944,y,z+height-.115,.073,.078,.264,oxblood)
            box(0,y-.027,z+height-.023,1.853,.042,.036,'621710')
            post(side*.984,y+.066,z+height,z+height+.171,.031,red,'wood',8)
            oval(side*.984,y+.066,z+height+.145,.046,.052,.045,gilt,'gold',8,4)
        # Side braces flank the three openings of the canopy.
        for x in [side*.98,side*2.94]:
            for i in range(4):
                h=z+5.49+.067*i
                box(x,3.53,h,.129+i*.077,.149,.065,mal if i%2 else red)
                panel(x,3.45,h,.123+i*.074,.059,LINING[2],'enamel')
            rosette(x,3.432,z+5.265,.083)
            for h in [5.16,5.37,5.445]:
                post(x,3.606,z+h,z+h+.026,.099,gold,'gold',10)
        # Floral medallions in the small, red-framed panels.
        for j in range(6):
            x=side*(j+.5)*.493
            for row in range(2):
                height=z+5.846+row*.192
                for dx in [-.11,.11]:
                    rosette(x+dx,3.526,height,.056)
                panel(x,3.522,height,.119,.092,LOTUS,'enamel')
        # Splayed petals under the projecting top beam.
        for i in range(8):
            x=side*(i+.5)*.398
            panel(x,3.167,z+6.366,.263,.198,LOTUS,'enamel')
            for j in [-1,1]:
                rod((x,3.142,z+6.47),(x+.166*j,3.142,z+6.28),.018,
                    '932516','wood',5,.032)
    for w,y,h in [(7.62,2.615,7.29),(7.52,2.609,7.08),(6.078,3.213,6.254)]:
        for j in range(14):
            x=(j-6.5)*w/14
            panel(x,y,z+h,w/14,.157,LINING[3 if h>7.15 else 1],'enamel')
        for dz in [-.084,.084]:
            box(0,y,z+h+dz,w,.035,.019,gilt,'gold')
    for i in range(3):
        for j in range(9):
            x=(j-4)*.191
            h=z+1.659+i*.124
            box(x,4.993,h,.183,.077,.118,oxblood)
            box(x,4.942,h,.15,.036,.087,'721915')
            rosette(x,4.917,h,.034)
    for h in (1.573,1.995,2.065):
        box(0,4.943,z+h,1.893,.091,.034,'aa2b1b')
    panel(0,4.389,z+1.438,1.326,.166,LINING[3],'enamel')
    flush('Carved crest, pierced flowers and stair mouldings')


def vault_trim():
    """Recessed borders and painted beam ends around the main coffer, after B004610."""
    for side in (-1,1):
        for swap in (False,True):
            def xyz(u,v,h):
                return (v*side,u,h) if swap else (u,v*side,h)
            for j in range(12):
                u=(j-5.5)*.474
                w=.235
                for i in range(2):
                    v=2.84+i*.354
                    h=17.47-i*.418
                    points=[xyz(u+du,v+dv,h-.059) for du,dv in
                            [(-w,-.09),(-w,.09),(w,.09),(w,-.09)]]
                    if swap==(side>0):points.reverse()
                    face(points,cream,'enamel',LINING[3 if i else 1])
            for j in range(4):
                w=2.66+.098*j
                h=17.59-.106*j
                for i in range(18):
                    a=2*w/18
                    x=-w+i*a
                    face([xyz(x,w,h),xyz(x+a,w,h),xyz(x+a,w+.097,h-.097),
                          xyz(x,w+.097,h-.097)],cream,'enamel',LINING[2])
                rod(xyz(-w,w,h),xyz(w,w,h),.022,gilt if j%2 else mint,
                    'gold' if j%2 else 'wood',6)
            # Repeating recessed squares and narrow pinstripes along each broad beam.
            for i in range(11):
                u=(i-5)*.591
                v=3.54
                face([xyz(u+du,v+dv,16.726) for du,dv in
                     [(-.29,-.103),(-.29,.103),(.29,.103),(.29,-.103)]],
                     ivory,'enamel',LINING[1])
            for v in [3.426,3.667]:
                rod(xyz(-3.65,v,16.719),xyz(3.65,v,16.719),.02,gilt,'gold',6)
    flush('Stepped painted moulding · B004610')

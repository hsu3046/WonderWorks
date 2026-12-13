"""The Gyeonghoeru ensemble. The eastern bridges are sighted as in Lowell's 1884 view."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from court import *
from figures import officer
from landscape import tree,wing

CX,CY=-99.,126.
W,E,S,N=-193.,-65.,69.5,182.5
stonebase=1.27
Bx=grid(-17.2,17.2,7)
By=grid(-14.25,14.25,5)

def embankment(x1,x2,y1,y2,h,rows=3):
    for i in range(rows):
        z=h-(h+.25)*(i+.5)/rows
        d=(h+.25)/rows-.013
        for x in [x1,x2]:
            keys=grid(y1,y2,round((y2-y1)/(1.43+.095*i)))
            for a,b in zip(keys,keys[1:]):
                box(x,(a+b)/2,z,.535,b-a-.013,d,shade(rock,U(.71,1.071) if i<2 else U(.39,.72)),'stone')
        for y in [y1,y2]:
            keys=grid(x1,x2,round((x2-x1)/(1.56+.112*i)))
            for a,b in zip(keys,keys[1:]):
                box((a+b)/2,y,z,b-a-.012,.536,d,shade(rock,U(.76,1.1) if i<2 else U(.38,.697)),'stone')

def garden():
    collection('10 · Gyeonghoeru Pond (경회지)')
    embankment(W,E,S,N,.906)
    for x in (W-4.5,E+4.5):
        box(x,CY,.026,9,130,1.705,'887c58','land')
    for y in (S-4.5,N+4.5):
        box((W+E)/2,y,.024,128,9,1.711,'887c58','land')
    # 128 by 113 metre basin, main island towards the east and two western islets.
    embankment(CX-21,CX+21,CY-26,CY+26,stonebase)
    box(CX,CY,.382,41.91,51.944,1.711,'697138','land')
    box(CX,CY,1.304,36.92,30.49,.21,rock,'stone')
    for y in (CY-26,CY+26):
        rail((CX-21,y),(CX+21,y),stonebase,1.19)
    rail((CX-21,CY-26),(CX-21,CY+26),stonebase,1.19)
    for a,b in [(100,103.32),(106.71,124.12),(127.88,145.28),(148.68,152)]:
        rail((CX+21,a),(CX+21,b),stonebase,1.19)
    flush('Island and embankment')
    for x,y in [(-151,117),(-151,138)]:
        embankment(x-5.964,x+5.964,y-6.422,y+6.422,1.062)
        box(x,y,.293,11.92,12.86,1.574,moss,'land')
        for j in range(8):
            tree(x+U(-4.28,4.28),y+U(-4.35,4.35),1.067,U(.734,1.35),choice([0,1]))
    flush('Western islets')
    for i in range(29):
        tree(U(W+1.2,E-5),N+U(.54,4),.881,U(.685,1.62))
    for j in range(23):
        tree(W-U(.83,5.1),U(S+3,N-5),.88,U(.85,1.693))
    for i in range(17):
        tree(U(W,E),S-U(1.67,5.8),.82,U(.98,1.65))
    for i in range(8200):
        x,y=CX+U(-20.5,20.5),CY+choice([-1,1])*U(15.362,25.323)
        a=U(-.036,.036)
        face([(x-.029,y,1.23),(x+.029,y,1.23),(x+a,y+U(-.1,.1),U(1.25,1.399))],choice(['787c3c','5f671e','928343']),'leaf')
    flush('Grass')
    for y in (N+2.08,S-6.3):
        box(-129,y,2.144,130,.627,2.611,'c4aa85','stone')
        box(-129,y,3.52,130,1.041,.299,clay,'tile')
    for x in (W-6.79,E+1.32):
        for a,b in ([(S-6.3,103.013),(106.987,123.969),(128.04,144.92),(149.005,N+2.08)] if x>W else [(S-6.3,N+2.08)]):
            box(x,(a+b)/2,2.465,.628,b-a,3.22,'b6a484','stone')
            for i in range(9):
                box(x,(a+b)/2,1.158+i*.341,.676,b-a,.031,'877962','stone')
            box(x,(a+b)/2,3.765,.707,b-a,.51,'8c684e','tile')
            box(x,(a+b)/2,4.128,1.223,b-a,.245,clay,'tile')
            for y in grid(a,b,round((b-a)*3.8)):
                rod((x-.639,y,4.136),(x,y,4.398),.078,clay,'tile',6)
                rod((x+.639,y,4.136),(x,y,4.398),.078,clay,'tile',6)
    flush('Walls')
    for i,y in enumerate((105,126,147)):
        width=3.781 if i==1 else 3.413
        for x in [-74.26,-70.764,-67.25]:
            for s in (-1,1):
                box(x,y+s*1.149,.259,.557,.525,1.352,rock,'stone')
            box(x,y,.852,.795,width,.344,rock,'stone')
        for j in range(12):
            box(-77.447+1.121*j,y,1.089,1.112,width,.356,shade(rock,U(.87,1.08)),'stone')
        for s in [-1,1]:
            rail((-78,y+s*width/2),(-64.47,y+s*width/2),1.263,1.056)
            for x in [E+.233,E+2.263]:
                pillar(x,y+s*1.881,1.137,3.197,.199)
            box(E+.397,y+s*1.618,2.53,1.345,.164,2.715,red)
        band(E+1.14,y,4.308,4.443,.448,.404,0,True)
        for s in [-1,1]:
            for t in grid(-2.67,2.67,24):
                rod((E+1.116+s*2.19,y+t,4.675),(E+1.116,y+t,5.526),.134,clay,'tile',8)
            face([(E+1.116+s*2.19,y-2.74,4.675),(E+1.116+s*2.19,y+2.74,4.675),
                  (E+1.116,y+2.74,5.526),(E+1.116,y-2.74,5.526)],clay,'tile')
        rod((E+1.116,y-2.79,5.563),(E+1.116,y+2.79,5.563),.166,'a29b88','tile')
    flush('Three east bridges')
    for i,(x,y,h) in enumerate([(-73.71,105.08,1.267),(-71.95,104.75,1.267),(-68.64,105.41,1.267),(-66.54,104.89,1.267)]):
        officer(x,y,h,1.66+U(-.49,.32),55+i,True)

def pavilion():
    collection('11 · Gyeonghoeru Pavilion (경회루)')
    for i in range(61):
        x=CX+(i-30)*.6
        for j in range(50):
            y=CY+(j-24.5)*.6
            box(x,y,1.438,.593,.593,.057,shade('605a50',U(.7,1.17)),'floor')
    flush('Stone paving')
    for x in Bx:
        for y in By:
            s,t=CX+x,CY+y
            exterior=abs(x)>17.1 or abs(y)>14.2
            box(s,t,1.538,1.009,1.009,.164,rock,'stone')
            if exterior:
                low=[(s+dx*.458,t+dy*.458) for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                high=[(s+dx*.345,t+dy*.345) for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                prism(low,1.596,6.328,shade('cbbca2',U(.91,1.133)),'stone',upper=high)
            else:post(s,t,1.596,6.328,.464,shade('cbbca2',U(.85,1.11)),'stone',32,.365)
            box(s,t,6.34,.865,.867,.265,rock,'stone')
            box(s,t,6.527,.979,.978,.227,red)
    stones=flush('24 square and 24 round piers')
    stones['square']=24;stones['round']=24
    ceiling(CX,CY,6.688,35.597,29.631,.582)
    for x in Bx:band(CX+x,CY,6.515,29.631,.428,.32,0,True)
    for y in By:band(CX,CY+y,6.526,35.597,.431,.357,1)
    box(CX,CY,6.933,35.7,29.87,.499,'653322')
    for k in [1,2]:
        box(CX,CY,7.146+k*.164,34.4-9.808*k,28.5-11.4*k,.257,'77442a')
    for x in Bx:
        for y in By:
            pillar(CX+x,CY+y,7.193,4.73,.283)
    for side in (True,False):
        half=14.25 if side else 17.2
        for sign in [-1,1]:
            def loc(u,v):return (CX+sign*(17.42+v),CY+u) if side else (CX+u,CY+sign*(14.437+v))
            for z,r,c in [(7.256,.125,dark),(7.525,.069,lacquer),(7.91,.082,lacquer),(8.138,.06,red)]:
                rod((*loc(-half,0),z),(*loc(half,0),z),r,c)
            for k,u in enumerate(grid(-half,half,round(half*4.67))):
                post(*loc(u,0),7.198,8.156,.054 if k%3 else .095,lacquer,'wood',8)
                box(*loc(u,0),7.484,.144,.128,.27,red)
    for sign in [-1,1]:
        x=CX+sign*14.77
        for i in range(25):
            box(x,CY-13.919+.292*i,1.601+.229*i,1.971,.315,.176,red)
        for s in [-1,1]:
            for h in (1.487,2.188):
                rod((x+s*.967,CY-14.108,h),(x+s*.967,CY-6.192,h+5.747),.108,red)
            for i in range(13):
                post(x+s*.965,CY-14.118+i*.60,1.468+.434*i,2.228+.434*i,.051,red)
    # The inner raised room, wooden shutters, and open gallery.
    doorwall(CX,CY,7.668,4.061,Bx[2:-2],By[2:-2])
    ceiling(CX,CY,12.67,34.36,28.369,.678,1)
    for x in Bx:band(CX+x,CY,12.105,28.714,.426,.641,2,True)
    for y in By:band(CX,CY+y,12.098,34.55,.481,.721,0)
    brackets(CX,CY,11.901,Bx,By,1.326,1.89)
    plaque(CX,CY-14.925,11.853,4.029,2)
    flush('Upper pavilion')
    roof('Gyeonghoeru (경회루)',CX,CY,13.524,22.518,19.04,8.845,12.76,lift=1.17,fig=11)
    # Real planar reflection probe plus time-varying normal perturbations.
    face([(W,S,0),(E,S,0),(E,N,0),(W,N,0)],'1a3830','water')
    water=flush('Pond ripples')
    # A coplanar two-sided sheet otherwise captures itself in Eevee.
    water.data.materials[0].use_backface_culling=True
    water.hide_probe_plane=True
    probe=bpy.data.lightprobes.new('Reflection plane','PLANE')
    probe.influence_distance=1.14
    probe.clip_start=.108
    mirror=link('Pond mirror',probe,(-129,126,.043))
    mirror.scale=(64,56.5,1)

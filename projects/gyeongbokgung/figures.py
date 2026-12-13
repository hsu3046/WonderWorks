"""Court attendance and the crossing to Gyeonghoeru (경회루)."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from court import *
import bmesh
from mathutils import Matrix

def part(name,parent,origin=(0,0,0)):
    ob=flush(name)
    mesh=bmesh.new()
    mesh.from_mesh(ob.data)
    bmesh.ops.remove_doubles(mesh,verts=list(mesh.verts),dist=.00002)
    for f in mesh.faces:
        f.smooth=len(f.verts)<=4
    mesh.to_mesh(ob.data)
    mesh.free()
    ob.data.transform(Matrix.Translation(-Vector(origin)))
    ob.data.update()
    ob.parent=parent
    ob.location=origin
    return ob

def loft(rings,c,mat):
    prev=None
    for ring in rings:
        if prev:
            for i in range(len(ring)):
                face([prev[i-1],prev[i],ring[i],ring[i-1]],c,mat)
        else:
            face(ring[::-1],c,mat)
        prev=ring
    face(prev,c,mat)

def sections(rows,c,mat,n=16):
    loft([[(a*cos(t),dy+b*sin(t),z) for t in grid(0,tau,n)[:-1]]
          for z,a,b,dy in rows],c,mat)

def drape(c,build,depth,hip,stagger,seed,walking):
    # Narrow gathers fan away from the belt. Each one wanders separately
    # and fades out at a different height. Diagonal tension above the knees.
    rng=Random(seed)
    phases=[(tau*(i+rng.uniform(-.21,.21))/13,rng.uniform(.015,.034),
             rng.uniform(-.46,.47),rng.uniform(.065,.146)) for i in range(13)]
    angles=grid(0,tau,80)[:-1]
    lengths=[.0,.024,.06,.115,.18,.26,.35,.45,.56,.67,.77,.84,.89,.925,.95,.97,.99,1.]
    rows=[]
    for k in lengths:
        ring=[]
        for t in angles:
            x,y=cos(t),sin(t)
            spread=(1-k)**.72
            ridges=0.
            for a,d,b,w in phases:
                dt=t-a-b*spread-.065*sin(5*k+a*3)
                dist=atan2(sin(dt),cos(dt))/w
                ridges+=d*(exp(-dist**2)-.67*exp(-((dist-1.31)/.81)**2))*(.69+.31*sin(6*k+3*a))
            sway=sin(4*t+2*seed+3*k)
            folds=ridges*(.88+.35*spread)+.008*sway+.004*sin(24*t-7*k)+.006*sin(22*k+6*x+seed)*k**2
            folds+=.009*sin(42*k+5*x+seed)*k**5
            width=.177*build+.085*spread+.027*exp(-((k-.76)/.18)**2)
            reach=.127*depth+(.114 if walking else .052)*spread
            z0=(.203 if walking else .127)+.012*sway+.012*x+.012*sin(7*t+seed)
            z=z0+(.989-z0)*k
            ring.append((hip*k+x*(width+folds),y*(reach+folds)+stagger*x*spread-.009*spread,z))
        rows.append(ring)
    loft(rows,c,'robe')
    # The hem turns under and catches less light.
    loft([[(x*.994,y*.99,z-.008) for x,y,z in rows[0]],rows[0]],shade(c,.65),'robe')

def tunic(c,build,depth,lean,seed,badge):
    # Rounded shoulder line with a small roll of cloth above the sash.
    rows=[(.915,.178,.12),(.969,.187,.136),(1.008,.186,.132),(1.031,.209,.151),
          (1.049,.211,.154),(1.067,.201,.145),(1.097,.208,.151),(1.155,.209,.151),
          (1.214,.213,.154),(1.289,.22,.152),(1.348,.223,.143),(1.383,.21,.134),
          (1.412,.181,.121),(1.434,.139,.105),(1.445,.102,.086)]
    rings=[]
    for z,w,d in rows:
        ring=[]
        for t in grid(0,tau,52)[:-1]:
            x,y=cos(t),sin(t)
            angle=t+.18*sin(z*11+seed)+.6*(z-1.26)*x
            pleat=(.006*sin(12*angle+seed)+.003*sin(19*angle))*(.26+.85*abs(x))
            pleat+=.007*sin(69*z+6*x+seed)*exp(-((z-1.094)/.115)**2)
            ring.append(((w*build+pleat)*x,(d*depth+pleat)*y,
                         z+lean*x*(z-.96)-.023*x*x*max(0,(z-1.25)/.2)+.008*sin(4*t+seed)*exp(-((z-1.045)/.064)**2)))
        rings.append(ring)
    loft(rings,c,'robe')
    # Seat both embroidered badges on the curvature of the back and chest.
    for sign in (-1,1):
        def point(u,v):
            x=(u-.5)*.232
            z=1.091+v*.246
            y=depth*(.166-.009*(v-.54)**2-.023*(2*u-1)**2)
            return (x,sign*y,z+.39*x*lean)
        for i in range(8):
            a,b=i/8,(i+1)/8
            face([point(a,0),point(b,0),point(b,1),point(a,1)],'ffffff',badge,
                 (.055+.879*a,.056,.055+.879*b,.955))
    # Dark sash, brass plaques and narrow bound edges.
    for z,w,h,tint in [(.956,.201,.061,'211e1d'),(.957,.204,.006,'514030'),(1.011,.204,.006,'514030')]:
        sections([(z,w*build,.152*depth,0),(z+h,w*build,.152*depth,0)],tint,'robe',32)
    for k in range(15):
        t=k*tau/15
        oval(.201*build*cos(t),.153*depth*sin(t),.985,.014,.013,.014,'ad8955','gold',7,4)
    sections([(1.425,.112,.108,.01),(1.449,.102,.093,.016),(1.473,.082,.078,.018)],
             'd5c9ad','robe',24)
    sections([(1.417,.125,.117,0),(1.437,.117,.11,.008),(1.450,.112,.102,.01)],shade(c,.63),'robe',24)
    post(0,.013,1.42,1.551,.063,'ac7356','cloth')

def sleeve(s,c,build,tilt,pose,seed):
    # Sections run from the dropped shoulder around a bent elbow to the
    # opposite cuff. Loose cloth hangs under the forearm, pulled up at the wrist.
    data=[(.114,.004,1.327,.065,.087,0),(.17,.005,1.318,.104,.096,0),
          (.218,.013,1.298,.119,.083,.06),(.246,.029,1.257,.129,.089,.13),
          (.261,.048,1.207,.141,.094,.24),(.268,.07,1.145,.143,.099,.45),
          (.269,.106,1.085,.152,.101,.72),(.265,.141,1.055,.169,.098,1.03),
          (.246,.189,1.042,.189,.091,1.33),(.222,.216,1.041,.197,.092,1.62),
          (.185,.246,1.045,.194,.088,1.96),(.138,.266,1.057,.191,.087,2.42),
          (.095,.281,1.081,.179,.085,2.74),(.057,.29,1.112,.153,.079,2.95),
          (.035,.293,1.116,.144,.076,3.06)]
    rings=[]
    for i,(x,y,z,h,w,turn) in enumerate(data):
        ring=[]
        for t in grid(0,tau,26)[:-1]:
            fold=.006*sin(6*t+turn*2+seed)+.004*sin(11*t+i*.43)+.008*sin(i*2.3+4*sin(t))
            # Start in a YZ section, turning the seam down and around the arm.
            dx=w*cos(t)+fold*cos(t)
            dz=(h+fold)*sin(t)
            down=sin(min(pi/2,turn*1.9))
            side=dx*sin(turn)-dz*.47*(1-down)*min(1,i*.65)
            ring.append((s*(x*build-side),y+dx*cos(turn),z+dz+tilt*(1-i/14)+pose*(i/14)-.025*max(0,1-abs(i-4)/5)))
        rings.append(ring if s==1 else ring[::-1])
    loft(rings,c,'robe')
    oval(s*.024,.308,1.225+pose,.044,.05,.037,'b07b59','cloth',10,5)

def portrait(skin,hair,seed):
    # Jaw, cheekbones and brow rather than a single rounded head.
    sections([(1.485,.031,.039,.064),(1.503,.055,.067,.044),(1.54,.073,.087,.032),
              (1.572,.08,.094,.027),(1.608,.084,.095,.022),(1.659,.082,.091,.019),
              (1.691,.073,.083,.019),(1.714,.052,.05,.019)],skin,'cloth',20)
    sections([(1.535,.046,.026,-.037),(1.564,.066,.047,-.039),(1.612,.082,.063,-.027),
              (1.662,.09,.086,-.01),(1.696,.087,.085,.01)],hair,'cloth',18)
    oval(0,.119,1.572,.014,.017,.022,skin,'cloth')
    for s in (-1,1):
        oval(.081*s,.022,1.567,.015,.018,.029,skin,'cloth',8,5)
        rod((.014*s,.117,1.611),(.057*s,.097,1.614),.004,hair,'cloth',6)
        oval(.033*s,.114,1.598,.015,.004,.003,'402b21','cloth',7,4)
        rod((0,.119,1.54),(.037*s,.108,1.529),.005,hair,'cloth',6)
    if seed%4:
        sections([(1.431+.009*(seed%5),.009,.015,.104),(1.493,.033,.023,.099),
                  (1.519,.046,.022,.092)],hair,'cloth',12)
    sections([(1.635,.092,.102,.013),(1.654,.108,.114,.012),
              (1.712,.107,.111,.01),(1.742,.098,.103,.009),(1.754,.082,.084,.004)],
             '242428','hat',24)
    sections([(1.717,.096,.083,-.031),(1.78,.091,.077,-.039),(1.814,.081,.068,-.044),
              (1.825,.066,.054,-.046)],'27282b','hat',22)
    sections([(1.651,.11,.115,.012),(1.666,.11,.115,.012)],'131416','hat',24)
    for s in (-1,1):
        rod((s*.073,-.064,1.683),(s*.165,-.124,1.7),.011,'191a1c','hat',7,.018)
        oval(.182*s,-.131,1.707,.063,.011,.026,'202124','hat',10,5)

def boot(parent,sign,stance,offset,ix):
    sections([(0,.05,.127,.056),(.021,.058,.136,.058),(.059,.056,.13,.062),
              (.096,.052,.084,.019),(.143,.051,.058,0),(.193,.056,.06,.005),
              (.265,.065,.067,.02),(.336,.056,.061,.031)],'242124','cloth',12)
    oval(0,.159,.046,.043,.044,.031,'211f21','cloth',10,5)
    ob=part(f'Boot {ix} {sign}',parent)
    ob.location=(sign*stance,offset*sign,0)
    ob.rotation_euler.z=-sign*.097
    return ob

def key(obj,f,*paths):
    for path in paths:obj.keyframe_insert(path,frame=f)

def stride(phase,length):
    # In stance the shoe travels backward exactly as fast as the pelvis
    # travels forward. In swing the heel rises before the toe clears.
    t=phase%1
    swing=max(0,(t-.59)/.41)
    arc=sin(pi*swing)
    forward=length*(.295-t+swing*swing*(3-2*swing))
    pitch=-.23*sin(tau*swing)*arc
    return forward,.081*arc+.035*max(0,-sin(tau*swing))*arc,pitch

def crossing(pivot,skirt,top,head,feet,ix):
    index=ix-55
    period=(37,35,39,36)[index]
    speed=(.632,.586,.645,.61)[index]
    initial=(.24,.69,.03,.41)[index]
    step=speed*period/(24*pivot.scale.z)
    start=pivot.location.copy()
    pivot['Stride frames']=period
    pivot['Speed (m/s)']=speed
    pivot['Phase']=initial
    # Let the shin angle towards the knee while the sole remains planted.
    shins={}
    for s,shoe in feet.items():
        shoe.shape_key_add(name='Neutral')
        for direction in (-1,1):
            sh=shoe.shape_key_add(name=f'Shin {direction}',from_mix=False)
            shins[s,direction]=sh
            for vert in sh.data:
                vert.co.y-=direction*max(0,vert.co.z-.115)*.62
    # Two cloth poses per leg blend with the actual ankle travel.
    skirt.shape_key_add(name='Rest')
    poses={}
    for s in (-1,1):
        for direction in (-1,1):
            pose=skirt.shape_key_add(name=f'Leg {s} reach {direction}')
            poses[s,direction]=pose
            for vert in pose.data:
                x,y,z=vert.co
                influence=max(0,1-(z-.18)/.64)**1.45
                side=.5+.5*max(-1,min(1,s*x/.115))
                push=influence*(.18+.82*side)
                vert.co.y+=direction*push*(.078+.014*sin(17*z+8*x))
                vert.co.z+=.024*push*(.6+direction*y)
                vert.co.x+=s*.021*push*cos(z*10)
    # All keys are evaluated on the 24 fps grid. Offset gait and stride
    # lengths avoid a marching cadence between neighbouring attendants.
    for f in range(889,1033):
        t=(f-889)/period+initial
        a=t*tau
        bob=.016*sin(2*a-1.83)
        sway=.024*sin(a-.22)
        pivot.location.x=start.x-speed*(f-889)/24
        key(pivot,f,'location')
        for s,shoe in feet.items():
            forward,lift,pitch=stride(t+(s<0)*.5,step)
            shoe.location.y=forward
            shoe.location.z=lift
            shoe.rotation_euler.x=pitch
            key(shoe,f,'location','rotation_euler')
            for direction in (-1,1):
                pose=poses[s,direction]
                pose.value=min(1,max(0,direction*forward/(.29*step)))
                key(pose,f,'value')
                shins[s,direction].value=pose.value
                key(shins[s,direction],f,'value')
        skirt.location=(sway*.63,0,bob)
        skirt.rotation_euler.z=.043*cos(a-.73)
        key(skirt,f,'location','rotation_euler')
        top.location=(sway,0,.97+bob)
        top.rotation_euler=((- .067,-.099,-.048,-.082)[index]+.016*cos(2*a),-.039*sin(a),-.081*cos(a-.33))
        head.rotation_euler=(.014*sin(2*a+.8)-(.085,.046,.13,.028)[index],.023*sin(a),.044*cos(a)+.114*sin(t*1.7+ix))
        key(top,f,'location','rotation_euler')
        key(head,f,'rotation_euler')

def officer(x,y,z,yaw,ix,far=False):
    # Keep placement and scenery on the original seeded sequence. Tailoring
    # uses a separate stream so a different fold cannot move a tree.
    height=U(.921,1.034)
    tint=shade(choice(['20353b','213637','1d2b38','1e3937','243936','263741']),U(.71,1.21))
    skin=shade('b77e5b',U(.82,1.13))
    rng=Random(ix*197+253)
    vary=rng.uniform
    build=vary(.875,1.073)
    depth=vary(.86,1.09)
    hip=0 if far else vary(-.033,.033)
    stagger=0 if far else vary(-.058,.058)
    tilt=vary(-.014,.014)
    pose=vary(-.049,.04)
    pivot=link('Official %02d'%(ix+1),None,(x,y,z))
    pivot.rotation_euler.z=pi/2 if far else yaw
    pivot.scale=(height,)*3
    stance=.083 if far else vary(.073,.116)
    feet={s:boot(pivot,s,stance,stagger,ix) for s in (-1,1)}
    drape(tint,build,depth,hip,stagger,ix,far)
    skirt=part('Pleats '+str(ix),pivot)
    tunic(tint,build,depth,tilt*2,ix,'crane' if x>0 or far else 'tiger')
    for s in (-1,1):
        sleeve(s,tint,build,tilt*s,pose+s*.012,ix+s)
    # One slim ceremonial tablet, held between joined cuffs.
    if not far:
        rod((0,.334,1.199+pose),(0,.352,1.376+pose),.015,'d3c8a6','cloth',6)
    top=part('Shoulders and badge '+str(ix),pivot,(0,0,.97))
    portrait(skin,choice_hair(rng),ix)
    head=part('Head and samo '+str(ix),top,(0,.013,1.47))
    head.location.z-=1.001
    head.location.y+=.021
    shift=rand.randrange(-5,6)
    if far:
        # Preserve the original three pairs of pose samples in the scene seed.
        for _ in range(3):
            U(-6,1)
            U(-9,9)
        crossing(pivot,skirt,top,head,feet,ix)
        return
    bow=vary(.84,1.2)
    base=vary(-.3,4.1)
    facing=vary(-.097,.097)
    gaze=vary(-.14,.14)
    for f,v in [(1,3),(187,3),(225,14),(259,17),(298,3),(358,3),(427,7),(464,2)]:
        incline=radians(base+v*bow+U(-1.2,1.2))
        t=f+shift
        # Head leads the bow. The pelvis shifts back as the upper body inclines.
        top.location=(hip+vary(-.006,.006),-.105*incline,.97-.034*incline)
        top.rotation_euler=(-incline,hip*.91+vary(-.017,.017),facing+vary(-.021,.021))
        skirt.rotation_euler.x=-.048*incline
        head.rotation_euler=(-.34*incline+vary(-.053,.012),vary(-.04,.04),gaze+vary(-.06,.06))
        key(top,t,'location','rotation_euler')
        key(skirt,t,'rotation_euler')
        key(head,t-3,'rotation_euler')

def choice_hair(rng):
    return rng.choice(['1d1a18','251f1c','312d29','171719','433f3b'])

def attendance():
    collection('04 · Court officials')
    ix=0
    for sign in [-1,1]:
        for j in range(6):
            for i in range(4):
                officer(sign*(11.629+i*1.673+U(-.13,.13)),marks[j]+U(-.133,.133),-.011,
                        sign*(.213+.04*i)+U(-.08,.08),ix)
                ix+=1
    for s in [-1,1]:
        for x in [8.37,11.444]:officer(s*x,-20.268,3.04,s*1.22,ix);ix+=1

def swifts():
    collection('08 · Swifts')
    for j in range(10):
        flight=link('Flight '+str(j),None)
        a=U(-20,16);h=U(25,42);b=U(16,66)
        for f in [1,615]:
            flight.location=(-95+a+f*.312,b+f*.023,h+((f/100)%1)*3)
            flight.keyframe_insert('location',frame=f)
        oval(0,0,0,.179,.046,.054,'292420','cloth',8,4)
        ob=flush('Swift');ob.parent=flight
        for s in [-1,1]:
            face([(-.132,0,0),(-.065,s*.209,.025),(-.222,s*.414,-.021),(.088,s*.207,0),(.087,0,0)],'282522','cloth')
            wing=flush('Wing');wing.parent=flight
            expr=wing.driver_add('rotation_euler',0).driver
            expr.expression=f'{.47*s} * sin(frame * {U(.91,1.21)} + {j}) * (.64 + .36*sin(frame*.143))'

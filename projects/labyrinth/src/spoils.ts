// SPDX-License-Identifier: GPL-3.0-only
// Shards, boards, coins and chests. Every piece follows a closed path from the
// moment of the blow, so a slow frame or a return visit finds it where it fell.
import {
  AdditiveBlending, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry,
  Quaternion, Scene, ShaderMaterial, Sphere, Vector3, type BufferGeometry, type Camera,
} from 'three'
import { Mason, TAU, bronze, gilt, matrix, white } from './mason'
import { clamp, random } from './maze.ts'
import { rayBox, type Game } from './game.ts'
import { FLIGHT, HATCH, type Break, type Chest } from './treasure.ts'
import type { World } from './world'

// Crates have stood in the damp for ages. A chest was shut away inside a jar.
export const GOLD=10, WOOD=11, KEPT=12
const clay=0xc06c3c, oak=0xffffff, iron=0x4a3b2e

// A curved piece of the wall, painted outside and bare within.
function sherd(seed:number,painted:boolean) {
  const b=new Mason(), rng=random(seed*977+41), sides=7
  const rim=Array.from({length:sides},(_,i)=>{
    const a=(i+.62*rng())/sides*TAU, r=.066+.058*rng()
    return [Math.cos(a)*r*1.18,Math.sin(a)*r] as const
  })
  const top=(x:number,z:number)=>.022-2.1*(x*x+.4*z*z)
  const sheet=(side:number)=>{
    const tint=side>0?(painted?white:clay):0x6f3a26, finish=side>0 && painted?4:3
    const point=(x:number,z:number)=>{
      const n=new Vector3(4.2*x,1,1.7*z).normalize().multiplyScalar(side)
      return b.vertex(new Vector3(x,top(x,z)-(side<0?.014:0),z),n,.13+seed*.17+x*.5,.34+z*.9,tint,finish)
    }
    const middle=point(0,0), edge=rim.map(([x,z])=>point(x,z))
    edge.forEach((k,i)=>{
      const next=edge[(i+1)%sides]
      if(side>0) b.tri(middle,next,k)
      else b.tri(middle,k,next)
    })
  }
  sheet(1);sheet(-1)
  rim.forEach(([x,z],i)=>{
    const [u,w]=rim[(i+1)%sides], n=new Vector3(w-z,0,x-u).normalize()
    if(n.x*x+n.z*z<0) n.negate()
    const [p,q,r,s]=[[x,z,0],[u,w,0],[u,w,.014],[x,z,.014]].map(([a,c,d])=>b.vertex(new Vector3(a,top(a,c)-d,c),n,a*4,c*4,0xd9875a,3))
    b.tri(p,q,r);b.tri(p,r,s);b.tri(p,r,q);b.tri(p,s,r)
  })
  return b.build()
}
function splinter(seed:number) {
  const b=new Mason(), rng=random(seed*71+5), l=.2+.1*seed
  b.block([0,.012,0],[l,.022,.072],oak,.004,WOOD,undefined,rng()*4)
  // Torn fibres stand out from both ends at different lengths.
  for(const s of [-1,1]) for(let i=0;i<4;i++) {
    const w=.011+.008*rng(), d=.03+.07*rng()
    b.block([s*(l/2+d/2-.01),.008+rng()*.01,-.027+i*.018],[d,.011,w],0xe2b98a,0,WOOD,[0,(rng()-.5)*.2,s*rng()*.12],rng())
  }
  return b.build()
}
// The foot of a vessel usually stays where it stood.
function foot() {
  const b=new Mason(), rng=random(331)
  const notch=Array.from({length:22},()=>.05+.15*rng()**1.5)
  const edge=(u:number)=>{const x=u*22,i=Math.floor(x),t=x-i;return notch[i%22]*(1-t)+notch[(i+1)%22]*t}
  const wall=(u:number,v:number,d:number)=>{
    const h=edge(u)*v, r=.168+Math.min(.13,h*.85)-.018*d, a=u*TAU
    return new Vector3(Math.sin(a)*r,h+.004*d,Math.cos(a)*r)
  }
  b.patch(44,4,(u,v)=>wall(u,v,0),white,4,[.49,.16],[.502,.02])
  b.patch(44,3,(u,v)=>wall(1-u,v,1),0x6b3724,3)
  b.patch(44,1,(u,v)=>wall(u,1,v),0xe8a06c,3)
  b.cylinder([0,.012,0],.16,.165,.022,0x50291b,3,24)
  return b.build()
}
function wreck() {
  const b=new Mason()
  for(const [x,z,a,l] of [[0,-.17,.03,.6],[.02,-.03,-.05,.66],[-.05,.12,.09,.55],[.07,.24,-.16,.42]])
    b.block([x,.016,z],[l,.026,.12],oak,.005,WOOD,[0,a,0],x*3)
  b.block([-.29,.13,-.22],[.055,.26,.055],0xd6ab7c,.006,WOOD,[.1,0,-.13])
  b.block([.29,.07,-.23],[.055,.14,.055],0xd6ab7c,.006,WOOD,[-.06,0,.1])
  b.block([.05,.035,.3],[.5,.008,.032],iron,0,1,[0,.34,.02])
  return b.build()
}
function coinShape() {
  const b=new Mason()
  b.lathe([0,.0045,0],[[.0005,-.0035],[.03,-.0045],[.034,-.002],[.034,.002],[.0305,.0045],[.027,.0028],[.0005,.0028]],0xffffff,GOLD,20)
  return b.build()
}

const WIDTH=.66, DEPTH=.44, TALL=.3
function chestBody() {
  const b=new Mason(), t=.03
  for(let i=0;i<3;i++) {
    const y=.035+(i+.5)*(TALL-.035)/3, h=(TALL-.035)/3-.004
    for(const s of [-1,1]) {
      b.block([0,y,s*(DEPTH-t)/2],[WIDTH,h,t],oak,.005,KEPT,undefined,i*1.7+s)
      b.block([s*(WIDTH-t)/2,y,0],[DEPTH-t,h,t],oak,.005,KEPT,[0,Math.PI/2,0],i*2.3+s)
    }
  }
  b.block([0,.045,0],[WIDTH-.03,.02,DEPTH-.03],0x8d8d8d,0,KEPT)
  for(const x of [-.315,-.12,.12,.315]) for(const s of [-1,1]) {
    b.block([x,TALL/2+.014,s*(DEPTH/2+.004)],[.042,TALL-.02,.014],bronze,.004,1)
    for(const y of [.07,.25]) b.oval([x,y,s*(DEPTH/2+.013)],[.009,.009,.006],gilt,GOLD,undefined,6)
  }
  for(const s of [-1,1]) {
    b.block([0,TALL-.012,s*(DEPTH/2+.003)],[WIDTH+.02,.026,.018],bronze,.004,1)
    b.block([s*(WIDTH/2+.004),TALL-.012,0],[.018,.026,DEPTH+.02],bronze,.004,1)
    b.bar([s*(WIDTH/2+.03),.19,-.07],[s*(WIDTH/2+.03),.19,.07],.011,bronze)
    for(const z of [-.07,.07]) b.bar([s*(WIDTH/2),.19,z],[s*(WIDTH/2+.03),.19,z],.011,bronze)
    for(const z of [-.17,.17]) b.block([s*.28,.018,z],[.07,.036,.07],iron,.006,1)
  }
  b.block([0,TALL-.052,DEPTH/2+.018],[.11,.1,.02],gilt,.008,GOLD)
  return b.build()
}
// The hinge lies on the origin. Slats follow a shallow barrel over the box.
function chestLid() {
  const b=new Mason(), slats=7, r=DEPTH/2
  for(let i=0;i<slats;i++) {
    const a=(i+.5)/slats*Math.PI, y=Math.sin(a)*r*.74, z=r-Math.cos(a)*r
    b.block([0,y+.006,z],[WIDTH,.104,.028],oak,.005,KEPT,[-Math.atan2(Math.cos(a)*.74,Math.sin(a))+Math.PI/2,0,0],i*1.3)
  }
  for(const s of [-1,1]) b.patch(18,3,(u,v)=>{
    const a=u*Math.PI, k=v*.95
    return new Vector3(s*(WIDTH/2-.006),Math.sin(a)*r*.74*k,r-s*Math.cos(a)*r*(k*.999+.001))
  },0xcfa070,KEPT,[1.1,.4])
  for(const x of [-.315,-.12,.12,.315]) b.patch(20,1,(u,v)=>{
    const a=u*Math.PI
    return new Vector3(x+(v-.5)*.044,Math.sin(a)*(r*.74+.026),r-Math.cos(a)*(r+.016))
  },bronze,1,[1,.1])
  for(const z of [0,DEPTH]) b.block([0,.012,z+(z?-.002:.002)],[WIDTH+.02,.026,.022],bronze,.004,1)
  b.block([0,-.005,DEPTH+.018],[.062,.085,.02],gilt,.008,GOLD)
  b.cylinder([0,-.016,DEPTH+.028],.011,.011,.012,0x21150b,1,10,[Math.PI/2,0,0])
  return b.build()
}
function heap() {
  const b=new Mason(), rng=random(93), at=()=>rng()-.5
  const g=coinShape()
  for(let i=0;i<120;i++) {
    const x=at()*.55, z=at()*.33, swell=1-(x/.34)**2*.6-(z/.22)**2*.6
    b.add(g,matrix([x,.1+.14*swell+rng()*.012,z],[at()*.9,rng()*6,at()*.9],[1.05,1.1,1.05]),0xffffff,GOLD)
  }
  b.oval([0,.07,0],[.3,.17,.19],0xd99b34,GOLD,undefined,16)
  // A cup and two strings of beads among the coins.
  b.lathe([.15,.2,.04],[[.034,0],[.036,.008],[.009,.02],[.01,.05],[.04,.07],[.05,.12],[.046,.12],[.03,.075],[.001,.07]],0xffffff,GOLD,20,[.5,0,-.65])
  for(let i=0;i<15;i++) b.oval([-.2+.019*i,.235+.018*Math.sin(i*.9),.07+.035*Math.cos(i*.62)],[.011,.011,.011],i%2?0x59e0d2:0xffca76,i%2?7:GOLD,undefined,8)
  return b.build()
}

type Debris={
  pool:number; x:number; y:number; z:number; dx:number; dz:number; d:number; rise:number; land:number
  rest:Quaternion; axis:Vector3; spin:number; scale:number; floor:number
  m:Matrix4; still:boolean
}
type Scene3={hit:Break; lights:Float32Array; debris:Debris[]; fixed:{pool:number;m:Matrix4}[]}
const BOARDS=3, FOOT=5, WRECK=6, BODY=7, LID=8, HOARD=9, COIN=10
const pop=(u:number)=>{const t=clamp(u,0,1)-1;return 1+2.4*t*t*t+1.4*t*t}

export function createSpoils(scene:Scene,g:Game,world:World) {
  const shapes:[()=>BufferGeometry,number][]=[
    [()=>sherd(0,true),900],[()=>sherd(1,true),900],[()=>sherd(2,false),900],
    [()=>splinter(0),300],[()=>splinter(1),300],[foot,90],[wreck,50],[chestBody,16],[chestLid,16],[heap,16],[coinShape,320],
  ]
  const pools=shapes.map(([make,most])=>{
    const geo=make()
    const mesh=new InstancedMesh(geo,world.rock,most)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.count=0
    const light=[0,1,2,3].map(i=>{
      const a=new InstancedBufferAttribute(new Float32Array(most*4),4)
      a.setUsage(DynamicDrawUsage)
      geo.setAttribute('l'+i,a)
      return a
    })
    scene.add(mesh)
    return {mesh,light,most,n:0}
  })
  const place=(index:number,m:Matrix4,lights:Float32Array)=>{
    const pool=pools[index]
    if(pool.n>=pool.most) return
    pool.light.forEach((a,i)=>{(a.array as Float32Array).set(lights.subarray(i*4,i*4+4),pool.n*4)})
    pool.mesh.setMatrixAt(pool.n++,m)
  }

  // Glints on metal, the warmth of a chest and the dust of a blow.
  const most=420
  const flat=new PlaneGeometry(1,1), tones=new InstancedBufferAttribute(new Float32Array(most*4),4)
  flat.setAttribute('tone',tones)
  const air=new InstancedMesh(flat,new ShaderMaterial({
    blending:AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:/* glsl */`
      attribute vec4 tone;
      varying vec2 p;
      varying vec4 vTone;
      void main(){
        vec4 view=viewMatrix*vec4(instanceMatrix[3].xyz,1.);
        float size=instanceMatrix[0].x;
        // Keep a light in front of the thing that gives it.
        view.xyz*=1.-min(.4,size*.3)/max(.5,length(view.xyz));
        view.xy+=position.xy*size;
        p=position.xy*2.;
        vTone=tone;
        vTone.rgb*=1.-smoothstep(9.,19.,-view.z);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:/* glsl */`
      varying vec2 p;
      varying vec4 vTone;
      void main(){
        float r=length(p);
        float soft=exp(-r*r*4.2)*(1.-smoothstep(.72,1.,r));
        float star=(exp(-abs(p.x)*26.)*exp(-abs(p.y)*3.6)+exp(-abs(p.y)*26.)*exp(-abs(p.x)*3.6)+.8*exp(-r*r*40.))*(1.-smoothstep(.7,1.,r));
        gl_FragColor=vec4(vTone.rgb*mix(soft,star,vTone.a),1.);
      }`,
  }),most)
  air.frustumCulled=false
  air.renderOrder=6
  scene.add(air)
  let lit=0
  const spot=new Matrix4()
  function glow(x:number,y:number,z:number,size:number,r:number,green:number,b:number,star=0) {
    if(lit>=most) return
    spot.makeScale(size,size,size).setPosition(x,y,z)
    tones.setXYZW(lit,r,green,b,star)
    air.setMatrixAt(lit++,spot)
  }

  const scenes:Scene3[]=[], chestLight=new Map<Chest,Float32Array>()
  const near=new Sphere(), euler=new Euler()
  function shatter(hit:Break):Scene3 {
    const {piece}=hit, rng=random(g.plan.seed^Math.imul(hit.id+3,0x45d9f3b)), {kind}=piece
    near.center.set(piece.x,.3,piece.z)
    near.radius=.6
    const lights=world.lamps.nearest(near)
    const found=g.chests.some(c=>c.born===hit.time)
    if(!found) world.lamps.clear(g)
    const turn=matrix([piece.x,0,piece.z],[0,-piece.dir*Math.PI/2,0])
    const fixed:Scene3['fixed']=[]
    const local=(pool:number,x:number,z:number,scale:number,a:number)=>{
      if(!found) fixed.push({pool,m:turn.clone().multiply(matrix([x,0,z],[0,a,0],[scale,scale,scale]))})
    }
    const vessels:[number,number,number,number][]=kind==='jars'?[[-.183,.045,.72,.66],[.275,.11,.58,.8]]:[[0,0,kind==='pithos'?1.4:1,kind==='pithos'?1.1:piece.variant?.62:1.15]]
    if(kind==='crate') local(WRECK,0,0,1,rng()*.3)
    else for(const [x,z,scale] of vessels) local(FOOT,x,z,scale,rng()*6)
    const debris:Debris[]=[], amount=kind==='crate'?26:kind==='pithos'?46:kind==='jars'?38:34
    const walls=g.nearby[piece.room].filter(b=>b.owner.kind!=='chest' && b.owner.kind!=='torch'), start=new Vector3()
    for(let i=0;i<amount;i++) {
      const [vx,vz,scale,tall]=vessels[i%vessels.length]
      start.set(vx,0,vz).applyMatrix4(turn)
      const a=rng()*TAU, r0=.2*scale
      let dx=Math.sin(a)+hit.dx*.55, dz=Math.cos(a)+hit.dz*.55
      const len=Math.hypot(dx,dz)||1
      dx/=len;dz/=len
      const x=start.x+Math.sin(a)*r0, z=start.z+Math.cos(a)*r0
      const small=rng()<.45
      let d=(.12+1.05*rng()**1.6)*(small?1.2:.85)
      for(const b of walls) d=Math.min(d,Math.max(0,rayBox({x,z},1/(dx||1e-9),1/(dz||1e-9),b)-.07))
      const y=.06+rng()*tall*.85, rise=.3+rng()*1.9
      const size=(small?.34+.3*rng():.72+.62*rng())*(kind==='crate'?1:.55+.45*scale)
      const over=kind!=='crate' && rng()<.34
      euler.set((rng()-.5)*.34+(over?Math.PI:0),rng()*TAU,(rng()-.5)*.34)
      debris.push({
        pool:kind==='crate'?BOARDS+(i%2):kind==='pithos'?2:i%5===4?2:i%2,
        x,y,z,dx,dz,d,rise,land:(rise+Math.sqrt(rise*rise+19.62*y))/9.81,
        rest:new Quaternion().setFromEuler(euler),axis:new Vector3(rng()-.5,(rng()-.5)*.6,rng()-.5).normalize(),
        spin:(rng()-.5)*(small?26:15),scale:size,floor:(over?.028:.002)*size,m:new Matrix4(),still:false,
      })
    }
    return {hit,lights,debris,fixed}
  }
  const where=new Vector3(), quat=new Quaternion(), size=new Vector3()
  function fly(p:Debris,t:number) {
    const u=Math.min(1,t/p.land), after=Math.max(0,t-p.land)
    const s=p.d*(.8*u+.2*(1-Math.exp(-after*10)))
    const hop=clamp(after/.17,0,1)
    const y=u<1?p.y+p.rise*t-4.905*t*t:4*hop*(1-hop)*.035
    where.set(p.x+p.dx*s,Math.max(0,y)+p.floor,p.z+p.dz*s)
    quat.setFromAxisAngle(p.axis,p.spin*(1-u)*p.land+(1-hop)*.3*Math.sign(p.spin)).multiply(p.rest)
    p.m.compose(where,quat,size.setScalar(p.scale))
    p.still=after>.7
  }

  const body=new Matrix4(), part=new Matrix4(), hand=new Vector3()
  function drawChest(c:Chest,lights:Float32Array,t:number) {
    const age=t-c.born, rise=pop(age/HATCH), ready=age>HATCH
    const jump=age<HATCH?Math.sin(clamp(age/HATCH,0,1)*Math.PI)*.2:0
    const since=c.opened<0?-1:t-c.opened
    const shudder=ready && since<0?.012*Math.sin(t*31)*Math.max(0,Math.sin(t*1.7)-.93)*12:0
    body.copy(matrix([c.x,jump,c.z],[0,-c.dir*Math.PI/2+shudder+(1-rise)*.7,0],[rise,rise,rise]))
    place(BODY,body,lights)
    const u=clamp(since/.42,0,1), lift=since<0?0:1.78*(u*u*(3-2*u))+(u===1?.07*Math.exp(-(since-.42)*7)*Math.sin((since-.42)*21):0)
    part.copy(body).multiply(matrix([0,TALL,-DEPTH/2],[-lift,0,0]))
    place(LID,part,lights)
    if(since>=0) {
      const left=1-clamp((since-.34)/.95,0,1)
      if(left>.01) place(HOARD,part.copy(body).multiply(matrix([0,-.11*(1-left),0],undefined,[1,.15+.85*left,1])),lights)
      const burst=Math.exp(-since*1.25)*clamp(since*6,0,1)
      glow(c.x,.42,c.z,1.9,.95*burst,.52*burst,.13*burst)
      glow(c.x,.34,c.z,.7,1.1*burst,.8*burst,.4*burst)
    } else {
      const pulse=(.13+.05*Math.sin(t*2.6))*clamp(age/HATCH,0,1)+.8*Math.exp(-age*4.5)
      glow(c.x,.27,c.z,1.45,pulse,pulse*.56,pulse*.16)
      const flash=Math.max(0,Math.sin(t*1.9+c.x))**18
      hand.set(.02,TALL-.03,DEPTH/2+.05).applyMatrix4(body)
      glow(hand.x,hand.y,hand.z,.24,flash,flash*.84,flash*.5,1)
    }
  }

  let settled=-Infinity, before=-1
  // A coin left lying is at rest. Only those in the air or on their way to the
  // purse keep a slow machine at its lower resolution.
  const flying=()=>g.coins.some(c=>c.free || c.taken>=0 || g.time<c.born+c.air+.25)
  function update(camera:Camera) {
    while(scenes.length<g.breaks.length) {
      scenes.push(shatter(g.breaks[scenes.length]))
      settled=g.time+2.6
    }
    if(!scenes.length) return
    if(flying() || g.chests.some(c=>c.opened>=0 && g.time-c.opened<4)) settled=Math.max(settled,g.time+.1)
    const t=g.time, eye=camera.position
    for(const pool of pools) pool.n=0
    lit=0
    // Newest first, and only what is near. Full pools then drop old pieces and
    // never what has just been broken or won.
    for(let i=scenes.length-1;i>=0;i--) {
      const {hit,lights,debris,fixed}=scenes[i]
      if((hit.piece.x-eye.x)**2+(hit.piece.z-eye.z)**2>17**2) continue
      const age=t-hit.time
      for(const p of debris) {
        if(!p.still || t<before) fly(p,Math.max(0,age))
        place(p.pool,p.m,lights)
      }
      for(const {pool,m} of fixed) place(pool,m,lights)
      if(age<1.1) {
        const k=Math.sin(Math.min(1,age*7)*Math.PI/2)*(1-age/1.1)**2*.17
        for(let i=0;i<5;i++) {
          const a=i*2.4+hit.id, r=.12+age*.42
          glow(hit.piece.x+Math.sin(a)*r,.22+.16*(i%3)+age*.22,hit.piece.z+Math.cos(a)*r,.62+age*.9,k*.9,k*.68,k*.47)
        }
      }
    }
    for(const c of g.chests) {
      let lights=chestLight.get(c)
      if(!lights) {
        near.center.set(c.x,.3,c.z);near.radius=.6
        chestLight.set(c,lights=world.lamps.nearest(near))
      }
      if((c.x-eye.x)**2+(c.z-eye.z)**2<20**2) drawChest(c,lights,t)
    }
    for(let i=g.coins.length-1;i>=0;i--) {
      const c=g.coins[i], age=t-c.born
      if(age<0 || c.taken<0 && (c.x-eye.x)**2+(c.z-eye.z)**2>20**2) continue
      const u=Math.min(1,age/c.air), after=clamp((age-c.air)/.22,0,1)
      where.set(c.from.x+(c.x-c.from.x)*u,u<1?c.from.y*(1-u)+2.6*u*(1-u)*(c.free?.62:.42):.06*after*(1-after)*4*.5,c.from.z+(c.z-c.from.z)*u)
      const roll=c.id*2.4
      euler.set((1-u)*age*19+(1-after)*.4,roll,(1-u)*7+Math.sin(roll)*.07)
      quat.setFromEuler(euler)
      let scale=1.12
      if(c.taken>=0) {
        const k=clamp((t-c.taken)/FLIGHT,0,1), e=k*k*(1.7-.7*k)
        hand.set(eye.x,Math.abs(eye.y)-.42,eye.z)
        where.lerp(hand,e)
        where.y+=.34*Math.sin(k*Math.PI)
        euler.set(k*9,roll,k*5)
        quat.setFromEuler(euler)
        scale*=1-.45*k
      }
      const light=scenes.reduce((a,b)=>(b.hit.piece.x-c.from.x)**2+(b.hit.piece.z-c.from.z)**2<(a.hit.piece.x-c.from.x)**2+(a.hit.piece.z-c.from.z)**2?b:a)
      place(COIN,part.compose(where,quat,size.setScalar(scale)),light.lights)
      const twinkle=Math.max(0,Math.sin(t*2.7+c.id*1.93))**22+(u<1?.35:0)
      if(twinkle>.02) glow(where.x,where.y+.02,where.z,.19,twinkle,twinkle*.8,twinkle*.42,1)
    }
    before=t
    for(const {mesh,light,n} of pools) {
      mesh.count=n
      mesh.visible=!!n
      if(!n) continue
      mesh.instanceMatrix.needsUpdate=true
      for(const a of light) a.needsUpdate=true
    }
    air.count=lit
    air.visible=!!lit
    air.instanceMatrix.needsUpdate=tones.needsUpdate=true
  }
  air.visible=false
  return {update,moving:()=>g.time<settled || flying()}
}
export type Spoils=ReturnType<typeof createSpoils>

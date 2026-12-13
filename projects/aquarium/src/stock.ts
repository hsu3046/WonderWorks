// SPDX-License-Identifier: GPL-3.0-only
import {type Matrix4, Vector3, Group, MathUtils, Mesh, MeshStandardMaterial} from 'three'
import {FISH, createFish, loadFish, fishStats, type FishActor} from '../vendor/fish/fish-kit.js'

export const initial: Record<string, number> = {
  neonrainbow: 17, cardinal: 22, congotetra: 9, oikawa_male2: 3, germanram: 3,
  kakurekumanomi: 3, angelfish: 2, cherrybarb: 9, ramynose: 14,
}
export const names: Record<string,string> = {
  cardinal:'카디널 테트라', neontetra:'네온테트라', congotetra:'콩고 테트라', neonrainbow:'네온 레인보우',
  oikawa_male2:'피라미', germanram:'저먼 블루 램', kakurekumanomi:'흰동가리', angelfish:'엔젤피시',
  cherrybarb:'체리 바브', ramynose:'러미노즈 테트라', guppy:'구피', nanyouhagi:'블루탱', kiirohagi:'옐로탱',
  discus_blue:'블루 다이아몬드 디스커스', discus_red:'레드 멜론 디스커스', koi_kohaku:'홍백 비단잉어',
  oranda:'오란다 금붕어', zebradanio:'제브라다니오', pandacory:'팬더 코리', medaka:'송사리',
}
const sizes: Record<string,number> = {
  neonrainbow:7.4, cardinal:5, congotetra:10.5, oikawa_male2:15, kakurekumanomi:8,
  germanram:8.4, angelfish:10, ramynose:4.3, cherrybarb:5.2,
}
// Depth preferences for the display groups, in metres above the substrate.
// Separate home heights avoid coordinating a vertical wave across the tank.
const levels: Record<string,number> = {
  neonrainbow:.544, cardinal:.332, congotetra:.493, oikawa_male2:.455,
  germanram:.272, kakurekumanomi:.362, angelfish:.389, cherrybarb:.435, ramynose:.546,
}
export const catalog = [...FISH].sort((a,b)=>Number(b.id in names)-Number(a.id in names))
export const label = (id:string) => names[id] ?? FISH.find(f=>f.id===id)?.en ?? id
const loaded = new Map<string,Promise<void>>()
function prepare(id:string) {
  if (!loaded.has(id)) {
    const task=loadFish('./fish/',[id]).then(()=>{
      if (!fishStats(id)) throw new Error(id)
    }).catch(error=>{loaded.delete(id);throw error})
    loaded.set(id,task)
  }
  return loaded.get(id)!
}
export interface Swimmer {
  fish: FishActor
  point: Vector3
  seed: number
  height: number
  speed: number
  yaw: number
  bank: number
  climb: number
  turn: number
  goal: Vector3
  remaining: number
  avoidance: number
  alignment: number
  neighbours: number
  detail?: 'high'|'low'
  fins?: {enabled:{value:number},layers: Mesh[]}
}
const {sin,cos,atan2} = Math
const {clamp,damp,smoothstep} = MathUtils
type Floor = (x:number,z:number)=>number

// Body centres, in metres. Leave clearance for the nose before the glass.
export const tank={halfWidth:.78, halfDepth:.30, center:.04}
const {halfWidth,halfDepth,center}=tank
function limits(length:number){
  return {x:halfWidth-.48*length,z:halfDepth-.48*length}
}

// Alternate between exploring the tank, crossing its depth and staying
// local. The target is a bearing, never a position the fish must snap to.
function chooseGoal(s:Swimmer){
  const {x,z}=limits(s.fish.length)
  const r=Math.random()
  const across=r<.32
  const local=r>.82
  const side=s.point.z>center?-1:1
  const dx=(Math.random()-.5)*(local ? .51 : 1.13)
  const gx=across||local?clamp(s.point.x+dx,-x+.075,x-.075)
    : (Math.random()<.5?1:-1)*(x-.06)*Math.sqrt(Math.random())
  const gz=across?side*z*(.75+.19*Math.random())
    : (Math.random()<.5?1:-1)*(z-.032)*Math.sqrt(Math.random())
  s.goal.set(gx,s.height+.075*(Math.random()-.5),center+gz)
  s.remaining=3.7+Math.random()*5.6
}

// A neighbour ahead influences the next turn, never the vertical pose.
// In a head-on meeting, both fish turn to their own right.
function neighbour(s:Swimmer,other:Swimmer,dx:number,dz:number,proximity:number){
  const vx=sin(s.yaw),vz=cos(s.yaw)
  const ahead=dx*vx+dz*vz
  const lateral=dx*vz-dz*vx
  if(ahead>0){
    const offset=clamp((.008-lateral)/.014,-1,1)
    s.avoidance+=offset*proximity*proximity
  }
  if(s.fish.info.id===other.fish.info.id && ahead>-.04){
    s.alignment+=sin(other.yaw-s.yaw)
    s.neighbours++
  }
}

function angle(a:number){return atan2(sin(a),cos(a))}

// The kit recalculates these uniforms every update for both LODs and their
// fins. Shape the existing travelling wave, leaving the head and gills intact.
function stroke(fish:FishActor,rate:number,effort:number,dt:number) {
  const u=fish.mesh.uniforms
  const sw=u.uSwim.value
  if(sw.y===0)return // rigid models
  const turning=Math.min(1,Math.abs(rate)*.54)
  const power=clamp(.24+.31*effort+.25*turning,0,.84)
  u.uPower.value=Math.max(u.uPower.value,power)
  // Limit excursion by length, including models with a different body envelope.
  const env=u.uEnv.value
  const tip=u.uSwimAmp.value*(env.x+env.y+env.z)
  if(tip>0){
    const amp=sw.y*tip
    sw.y=clamp(amp*(1.24+.16*effort)+.011+.014*turning,.021,.116)/tip
  }
  // The stock curvature cap is in metres. Short tetras need the same
  // fractional tail deflection as a longer fish when changing direction.
  const length=fish.mesh.frame.length
  const bend=u.uBend3.value
  // Each station follows the preceding one. The kit integrates these
  // curvatures along the spine, keeping its length through tight turns.
  const steer=clamp(-rate*.46,-1.16,1.16)/length
  const lag=.036+.24*fish.length
  bend.w=MathUtils.damp(bend.w,bend.z,1/lag,dt)
  bend.z=MathUtils.damp(bend.z,bend.y,1/lag,dt)
  bend.y=MathUtils.damp(bend.y,steer,1.6/lag,dt)
  bend.x=steer*.36
  sw.z*=.14
}
// Fish Kit uses the same body material for both meshes. At small projected
// sizes keep its original alpha-tested fins in the body pass. Only the
// detailed mesh needs the two additional translucent fin layers.
function finLayers(fish:FishActor){
  const enabled={value:1}
  const layers:Mesh[]=[]
  const materials=new Set<MeshStandardMaterial>()
  fish.object.traverse(node=>{
    if(!(node instanceof Mesh) || !node.userData.softFin)return
    layers.push(node)
    const parent=node.parent
    if(parent instanceof Mesh && parent.material instanceof MeshStandardMaterial){
      materials.add(parent.material)
    }
  })
  if(!materials.size)return
  for(const material of materials){
    const compile=material.onBeforeCompile
    material.onBeforeCompile=(shader,renderer)=>{
      compile.call(material,shader,renderer)
      shader.uniforms.uSfOn=enabled
    }
  }
  return {enabled,layers}
}

export class School {
  group = new Group()
  members: Swimmer[] = []
  time = 0
  pending = 0
  async add(id:string, count:number, scatter=false) {
    if(this.members.length+this.pending+count>160) throw new RangeError('160')
    this.pending+=count
    try {
      await prepare(id)
      const k=FISH.findIndex(f=>f.id===id)
      const size=sizes[id]??clamp(FISH[k].typicalCm,5,18)
      for(let i=0;i<count;i++) {
        const seed=Math.random()*Math.PI*2
        const displaySize=size*(1+clamp(1.6/size,.11,.26))
        const fish=createFish(id,displaySize*(.88+Math.random()*.24))
        const height=clamp((levels[id]??.424)+.242*(Math.random()-.5),.222,.658)
        const s:Swimmer={fish,point:fish.object.position,seed,height,
          yaw:0,bank:0,climb:0,turn:0,goal:new Vector3(),remaining:0,
          avoidance:0,alignment:0,neighbours:0,
          speed:clamp(.033+.61*fish.length*size/displaySize,.057,.12)*(.85+.3*Math.random())}
        // Distribute each shoal across the water column from the first frame.
        const x=scatter?((i+Math.random())/count-.5)*1.25:(Math.random()-.5)*.22
        const z=center+limits(fish.length).z*(scatter ? (Math.random()-.5)*1.8 : .48+Math.random()*.32)
        s.point.set(x,height,z)
        chooseGoal(s)
        s.yaw=atan2(s.goal.x-x,s.goal.z-z)
        this.members.push(s)
        this.group.add(fish.object)
        s.fins=finLayers(fish)
        this.move(s,0,()=>0,true)
      }
    } finally { this.pending-=count }
  }
  settle(floor:Floor){
    for(const {point,fish} of this.members){
      point.y=Math.max(point.y,floor(point.x,point.z)+fish.length*.43+.02)
    }
  }
  remove(s:Swimmer) {
    const i=this.members.indexOf(s)
    if(i<0)return
    this.members.splice(i,1)
    s.fish.dispose()
  }
  move(s:Swimmer, dt:number, floor:Floor, start=false) {
    if(!start && dt===0)return
    const {fish,point,seed,goal}=s
    const t=this.time
    const vx=sin(s.yaw),vz=cos(s.yaw)
    const {x:wallX,z:wallZ}=limits(fish.length)
    s.remaining-=dt
    if(s.remaining<=0 || Math.hypot(goal.x-point.x,goal.z-point.z)<.117)chooseGoal(s)

    // Look far enough ahead to curve away before reaching glass. Close
    // to the walls, favour turning along them over reversing on the spot.
    const lead=clamp(.049+fish.currentSpeed*.88,.096,.22)
    const px=point.x+vx*lead,pz=point.z+vz*lead
    const edgeX=smoothstep(Math.abs(px),wallX-.10,wallX+.05)
    const edgeZ=smoothstep(Math.abs(pz-center),wallZ-.048,wallZ+.081)
    const course=atan2(goal.x-point.x,goal.z-point.z)
    const x=sin(course)-1.55*edgeX*Math.sign(px)
    const z=cos(course)-1.55*edgeZ*Math.sign(pz-center)
    const gap=fish.length*.4+.018
    const base=floor(point.x,point.z)
    const ahead=floor(point.x+vx*lead*.5,point.z+vz*lead*.5)
    const obstruction=Math.max(ahead,floor(px,pz))+gap
    const blocked=smoothstep(obstruction-point.y,-.045,.055)
    let bypass=0
    if(blocked>0){
      const right=floor(px+.1*vz,pz-.1*vx)
      const left=floor(px-.1*vz,pz+.1*vx)
      const escape=left-right
      const side=Math.abs(escape)>.01 ? Math.sign(escape) : (Math.sign(s.turn)||1)
      bypass=blocked*side*clamp(.57+Math.abs(escape)*6,.57,1.38)
    }
    const drift=.15*sin(t*.66+seed)+.11*sin(t*1.08+seed*2)
    const shoal=.36*s.alignment/Math.max(1,s.neighbours)
    let steer=angle(atan2(x,z)-s.yaw+drift+shoal+bypass+clamp(s.avoidance*1.25,-.94,.94))
    // Keep a U-turn committed through the ±π wrap.
    if(Math.abs(steer)>2.48 && Math.abs(s.turn)>.38)steer=Math.sign(s.turn)*Math.abs(steer)
    const urgency=Math.max(edgeX,edgeZ,blocked)
    const limit=1.62+urgency*.89
    const desired=clamp(steer*1.86,-limit,limit)
    const nextTurn=damp(s.turn,desired,3.8+urgency*3,dt)
    s.turn+=clamp(nextTurn-s.turn,-5.2*dt,5.2*dt)

    const pulse=.5+.5*cos(t*(1.28+.17*sin(seed))+seed+sin(t*.71+seed))
    const effort=.84+.16*sin(t*.56+seed)+.61*pulse**4
    const target=s.speed*effort/(1+.37*Math.abs(s.turn)+.44*blocked)
    const drive=fish.drive??={speed:0,turnRate:0}
    drive.speed=target
    drive.turnRate=s.turn
    fish.update(dt)
    const heading=s.yaw+.5*s.turn*dt
    s.yaw+=s.turn*dt
    // Slow on an uphill approach while the fish turns around the obstacle.
    // Let it swim out freely if scenery is moved underneath it during editing.
    const brake=ahead>base ? smoothstep(point.y-base,.011,gap+.018) : 1
    const distance=dt*fish.currentSpeed*brake
    point.x=clamp(point.x+distance*sin(heading),-wallX,wallX)
    point.z=clamp(point.z+distance*cos(heading),center-wallZ,center+wallZ)

    // Hold a level trim through glides, even when forward speed approaches
    // zero. Anticipate terrain instead of deriving pitch from floor jitter.
    const clearance=Math.max(base+gap,obstruction)
    const error=Math.max(goal.y,clearance)-point.y
    const climb=clamp(error*.46,-.009,clearance>point.y ? .032 : .009)
    s.climb=damp(s.climb,climb,1.3,dt)
    point.y=Math.min(.74,point.y+s.climb*dt)
    const pitch=clamp(-s.climb*.72/Math.max(s.speed,.09),-.092,.092)
    const rot=fish.object.rotation
    s.bank=damp(s.bank,clamp(-s.turn*.085,-.14,.14),3.2,dt)
    const kick=sin(fish.phase)*(.008+.014*fish.thrust)
    rot.set(damp(rot.x,pitch,1.7,dt),s.yaw+kick,s.bank,'YXZ')
    stroke(fish,s.turn,effort*fish.thrust,dt)
  }
  updateDetail(focus:Swimmer|undefined, focalPixels:number, view:Matrix4, focusDepth:number){
    const m=view.elements
    for(const s of this.members){
      // Match the depth used by the lens, including camera tilt. Keep the
      // whole body detailed as it enters the focal plane, with hysteresis.
      const {x,y,z}=s.point
      const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14])
      const pixels=focalPixels*s.fish.length/Math.max(.1,depth)
      const high=s.detail==='high'
      const sharp=!focus || Math.abs(depth-focusDepth)<s.fish.length*.5+(high ? .14 : .10)
      const detail=s===focus || (sharp && pixels>(high?106:124)) ? 'high' : 'low'
      if(detail===s.detail)continue
      s.detail=detail
      s.fish.setDetail(detail)
      if(s.fins){
        s.fins.enabled.value=detail==='high'?1:0
        for(const m of s.fins.layers)m.visible=detail==='high'
      }
    }
  }
  step(dt:number,floor:Floor) {
    this.time+=dt
    for(const s of this.members){
      s.avoidance=0
      s.alignment=0
      s.neighbours=0
    }
    for(let i=0;i<this.members.length;i++){
      const a=this.members[i]
      for(let j=i+1;j<this.members.length;j++){
        const b=this.members[j]
        const span=(a.fish.length+b.fish.length)*.61+.056
        const dx=b.point.x-a.point.x
        if(Math.abs(dx)>=span)continue
        const dz=b.point.z-a.point.z
        const dy=(b.point.y-a.point.y)*1.75
        const d2=(dx*dx+dz*dz+dy*dy)/(span*span)
        if(d2>=1)continue
        neighbour(a,b,dx,dz,1-d2)
        neighbour(b,a,-dx,-dz,1-d2)
      }
    }
    for(const s of this.members){
      this.move(s,dt,floor)
    }
  }
}

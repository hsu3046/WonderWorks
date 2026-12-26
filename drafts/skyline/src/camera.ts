// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M, Vector3, Vector2, Raycaster, Box3, OrthographicCamera, PerspectiveCamera} from 'three'
import type {Model} from './landmark'
import {relief} from './desert'
import {Motion} from './motion'
import {Street} from './street'

type Pose={x:number,y:number,z:number,shift:number,span:number,yaw:number,tilt:number}
const vertex=new Vector3()
const spanPerMetre=2*Math.tan(19*Math.PI/180)
const lerp=(a:Pose,b:Pose,t:number):Pose=>({
  x:M.lerp(a.x,b.x,t),y:M.lerp(a.y,b.y,t),z:M.lerp(a.z,b.z,t),shift:M.lerp(a.shift,b.shift,t),
  span:Math.exp(M.lerp(Math.log(a.span),Math.log(b.span),t)),
  yaw:M.lerp(a.yaw,b.yaw,t),tilt:M.lerp(a.tilt,b.tilt,t)
})
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))
export class Rig {
  readonly street=new Street()
  private eye=new PerspectiveCamera(38,1,1,33000)
  private survey=new OrthographicCamera(-1,1,1,-1,1,30000)
  private start:Pose={x:0,y:250,z:0,shift:0,span:1100,yaw:0,tilt:0}
  private goal={...this.start}
  private frame={...this.start}
  private anim=1
  private duration=.72
  private minimumRadius=65
  private ray=new Raycaster()
  private bounds=new Box3()
  private pivot=new Vector3()
  private maxX=0
  private tallest=1
  private d=1
  private width=1
  private height=1
  private small=false
  private focus:Model|null=null
  private takeoff=0
  // Integrate actual pointer distance, with one short low-pass filter. There
  // is no free-running velocity after release or frame-rate-dependent spin.
  private turn=new Motion()
  private pitch=new Motion()
  private models:Model[]=[]
  private reduced=matchMedia('(prefers-reduced-motion: reduce)')
  surveyMode=false
  get aspect(){return this.width/this.height}
  get current(){return this.street.active?this.street.camera:this.surveyMode?this.survey:this.eye}
  get span(){return this.frame.span}
  get inFlight(){return !this.street.active&&this.anim<1}
  get moving(){return this.street.active?this.street.moving:this.inFlight||this.turn.active||this.pitch.active}
  resize(w:number,h:number){
    this.width=w;this.height=h;this.small=w<=670&&h>=w
    this.street.resize(w,h)
  }
  arrange(models:Model[],focus:Model|null,instant=false,peaks=false){
    this.focus=focus;this.models=focus?[focus]:models
    const group=this.models
    const high=group.at(-1)!.meta.height
    this.tallest=high
    const mobile=this.small,low=this.height<=520||this.width<=670&&!this.small
    // Keep the same world metre in all three dimensions. The empty space between
    // neighbouring buildings may grow with the viewport, their scale never changes.
    const edgePadding=low?103:mobile?128:150
    const top=focus?(mobile?.123:low?.16:.108):Math.max(low?.253:mobile?.18:.174,edgePadding/this.height)
    const base=focus?(mobile?Math.min(.596,1-241/this.height):low?.79:.804):
      low?.783:mobile?Math.min(.728,1-177/this.height):.773
    let span=high/Math.max(.2,base-top)
    const n=group.length,ar=this.aspect
    const weights=group.map(b=>Math.max(b.meta.width,b.size.x))
    const minWidth=weights.reduce((s,w)=>s+w,0)+Math.max(0,n-1)*(n>10?11:23)
    const usable=focus?(mobile?.88:.53):this.surveyMode?(mobile?.78:.86):mobile?.89:n>10?.91:.86
    if(peaks){
      // Keep clear of neighbouring footprints, even on portrait screens. Only
      // the distance *between* buildings changes, never the size of a model.
      const delta=high-group[0].meta.height
      const offset=group[1].tip.x-group[0].tip.x
      const centres=(weights[0]+weights[1])*.5+23
      const band=low?.394:mobile?.41:.46
      span=Math.max(delta/band,(centres+Math.max(offset,0))/(ar*(mobile?.47:.48)),high*.061)
    }else span=Math.max(span,minWidth/usable/ar)
    const width=span*ar
    const margin=this.surveyMode&&mobile?.052:0
    const share=peaks?.44:n<=2?.365:n===3?.56:n===4?.684:.75
    const availableSpace=width*usable-(weights[0]+weights[n-1])*.5
    const spread=Math.min(availableSpace,width*(mobile?(n<3?.464:.774):share),high*(n<=2?1.22:2.6))
    const gaps:number[]=[]
    for(let i=1;i<n;i++)gaps.push((weights[i-1]+weights[i])*.5+(n>10?11:23))
    const space=gaps.reduce((a,b)=>a+b,0)
    const add=Math.max(0,(spread-space)/Math.max(1,n-1))
    const correction=peaks?(group[0].tip.x+group[1].tip.x)*.5:(mobile||space>width*.64)?(weights[n-1]-weights[0])*.25:0
    let x=-(space+add*(n-1))*.5+margin*width-correction
    for(let i=0;i<n;i++){
      group[i].place(x)
      if(i<n-1)x+=gaps[i]+add
    }
    const first=group[0].origin.value-weights[0]*.5,end=group[n-1].origin.value+weights[n-1]*.5
    this.maxX=Math.max(Math.abs(first),Math.abs(end))
    const shift=focus&&!mobile?.139:0
    // Ease the skyline towards the centre for very wide selections.
    const ground=focus?base:Math.min(base,(mobile?.54:.623)+high/span*.38)
    // Pulling back for a narrow portrait viewport can put the eye behind a ridge.
    // Keep a line of sight to the bases while retaining the same vertical scale.
    const tilt=this.surveyMode?0:-.053+.126*M.smoothstep(span/high,2.45,5.2)
    this.minimumRadius=focus?Math.max(focus.size.z,focus.size.x)*.8+5:Math.min(195,Math.max(...group.map(b=>Math.max(b.size.z,b.size.x)))*.7+5)
    const mid=(high+group[0].meta.height)*.5
    const pairY=mid+span*(low?.035:mobile?-.058:-.036)
    this.start={x:0,y:peaks?pairY:(ground-.5)*span,z:0,shift,span,tilt,yaw:0}
    this.move(this.start,instant)
    return {feet:group.map(b=>[b.origin.value,b.size.x,b.size.z] as [number,number,number]),center:(first+end)*.5,width:end-first,height:high}
  }
  private move(to:Pose,instant=false,duration=.72){
    this.turn.clear();this.pitch.clear()
    this.anim=instant||this.reduced.matches?1:0
    this.goal={...to}
    this.frame.yaw=to.yaw+wrap(this.frame.yaw-to.yaw)
    this.duration=duration
    this.before={...this.frame}
    if(this.anim===1)this.frame={...this.goal}
  }
  private before={...this.start}
  reset(instant=false){this.move(this.start,instant);this.takeoff=0}
  detail(h:number,instant=false){
    const b=this.focus
    if(!b)return
    const ratio=this.small?.68:1
    const roof=b.meta.id==='lotte'&&h>530
    const views:Record<string,number>={
      skytree:h>585?(h===634?39:83):h>=445?76:h>300?95:114,
      liberty:h>90?28:36,rio:21,eiffel:h>260?47:115,ben:31,
      giza:h>100?57:31,petronas:h===170?107:150,
      makkah:h===450?(this.small?175:134):165,lotte:roof?(this.small?72:48):115
    }
    const portal=b.meta.id==='giza'&&h===17
    const atGround=h===0
    const terraceWidth=Math.max(b.size.x,b.size.z*.93)
    const compact=this.width<=895
    const room=this.small?.824:compact?.421:this.width<=1330?.478:.535
    let span=atGround?Math.max(terraceWidth*.791,terraceWidth/(this.aspect*room)):
      (views[b.meta.id]??Math.max(b.meta.height*.237,Math.min(b.size.x*1.83,162),9.3))/ratio
    const podiumAngle=this.surveyMode?0:b.meta.id==='eiffel'?.195:b.meta.id==='burj'?.244:-.213
    const tilt=this.surveyMode?0:atGround?(this.small?.243:.228):roof?.09:.028
    let y=atGround?span*(this.small?-.048:.136):h-(this.small?.105:0)*span
    let shift=this.start.shift
    if(atGround&&!this.small){
      shift+=compact?.041:this.width<=1330?.009:0
      if(!this.surveyMode){
        // Fit the nearest corner of the rotated plaza above the dock. Solve
        // perspective projection for pivot height, stepping back if required.
        const depth=.5*(b.size.x*Math.abs(Math.sin(podiumAngle))+b.size.z*Math.abs(Math.cos(podiumAngle)))
        const bar=this.height<=520||this.width<=670?66:this.height<=765?94:Math.min(53,.045*this.height)+70
        const bottom=Math.max(.21,.5-bar/this.height)
        const rise=Math.cos(tilt)-bottom*spanPerMetre*Math.sin(tilt)
        const run=Math.sin(tilt)+bottom*spanPerMetre*Math.cos(tilt)
        span=Math.max(span,depth*run/(bottom-.052*rise))
        y=Math.min(span*.136,(bottom*span-depth*run)/rise)
      }
    }
    this.takeoff=0
    const anchor=portal?new Vector3(-7.9,17,100.3).applyAxisAngle(new Vector3(0,1,0),b.meta.bearing):null
    this.move({
      ...this.start,span,x:anchor?.x??this.start.x/this.start.span*span,z:anchor?.z??0,shift,y,
      tilt:portal&&!this.surveyMode?.132:tilt,yaw:portal&&!this.surveyMode?b.meta.bearing:atGround?podiumAngle:0
    },instant)
  }
  zoom(factor:number,u=.5+this.frame.shift,v=.5){
    if(this.street.active){this.street.move(0,-Math.log(factor)*41);return}
    this.anim=1;this.takeoff=0
    this.adjust(0,true)
    const f=this.frame
    const next=M.clamp(f.span*factor,Math.max(4.5,this.start.span*.002),this.start.span*2.5)
    const dx=(u-.5-f.shift)*this.aspect*(f.span-next),dy=(.5-v)*(f.span-next)
    this.pan(dx,dy)
    f.span=next
    this.constrain()
  }
  private pan(x:number,y:number){
    const f=this.frame,co=Math.cos(f.yaw),si=Math.sin(f.yaw)
    f.x+=x*co-y*si*Math.sin(f.tilt)
    f.z-=x*si+y*co*Math.sin(f.tilt)
    f.y+=y*Math.cos(f.tilt)
  }
  drag(dx:number,dy:number,pan:boolean){
    if(this.street.active){this.street.look(dx,dy,pan);return}
    this.anim=1;this.takeoff=0
    const f=this.frame
    if(pan||this.surveyMode){
      const size=f.span/this.height
      this.pan(-dx*size,dy*size)
    } else {
      // A 120 px drag orbits 17.3° on desktop. Small displays have less
      // travel; zoomed-in details need finer control on every display.
      const gain=(this.width<671?1.138:1)*M.lerp(.63,1,M.smoothstep(f.span/this.start.span,.015,.41))
      this.turn.remaining-=dx*.00252*gain
      this.pitch.remaining=M.clamp(this.pitch.remaining+dy*.00198*gain,-.94-f.tilt,1.42-f.tilt)
      if(this.reduced.matches)this.adjust(0,true)
    }
    this.constrain()
  }
  private adjust(dt:number,instant=false){
    if(!this.turn.active&&!this.pitch.active)return
    const f=this.frame
    f.yaw=wrap(f.yaw+this.turn.step(dt,38,instant))
    const tilt=f.tilt+this.pitch.step(dt,38,instant)
    f.tilt=M.clamp(tilt,-.94,1.42)
    if(tilt!==f.tilt)this.pitch.clear()
  }
  private constrain(){
    const f=this.frame
    f.y=M.clamp(f.y,-.09*f.span,this.tallest+f.span*.32)
    const limit=this.maxX+f.span*this.aspect*.36
    f.x=M.clamp(f.x,-limit,limit)
    f.z=M.clamp(f.z,-limit,limit)
  }
  advance(dt:number,playing:boolean){
    if(this.street.active){this.street.advance(dt,playing);return}
    if(this.anim<1){
      this.anim=Math.min(1,this.anim+dt/this.duration)
      const t=this.anim**3*(10-15*this.anim+6*this.anim*this.anim)
      this.frame=lerp(this.before,this.goal,t)
    }else if(playing&&!this.surveyMode){
      this.takeoff=Math.min(1,this.takeoff+dt*1.6)
      this.frame.yaw=wrap(this.frame.yaw+dt*this.takeoff*(this.focus?.119:.064))
    }else this.takeoff=0
    this.adjust(dt,this.reduced.matches)
    const f=this.frame,c=this.current,w=f.span*this.aspect
    if(c instanceof PerspectiveCamera){
      c.aspect=this.aspect
      // Widen only the vertical field for a very long line of buildings on
      // narrow screens. Far dunes should not sit between the eye and the site.
      const panorama=M.smoothstep(f.span,1980,5200)
      const focal=M.lerp(1,Math.max(.359,Math.min(1,this.aspect*.789)),panorama)
      this.d=Math.max(this.minimumRadius,focal*f.span/spanPerMetre)
      c.fov=360/Math.PI*Math.atan(f.span*.5/this.d)
      const r=this.d*Math.cos(f.tilt)
      // Shift the optical centre, never the orbit pivot, for a clear detail panel.
      c.setViewOffset(this.width,this.height,-f.shift*this.width,0,this.width,this.height)
      const x=f.x+r*Math.sin(f.yaw),z=f.z+r*Math.cos(f.yaw)
      const floor=relief(x,z)+Math.min(16,this.d*.013)+1.8
      const y=Math.max(floor,f.y+this.d*Math.sin(f.tilt))
      // Reserve depth precision for mullions only centimetres in front of
      // the glass. The old 2 m ceiling left a ~24 cm depth step at 2.8 km.
      c.near=M.clamp(Math.min(this.d*.033,(y-floor+5)*.32),.18,96)
      if(y===floor)f.tilt=Math.atan2(y-f.y,r)
      c.position.set(x,y,z)
    }else{
      c.left=-w*(.5+f.shift);c.right=w*(.5-f.shift);c.top=f.span*.5;c.bottom=-c.top
      c.position.set(f.x,f.y,Math.max(2250,f.span*2.5))
      c.far=c.position.z+17000
    }
    c.userData.span=f.span
    c.userData.pivot=this.pivot.set(f.x,f.y,f.z)
    c.lookAt(f.x,f.y,f.z);c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  point(x:number,y:number,z=0){
    vertex.set(x,y,z).project(this.current)
    return {x:(vertex.x+1)*.5*this.width,y:(1-vertex.y)*.5*this.height,behind:vertex.z>1||vertex.z< -1}
  }
  pick(x:number,y:number,precise=false){
    // A tap can reach a tower through the gaps of another. On pointer hover
    // use the cheap projection below and reserve triangle tests for taps.
    if(this.street.active&&!precise)return null
    if(precise){
      const ray=this.ray
      ray.setFromCamera(new Vector2(2*x/this.width-1,1-2*y/this.height),this.current)
      let chosen:Model|null=null,near=Infinity
      for(const b of this.models){
        const p=b.origin.value,s=b.size
        this.bounds.min.set(p-s.x/2,0,-s.z/2)
        this.bounds.max.set(p+s.x/2,b.meta.height,s.z/2)
        if(!ray.ray.intersectsBox(this.bounds))continue
        const hit=ray.intersectObject(b.group,true)[0]
        if(hit&&hit.distance<near){chosen=b;near=hit.distance}
      }
      if(chosen||this.street.active)return chosen
    }
    let best:Model|null=null,cost=Infinity
    for(const b of this.models){
      const cx=b.origin.value
      const tip=this.point(cx,b.meta.height),base=this.point(cx,0)
      if(tip.behind||base.behind)continue
      const s=M.clamp((y-tip.y)/Math.max(1,base.y-tip.y),0,1)
      const k=Math.abs(base.y-tip.y)/b.meta.height
      const distance=Math.hypot(x-M.lerp(tip.x,base.x,s),y-M.lerp(tip.y,base.y,s))
      const range=Math.max(15,k*b.size.x*(.28+.32*s))
      if(distance<=range&&distance<cost){cost=distance;best=b}
    }
    return best
  }
}


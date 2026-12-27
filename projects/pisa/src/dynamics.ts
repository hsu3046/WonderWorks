// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Track} from './physics.ts'

// A separate clock for the view of the object. A stopwatch is stopped at
// first contact, even while the camera keeps watching the same body.
export type Pose={
  x:number,z:number,height:number,vy:number,travelSpeed:number,roll:number,
  yaw:number,pitch:number,bank:number,bend:number,twist:number,squash:number
}
export type Contact={
  time:number,speed:number,out:number,x:number,z:number,release:number,peak:number,apex:number
}
export type Motion={
  contacts:readonly Contact[],stop:number,at:(time:number)=>Pose,axisX:number,axisZ:number
}
const neutral:Pose={x:0,z:0,height:0,vy:0,travelSpeed:0,roll:0,yaw:.38,pitch:0,bank:0,bend:0,twist:0,squash:0}
// The clamp holds the shaft crosswise relative to the belfry sight line.
export const quillHeading=1.24
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
function smooth(x:number){
  const t=clamp(x)
  return t*t*(3-2*t)
}
const {sin,cos,exp,atan,tanh,hypot,sqrt,log1p,asinh,PI}=Math

// Flutter phase is a function of the distance travelled through air.
// The broad vane glides across the shaft, banks into a turn, changes
// heading more slowly, then sweeps back. The tip trails the stiffer root.
function aero(fall:number,quill:boolean){
  const f=smooth(fall/(quill?.93:.58))
  const p=fall*(quill?1.55:4.24)
  const beat=p+.36*sin(.59*p)+.24*sin(.23*p+1.3)
  const glide=sin(beat),turn=cos(beat)
  const side=f*(quill?.213:.083)*(glide*(.84+.16*cos(p*.38))+.36*sin(.31*p))
  const sway=.246*sin(.42*p+.3)
  return {...neutral,
    x:side*cos(sway)+f*(quill?.096:.042)*sin(.17*p),
    z:side*sin(sway)+f*(quill?.087:.05)*sin(.62*p+.87),
    yaw:.38+f*(quill?.112*fall+.52*sin(p*.37)+.32*sin(beat-.45):.14*fall+.21*turn),
    pitch:f*(quill?.268*sin(beat-.86)+.087*cos(.65*p):.145*cos(beat+.6)),
    bank:f*(quill?.531*turn+.148*sin(beat*2+.73):.245*turn),
    bend:f*(.054*sin(beat-1.22)+.031*sin(beat*2.47-.64)+.043),
    twist:f*(.17*cos(beat-1.41)+.094*sin(beat*2.16)),
  }
}

function settle(track:Track,h:number,g:number,air:boolean):Motion{
  const quill=track.body.id==='feather'
  const T=track.duration
  const flight=(t:number)=>{
    const sample=track.at(t)
    const a=air?aero(h-sample.height,quill):{...neutral}
    if(quill)a.yaw+=(quillHeading-neutral.yaw)*(air?1-smooth((h-sample.height)/2.3):1)
    a.height=sample.height
    a.vy=-sample.speed
    return a
  }
  const hit=flight(T)
  // Preserve the direction of the last glide. During contact the sheet
  // slides to rest under friction and rocks onto the pavement. The lowest
  // vertex of the deformed surface supplies the support point each frame.
  const dt=.0002,previous=flight(T-dt)
  const vx=(hit.x-previous.x)/dt,vz=(hit.z-previous.z)/dt
  const scale=sqrt(9.80665/g),period=(quill?.54:.34)*scale
  const slide=Math.min(.16*scale,hypot(vx,vz)/(.63*g))
  const stop=T+period
  const contacts=[{time:T,speed:track.impact,out:0,x:hit.x,z:hit.z,release:T,peak:0,apex:T}]
  return {contacts,stop,axisX:0,axisZ:0,at(t){
    if(t<T)return flight(t)
    const time=Math.max(0,Math.min(t-T,period)),u=clamp(time/period)
    const fade=1-smooth((u-.68)/.32)
    const damp=exp(-6.4*u)*fade
    const rocking=(cos(u*10)+.64*sin(u*10))*damp
    const flex=sin(u*15)*damp
    const fraction=slide?clamp(time/slide):1
    const dragTime=slide*fraction*(1-.5*fraction)
    return {...neutral,x:hit.x+vx*dragTime,z:hit.z+vz*dragTime,
      travelSpeed:hypot(vx,vz)*(1-fraction),
      yaw:hit.yaw+(hit.yaw-previous.yaw)/dt*dragTime,
      pitch:hit.pitch*rocking,bank:hit.bank*rocking,
      bend:hit.bend*rocking-.052*flex,twist:hit.twist*rocking+.046*flex}
  }}
}

// Illustrative material properties for a stone slab. Restitution decreases
// at high speeds. inertia is I/(m r²), 2/5 for a solid sphere, 2/3 for
// a thin shell. The very small tangent impulse is from local unevenness.
type Surface={low:number,fast:number,knee:number,contact:number,crush:number,inertia:number,resistance:number,slope:number,azimuth:number}
const surface:Record<string,Surface>={
  steel:     {low:.45,fast:.19,knee:11,contact:.00055,crush:.009,inertia:.4,resistance:.012,slope:.0046,azimuth:.12},
  wood:      {low:.57,fast:.25,knee:14,contact:.0016,crush:.036,inertia:.4,resistance:.021,slope:.0057,azimuth:.27},
  basketball:{low:.795,fast:.40,knee:18,contact:.01,crush:.25,inertia:2/3,resistance:.023,slope:.0035,azimuth:.17},
  tennis:    {low:.74,fast:.41,knee:19,contact:.005,crush:.32,inertia:2/3,resistance:.034,slope:.0041,azimuth:.21},
  ping:      {low:.85,fast:.47,knee:15,contact:.00089,crush:.19,inertia:2/3,resistance:.018,slope:.0031,azimuth:.08},
  marble:    {low:.21,fast:.041,knee:10,contact:.0044,crush:.006,inertia:.4,resistance:.063,slope:.0032,azimuth:.31},
}

type Arc=Contact & {
  angle:number,rotation:number,distance:number,speedX:number,spin:number,damping:number,loss:number
}
function slideDistance(v:number,damping:number,dt:number){
  return damping===0?v*dt:v*(-Math.expm1(-dt*damping))/damping
}
function bounce(track:Track,g:number):Motion{
  const m=surface[track.body.id]
  const R=track.body.diameter*.5,u=track.terminal,air=Number.isFinite(u)
  const k=air?g/(u*u):0
  const dx=-cos(m.azimuth),dz=-sin(m.azimuth)
  const contacts:Arc[]=[]
  let time=track.duration,speed=track.impact
  let distance=0,rotation=0,v=0,rim=0
  for(let n=0;n<64;n++){
    const e=m.fast+(m.low-m.fast)/(1+(speed/m.knee)**2)
    // End the contact sequence once another rebound cannot clear the
    // submillimetre roughness of the paving.
    const out=(e*speed)**2>2*g*.00075?e*speed:0
    const dwell=Math.min(m.contact,2*PI*R*m.crush/speed)
    const release=time+dwell
    // Integrate dv/dt=-g-kv² uphill and dv/dt=-g+kv² downhill.
    // Compute the *exact* next event so high velocities cannot tunnel
    // through the ground at 4x playback or when a frame is skipped.
    const angle=air?atan(out/u):0
    const peak=air?log1p((out/u)**2)/(2*k):out*out/(2*g)
    const rise=air?u/g*angle:out/g
    const fall=air?u/g*asinh(out/u):rise
    const apex=release+rise
    // An impulse at the contact patch couples translation and rotation.
    // Friction opposes the relative velocity there, limited by μJ_n.
    const normal=speed+out
    v+=m.slope*normal*(n===0?1:.23*cos(2.31*n))
    const tangent=(rim-v)*m.inertia/(1+m.inertia)
    const impulse=Math.max(-.38*normal,Math.min(.38*normal,tangent))
    v+=impulse
    rim-=impulse/m.inertia
    const duration=rise+fall
    const damping=duration?2*k*peak/duration:0
    contacts.push({time,speed,out,x:dx*distance,z:dz*distance,release,peak,apex,
      angle,distance,rotation,speedX:v,spin:rim/R,damping,loss:-Math.log(out?e:.12)})
    if(!out)break
    distance+=slideDistance(v,damping,duration)
    v*=exp(-damping*duration)
    rotation+=rim/R*duration
    time=apex+fall
    speed=air?out/hypot(1,out/u):out
  }
  const last=contacts[contacts.length-1]
  const decel=m.resistance*g
  const stop=last.release+Math.abs(last.speedX)/decel
  return {contacts,stop,axisX:dz,axisZ:-dx,at(t){
    if(t<track.duration){
      const {height,speed}=track.at(t)
      return {...neutral,height,vy:-speed}
    }
    let index=contacts.length-1
    while(index>0&&contacts[index].time>t)index--
    const c=contacts[index]
    const dt=Math.max(0,Math.min(t,stop)-c.release)
    let height=0,vy=0,squash=0,distance=c.distance,roll=c.rotation,speedX=c.speedX
    if(t<c.release){
      // Damped half-oscillation with the incoming and outgoing slopes.
      const width=c.release-c.time,f=clamp((t-c.time)/width)
      squash=c.speed*width/(2*R*PI)*sin(PI*f)*exp(-c.loss*f)
      if(!c.out)squash*=1-f
    }else if(c.out){
      distance+=slideDistance(c.speedX,c.damping,dt)
      speedX*=exp(-c.damping*dt)
      roll+=dt*c.spin
      const sinceTop=t-c.apex
      if(!air){
        height=c.peak-.5*g*sinceTop**2
        vy=-g*sinceTop
      }else if(sinceTop<0){
        const theta=Math.min(c.angle,-sinceTop*g/u)
        height=c.peak+Math.log(cos(theta))/k
        vy=u*Math.tan(theta)
      }else{
        const phase=sinceTop*g/u
        height=c.peak-Math.log1p(2*Math.sinh(phase*.5)**2)/k
        vy=-u*tanh(phase)
      }
    }else{
      // No-slip rolling, then static rest. The travelled arc determines
      // the orientation too, including when the timeline is scrubbed.
      speedX=Math.sign(c.speedX)*Math.max(0,Math.abs(c.speedX)-decel*dt)
      const travelled=.5*(speedX+c.speedX)*dt
      distance+=travelled
      roll+=travelled/R
    }
    return {...neutral,x:distance*dx,z:distance*dz,height:Math.max(0,height),
      vy,travelSpeed:Math.abs(speedX),roll,squash}
  }}
}

export function motion(track:Track,height:number,g:number,air:boolean):Motion{
  return track.body.id==='feather'||track.body.id==='paper'?settle(track,height,g,air):bounce(track,g)
}

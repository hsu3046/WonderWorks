// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, heightAt, smooth, type Break } from './swell.ts'

// Dimensions and rocker are shared by the mesh and the contact solver. The
// local origin is the board's centre. Its nose points along negative Z.
export const railWidth=.273, nose=1.103, tail=.94
export const rocker=(z:number)=>.014+Math.max(0,-z)**3*.093+Math.max(0,z)**3*.043
export const fullness=(z:number)=>Math.max(0,1-Math.abs(z/1.106)**2.33)
export const widthAt=(z:number)=>railWidth*fullness(z)**(z<0?.8:.52)*(.995-.15*smooth(.82,.947,z))
export const thickness=(z:number)=>.011+.022*fullness(z)
interface Drift {
  spot:Break; time:number; x:number; s:number; yaw:number
  speed:number; lean:number; pump:number; stroke:number
}

// Sample the running face over the entire wetted length. Forward pitch and
// rail roll are the two different Euler angles of the same tangent plane.
export function tangent(b:Drift) {
  const dx=Math.sin(b.yaw),ds=Math.cos(b.yaw)
  const y=(forward:number,right:number)=>heightAt(b.spot,
    b.x+forward*dx+right*ds,b.s+forward*ds-right*dx,b.time)
  const bow=y(.74,0), tail=y(-.83,0), port=y(-.06,-.21), star=y(-.06,.21)
  const front=(bow-tail)/1.57, across=(star-port)/.42
  const trim=.038+.016*clamp(b.speed/14)+.011*b.pump*Math.sin(b.stroke)
  return {
    pitch:Math.atan(front)+trim,
    roll:Math.atan(across/Math.sqrt(1+front*front))-.108*b.lean,
    // Store the forces in world directions so a steering change does not
    // rotate gravity with the fin.
    gradientX:front*dx+across*ds,gradientS:front*ds-across*dx,
  }
}

// Precompute 65 contact sites spanning the real outline of the shortboard.
// Check the underside for buoyant support and the deck for rail clearance.
const sections=[-1.10,-.94,-.75,-.56,-.36,-.16,.04,.24,.43,.61,.77,.878,.94]
const sites=sections.flatMap(z=>[-.985,-.72,0,.72,.985].map(side=>{
  const h=thickness(z)*(1-side*side)**.29
  return {x:widthAt(z)*side,z,side,rock:rocker(z),h}
}))
export function waterline(b:Drift,pitch:number,roll:number) {
  const cy=Math.cos(b.yaw),sy=Math.sin(b.yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const cr=Math.cos(roll),sr=Math.sin(roll)
  let keel=-Infinity,dry=-Infinity,port=-Infinity,star=-Infinity
  let portZ=0,starZ=0
  // Yaw, pitch and roll in the same order as Object3D's YXZ rotation.
  for(const p of sites){
    const x=p.x*cr-p.rock*sr, y=p.x*sr+p.rock*cr
    const f=-sp*y-cp*p.z
    const ordinate=cp*y-sp*p.z
    const wx=b.x+cy*x+sy*f, ws=b.s+cy*f-sy*x
    const mid=heightAt(b.spot,wx,ws,b.time)-ordinate
    const projected=p.h/Math.max(.47,cp*cr)
    const contact=mid+projected
    keel=Math.max(keel,contact)
    dry=Math.max(dry,mid-projected)
    if(p.z<-.44||p.z>.84)continue
    if(p.side<-.6&&contact>port){port=contact;portZ=p.z}
    if(p.side>.6&&contact>star){star=contact;starZ=p.z}
  }
  const draft=.021-.007*clamp((b.speed-4)/11)
  const support=Math.max(dry+.005,keel-draft)
  return {support,keel,minimum:dry+.0015,port,star,portZ,starZ}
}
export type Waterline=ReturnType<typeof waterline>

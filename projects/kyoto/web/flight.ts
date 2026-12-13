// SPDX-License-Identifier: GPL-3.0-only
export type SetInfo = { origin: number[]; shadows: number; far: number[][] }
export type Manifest = { textures: Record<string,[number,number,number,number]>; sets: SetInfo[] }
export const cuts = [3.25,10.35,17.05,21.85,31.95]
export const lap = 37
export const duration = lap*4
const accents = [
  [4,1,.17,-2.9], [21,.75,.08,2.7], [43,1,.19,3.3], [63,.68,.07,-2.5],
  [78,.8,.12,1.35], [90,1,.21,-3.9], [97,.63,.07,2.2], [113,.8,.08,1.8]
]

// Smooth speed cues integrate to zero displacement by the end of each accent.
function ramp(x:number, span:number) {
  const u = Math.max(0,Math.min(1,x/span))
  return [u*u*(3-2*u), x>=span ? x-span/2 : x*u*u*(1-u/2)]
}
export function motion(time:number, dramatic:boolean) {
  const t=time%lap
  const m={t, route:t, speed:1, bank:0, lens:1, blur:0}
  if (!dramatic) return m
  for (const [beat,amount,hold,roll] of accents) {
    const dt=t-beat*lap/120
    if(dt<=-hold-.37 || dt>=.685) continue
    const a=ramp(dt+hold+.37,.37), b=ramp(dt,.145), c=ramp(dt-.25,.435)
    const slow=a[0]-b[0], fast=b[0]-c[0], boost=(hold+.2575)/.395
    m.route+=amount*(boost*(b[1]-c[1])-(a[1]-b[1]))
    m.speed+=amount*(boost*fast-slow)
    m.bank=roll*amount*(fast-.42*slow)*Math.PI/180
    m.lens+=amount*(.083*slow-.074*fast)
    m.blur=.083*Math.max(0,m.speed-1)
    break
  }
  return m
}
export type Motion=ReturnType<typeof motion>

export function shots(m:Motion) {
  let shot=0
  for (let i=0;i<5;i++) {
    const d=m.route-cuts[i]
    if (Math.abs(d)<.125) {
      return {main:d<0?i:(i+1)%5, alt:d<0?(i+1)%5:i, blend:.5-Math.abs(d)/.25}
    }
    if (d>=0) shot=(i+1)%5
  }
  return {main:shot,alt:-1,blend:0}
}

export type ViewOffset = {x:number,y:number,z:number,zoom:number}
export const home:ViewOffset={x:0,y:0,z:0,zoom:1}
export class Flight {
  private readonly row = new Float64Array(12)
  constructor(private track:Float32Array) {
    if(track.length!==2220*29) throw Error('The camera path is invalid.')
  }
  private offset(frame:number,shot:number) {
    const i=frame*29
    if (this.track[i]===shot) return i+1
    return this.track[i+14]>0 && this.track[i+15]===shot ? i+16 : -1
  }
  camera(out:Float32Array,m:Motion,set:SetInfo,shot:number,mirror:boolean,width:number,
         yaw:number,pitch:number,blur:number,blend:number,offset:ViewOffset=home) {
    const sample=m.route*60, i=Math.floor(sample), u=sample-i
    const a=this.offset(i,shot), b=this.offset((i+1)%2220,shot)
    if(a<0 && b<0) throw Error('The camera path is missing transition data.')
    const row=this.row
    for(let k=0;k<12;k++) row[k]=this.track[(a<0?b:a)+k]*(1-u)+this.track[(b<0?a:b)+k]*u
    // Cast the original basis into world yaw and pitch. Turning remains level
    // even when the camera stopped looking vertically up the tower.
    const heading=Math.atan2(row[9],row[10])+yaw
    const tilt=Math.max(-1.567,Math.min(1.567,Math.asin(row[11])+pitch))
    const roll=Math.atan2(row[5],row[8])+m.bank
    const cy=Math.cos(heading),sy=Math.sin(heading),cp=Math.cos(tilt),sp=Math.sin(tilt)
    const lens=m.lens*offset.zoom, cb=Math.cos(roll)*lens,sb=Math.sin(roll)*lens
    out[0]=row[0]-set.origin[0]+offset.x
    out[1]=row[1]-set.origin[1]+offset.y
    out[2]=row[2]-set.origin[2]+offset.z
    out[4]=cy*cb-sy*sp*sb; out[5]=-sy*cb-cy*sp*sb; out[6]=cp*sb
    out[8]=-sy*sp*cb-cy*sb; out[9]=-cy*sp*cb+sy*sb; out[10]=cp*cb
    out[12]=sy*cp; out[13]=cy*cp; out[14]=sp; out[15]=1/(lens*lens)
    out[56]=set.origin[0]; out[57]=set.origin[1]; out[58]=set.origin[2]
    const ids=set.far[mirror?1:0]
    let l=0,h=ids.length-1
    while(l+1<h) {
      const mid=(l+h)>>1
      if(ids[mid]<=sample) l=mid
      else h=mid
    }
    for(let side=0;side<2;side++) {
      const idx=side?h:l, o=16*(side+1), p=this.offset(ids[idx],shot)
      for(let k=0;k<3;k++) {
        out[o+k]=this.track[p+k]-set.origin[k]
        out[o+4+k]=this.track[p+3+k]*.84
        out[o+8+k]=this.track[p+6+k]*.84
        out[o+12+k]=this.track[p+9+k]
      }
    }
    out[48]=shot; out[49]=m.t; out[50]=+mirror; out[51]=width
    out[52]=l; out[53]=h; out[54]=Math.max(0,Math.min(1,(sample-ids[l])/(ids[h]-ids[l])))
    out[55]=Math.max(m.blur,blur); out[59]=blend
  }
}

// Convert exported AABBs once. Expand bounds to include the full foliage and traffic motion.
export function bounds(data:ArrayBuffer) {
  const b=new Float32Array(data)
  for(let j=0;j<b.length;j+=8) {
    const cars=b[j+3]>170
    for(let k=j+2;k<j+5;k++) {
      const low=b[k],high=b[k+3]
      b[k]=(low+high)*.5
      b[k+3]=(high-low)*.5+(cars && k===j+2 ? 9.2 : .12)
    }
  }
  return b
}

const planes=new Float32Array(15)
export function visible(pass:GPURenderPassEncoder,b:Float32Array,cam:Float32Array,world=false) {
  const flip=cam[50]?-1:1
  for(let k=0;k<3;k++) {
    const f=k===2?flip:1, x=cam[4+k]*f,y=cam[8+k]*f,z=cam[12+k]*f
    planes[k]=z*1.125+x; planes[k+3]=z*1.125-x
    planes[k+6]=z*.632813+y; planes[k+9]=z*.632813-y; planes[k+12]=z
  }
  const ox=cam[0]+(world?cam[56]:0),oy=cam[1]+(world?cam[57]:0)
  const oz=cam[2]*flip+(world?cam[58]:0)
  const emit=(length:number,first:number)=>{
    if(world) pass.draw(length,1,first)
    else pass.drawIndexed(length,1,first)
  }
  let first=0,length=0
  for(let j=0;j<b.length;j+=8) {
    const x=b[j+2]-ox,y=b[j+3]-oy,z=b[j+4]-oz
    let inside=true
    for(let p=0;p<15;p+=3) {
      const a=planes[p], v=planes[p+1], c=planes[p+2]
      if(x*a+y*v+z*c+Math.abs(a)*b[j+5]+Math.abs(v)*b[j+6]+Math.abs(c)*b[j+7]<0) {
        inside=false
        break
      }
    }
    if(inside) {
      if(!length) first=b[j]
      length=b[j]+b[j+1]-first
    } else if(length && b[j]+b[j+1]-first-length>1536) {
      emit(length,first); length=0
    }
  }
  if(length) emit(length,first)
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { parcel, release } from './current.ts'
import { spill } from './spill.ts'
import type { Whitewater } from './whitewater.ts'
import { dice } from './detail.ts'
import { clamp, filmAt, fold, heightAt, sectionAt, smooth, surface } from './swell.ts'
import { rocker, widthAt } from './hull.ts'
import type { Shared } from './ocean.ts'
import type { CrestMask } from './occlusion.ts'
import type { Ride } from './ride.ts'
import sprayVert from './glsl/spray.vert?raw'
import sprayFrag from './glsl/spray.frag?raw'
import ribbonVert from './glsl/ribbon.vert?raw'
import ribbonFrag from './glsl/ribbon.frag?raw'

const rows=322, cols=16, step=.207
const total=47800
export function spray(scene:T.Scene, shared:Shared, wash:Whitewater,mask:CrestMask) {
  const fluid=spill(scene,shared,wash,mask), jet=parcel()
  // A single veil of spindrift follows the wind off the top of the wave.
  const sheets = new T.BufferGeometry()
  const coords=new Float32Array(rows*cols*3), traces=new Float32Array(coords.length)
  const index:number[]=[]
  for(let j=0;j<rows-1;j++) for(let i=0;i<cols-1;i++) {
    const a=j*cols+i, k=a+cols
    index.push(a,k,a+1,a+1,k,k+1)
  }
  sheets.setIndex(index)
  sheets.setAttribute('position', new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage))
  sheets.setAttribute('trace', new T.BufferAttribute(traces,3).setUsage(T.DynamicDrawUsage))
  const spindrift=new T.Mesh(sheets,new T.ShaderMaterial({uniforms:shared,
    vertexShader:ribbonVert,fragmentShader:ribbonFrag,side:T.DoubleSide,forceSinglePass:true,
    transparent:true,depthWrite:false}))
  spindrift.frustumCulled=false
  spindrift.renderOrder=3
  scene.add(spindrift)

  const points = new T.BufferGeometry()
  const vertices=new Float32Array(total*3)
  const launch=new Float32Array(total*4), drop=new Float32Array(total*4)
  points.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage))
  points.setAttribute('launch',new T.BufferAttribute(launch,4).setUsage(T.DynamicDrawUsage))
  points.setAttribute('droplet',new T.BufferAttribute(drop,4).setUsage(T.DynamicDrawUsage))
  const pixels={value:400}
  const drops=new T.Points(points,new T.ShaderMaterial({
    uniforms:{...shared,...mask,pixels},vertexShader:sprayVert,fragmentShader:sprayFrag,
    transparent:true,depthWrite:false,
  }))
  drops.frustumCulled=false
  drops.renderOrder=4
  scene.add(drops)
  const tip = {x:0,y:0,edge:0,sheet:0}
  let cursor=0, previous=-1, rng=dice(64)
  function add(x:number,y:number,z:number,vx:number,vy:number,vz:number,t:number,life:number,size:number,style:number,opacity:number){
    const i=cursor
    cursor=(cursor+1)%total
    vertices[3*i]=x;vertices[3*i+1]=y;vertices[3*i+2]=z
    launch[4*i]=vx;launch[4*i+1]=vy;launch[4*i+2]=vz;launch[4*i+3]=t
    drop[4*i]=life;drop[4*i+1]=size;drop[4*i+2]=style;drop[4*i+3]=opacity
  }
  function reset(){wash.clear();cursor=0;previous=-1;rng=dice(64);drop.fill(0)}
  const randomCount=(n:number)=>Math.floor(n+rng())
  function update(b:Ride, resolution:number) {
    pixels.value=resolution*.5
    if(b.time<previous) reset()
    const init=previous<0
    const dt=init?.84:Math.min(.1,b.time-previous)
    previous=b.time
    wash.update(b.spot,b.s,b.time,dt)
    fluid.update(b)
    const t=b.time, focus=Math.floor(b.s/step)
    for(let j=0;j<rows;j++){
      const s=(focus+j-38)*step+.0026*Math.max(0,j-165)**2
      const w=sectionAt(b.spot,s,t)
      const distance=s-b.s
      const {gust,vent,surge,breakup,spill}=w.crest
      const power=w.white*smooth(-8,-3,distance)*smooth(118,81,distance)
      const amount=(.095+.63*w.throw+.294*w.shape)*power
      const flow=smooth(65,29,distance)
      const h=w.height
      const dense=smooth(.41,.97,w.curl)
      const fall=w.impact
      const jets=smooth(.13,.86,.44*spill+.64*vent+.27*gust)
      const drift=(.18+.84*gust+.25*w.throw)*power*(.186+.31*w.shape+.67*w.throw)
      const film=filmAt(w)
      const crest=fold(w,3.88,tip,film), thickness=.59+.114*h
      for(let i=0;i<cols;i++){
        const u=i/(cols-1), twist=.063*Math.sin(2.98*s-5.81*t+u*2.11)+.04*Math.sin(7.5*s-6*t)
        const k=(j*cols+i)*3
        coords[k]=crest.x-u*thickness*(1.31+.89*gust)+twist*u
        coords[k+1]=crest.y-.053+u*thickness*(1.1+.97*gust-1.03*u)+twist*.73
        coords[k+2]=-s+twist*u
        traces[k]=s
        traces[k+1]=u
        traces[k+2]=drift*.76
      }
      for(let i=randomCount(dt*flow*drift*(197+176*w.throw));i>0;i--){
        const mist=rng()<.18
        const vx=-.42-(1.87+2.34*gust)*rng()
        const vy=.96+(1.64+2.57*gust)*rng()
        add(crest.x+(rng()-.28)*(.087+w.crest.rim*h+.16*h*w.throw),crest.y+.172*(rng()-.49),-s+(rng()-.5)*step,
          vx,vy,-1.1-.37*surge+(rng()-.5)*2.72,t-dt*rng(),.41+.58*rng(),
          mist?.103+.62*rng():.005+.031*rng()**3,mist?3+rng():-1,(mist?.176:.94)*drift)
      }
      // Chop scuffs a short, windblown fringe off the rolling edge even
      // before it breaks. Keep the upper droplets turning with the lip.
      const fringe=amount*flow*(.36+.72*vent+.47*gust+.46*(film?.air??0))
      const nearby=smooth(22,7,distance)
      for(let i=randomCount(dt*fringe*(271+nearby*396));i>0;i--){
        const u=.25+.75*Math.sqrt(rng())
        const p=fold(w,4-u,tip,film)
        const r=.15+.24*w.crest.rim*h, thin=rng()<.14
        const skew=(rng()-.5)*2
        const theta=u*w.crest.angle*(1-(film?.retreat??0)*u*u)
        const vx=(1.47+2.31*rng())*Math.cos(theta)+skew*1.63
        const vy=1.38-2.09*Math.sin(theta)+3.48*(rng()-.39)
        add(p.x+r*skew*.27,p.y+r*(rng()-.51)*.39,-s+(rng()-.5)*step,
          vx,vy,-1.05+2.28*skew,t-dt*rng(),.16+.24*rng(),
          thin?.115+.37*rng():.005+.025*rng()**2,thin?3+rng():-1,
          (thin?.235:.83)*fringe)
      }
      // Only a closing pocket sheds a cluster of pearls. Its momentum
      // points back into the curl. Fine drops blow sideways and disperse.
      if(breakup>0&&flow>0){
        const p=release(w,jet)
        const count=randomCount(dt*flow*power*p.mass*(96+154*jets))
        for(let i=0;i<count;i++){
          const mist=rng()<.089, size=rng()
          const side=(rng()-.5)*2
          const life=Math.min(.38,p.flight+.04)*(.54+rng()*.54)
          const speed=mist?.39:.68+.26*size
          add(p.x+(rng()-.5)*h*w.crest.rim,p.y+.17*(rng()-.4),-s+side*.14,
            p.vx*speed+(rng()-.42)*3.4,p.vy*speed+.46+(rng()-.5)*3.4,p.vz+side*2.64,
            t-dt*rng(),life,mist?.08+.32*size:.006+.029*size**2,mist?3+rng():-1,
            (mist?.18:.76)*p.mass)
        }
      }
      if(fall>.22&&distance>17){
        const p=fold(w,2.25,tip)
        const foot=p.x+.22+.12*h
        const y=surface(w,foot)
        for(let i=randomCount(dt*(27+57*jets)*flow*breakup*fall*dense*amount*smooth(17,34,distance));i>0;i--){
          const mist=rng()<.52
          const intensity=dense*smooth(.23,.81,fall)*(.55+.52*jets)
          const width=.8+1.81*rng()
          const at=foot+(rng()-.44)*width
          add(at,y+.088,-s+.38-rng(),(rng()-.32)*3.91,.74+(1.47+2.67*intensity)*rng(),1.9-rng()*4,
            t-dt*rng(),.34+.41*rng(),mist?.32+rng()*.87:.024+rng()*.091,
            mist?1+rng():0, (mist?.118:.69)*intensity)
        }
      }
    }
    // Throw low fans of water back up from the point the falling sheet
    // actually reaches. The instantaneous lip may already be metres away.
    for(const p of wash.arriving){
      const power=p.power*smooth(35,20,p.s-b.s)*smooth(-8,-4,p.s-b.s)
      for(let i=randomCount(8*power);i>0;i--){
        const a=rng()*Math.PI*2, dx=Math.cos(a), dz=Math.sin(a)
        const plume=rng()<.148
        const r=.022+.31*rng(),v=.51+(1.87+2.36*power)*rng()
        const loft=.38+(1.96+3.58*power)*rng()**1.68
        add(p.x+dx*r,p.y+.04,-p.s+dz*r,1.14+.16*p.vx+dx*v,loft,dz*v-.54,p.time,
          .19+rng()*.45,plume?.15+.54*rng():.006+.041*rng()**2,plume?1+rng():0,
          plume?.071+.079*power:.44+.38*rng())
      }
    }
    // Launch water only from the submerged part of the real outline.
    const speed=clamp(b.speed/12,.22,1.4)
    const dx=Math.sin(b.yaw),ds=Math.cos(b.yaw)
    const cp=Math.cos(b.pitch),sp=Math.sin(b.pitch),cr=Math.cos(b.roll),sr=Math.sin(b.roll)
    const splash=b.splash, turn=Math.abs(b.lean)
    const count=randomCount(dt*(4080*speed*b.wet*(.7+.3*b.load)+6700*splash))
    for(let i=0;i<count;i++){
      const burst=rng()<splash
      const side=rng()<(burst?.5:(.11+b.port)/(.22+b.port+b.star))?-1:1
      const mist=rng()<.086
      const load=side<0?b.port:b.star
      const power=clamp(.235+.48*turn+.24*load+.61*splash,.21,1.65)
      const local=side<0?b.portZ:b.starZ
      const rear=burst?rng()*1.52-.66:clamp(local-.25+rng()*.66,-.46,.89)
      const rail=side*widthAt(rear)*(.946+.15*rng()),crown=rocker(rear)
      const edge=rail*cr-crown*sr
      const forward=-rear*cp-(rail*sr+crown*cr)*sp
      const momentum=power*speed*(.53+rng()**1.5*1.73)
      const vx=side*(momentum*2.34+.46)*ds+1.05*dx
      const vy=momentum*(1.44+1.43*rng())+.31+1.85*Number(burst)-.27*side+.38*b.bedVelocity
      const age=rng()*dt
      const x=b.x+dx*forward+ds*edge-(dx*b.speed+b.drift)*age
      const s=b.s+forward*ds-edge*dx-age*ds*b.speed
      const y=heightAt(b.spot,x,s,t-age)
      add(x,y+.008+(.018+.08*splash)*rng(),-s,vx,vy,.62+1.44*rng()+side*dx,t-age,
        .168+.31*rng()+.085*power,mist?.078+.217*rng():.004+.018*rng()**3,mist?1+rng():0,
        mist?.37:.47+.5*rng())
    }
    if(b.wipe>0){
      // Secondary impact when the swimmer, then the shoulders hit water.
      const age=1.64-b.wipe
      const burst=smooth(.08,.39,age)*smooth(.91,.41,age)+.29*smooth(1.03,1.32,age)*smooth(1.62,1.4,age)
      for(let i=randomCount(dt*burst*4650);i>0;i--){
        const angle=rng()*Math.PI*2
        const radius=.24+.48*rng()
        const ax=Math.cos(angle),az=Math.sin(angle)
        const x=b.x+.68*ds+.69*dx+radius*ax,s=b.s+.69*ds-.68*dx-radius*az
        const y=heightAt(b.spot,x,s,t)
        const mist=rng()<.213,v=.95+rng()*1.75
        add(x,y+.03,-s,ax*v,1.51+3.65*rng(),az*v,t-dt*rng(),.24+.39*rng(),
          mist?.13+.23*rng():.005+.021*rng(),mist?1+rng():0,mist?.32:.76)
      }
    }
    for(const attr of [...Object.values(points.attributes),...Object.values(sheets.attributes)]) attr.needsUpdate=true
  }
  return {update,reset,material:drops.material}
}

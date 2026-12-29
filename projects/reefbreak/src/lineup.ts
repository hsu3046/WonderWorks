// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { SkinMaps } from './kit.ts'
import * as T from 'three'
import { athlete } from './athlete.ts'
import { visitorBoard } from './board.ts'
import { dice } from './detail.ts'
import { cetacean, type MarineModels } from './marine.ts'
import type { ocean } from './ocean.ts'
import { begin, type Ride } from './ride.ts'
import { heightAt, sectionAt, smooth, surface, tau } from './swell.ts'

// Use the breaker's point sprites for whitewater, fine drops and mist.
// Reconstruct launches from the encounter clock so a paused redraw is stable.
function plumes(scene:T.Scene,material:T.ShaderMaterial,splashes:T.Vector4[]){
  const geo=new T.BufferGeometry()
  const capacity=4096
  function channel(name:string,width:number){
    const attr=new T.BufferAttribute(new Float32Array(capacity*width),width).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name,attr)
    return attr
  }
  const vertex=channel('position',3), launch=channel('launch',4), drop=channel('droplet',4)
  const spray=new T.Points(geo,material)
  spray.name='offshore-spray'
  spray.frustumCulled=false
  spray.renderOrder=4
  scene.add(spray)
  const rng=dice(722)
  const drops=Array.from({length:1100},()=>{
    const a=rng()*tau, r=.32+1.67*rng()
    const mist=rng()<.28
    return {dx:r*Math.cos(a),ds:r*Math.sin(a),speed:1.26+3.02*rng(),delay:.36*rng(),
      size:mist?.23+.49*rng():.009+.044*rng()**3,style:mist?1+rng():-1}
  })
  let count=0, rings=0
  function splash(x:number,y:number,s:number,age:number,scale:number){
    if(age<0||age>1.6*scale)return
    splashes[rings++].set(x,s,age/scale,scale*scale)
    for(let i=0;i<(scale>1?1100:210);i++){
      const d=drops[i], t=age-scale*d.delay
      const mist=d.style>0
      const life=scale*(mist?.86:.212*d.speed)
      if(t<0||t>=life)continue
      vertex.setXYZ(count,x+.36*d.dx*scale*scale,y+.03,-s-.36*d.ds*scale*scale)
      launch.setXYZW(count,d.dx*scale,d.speed*scale*(mist?.52:1),-d.ds*scale,material.uniforms.clock.value-t)
      drop.setXYZW(count++,life,d.size*scale,d.style,mist?.44:.91)
    }
  }
  function trail(x:number,y:number,s:number,a:number,j:number){
    const d=drops[j], mist=d.style>0
    vertex.setXYZ(count,x,y+.04,-s)
    launch.setXYZW(count,d.dx*.42,(mist?.34:.62)*d.speed,d.ds,material.uniforms.clock.value-.41*a)
    drop.setXYZW(count++,.41,d.size*.8,d.style,mist?.52:.84)
  }
  function flush(){
    for(let i=rings;i<splashes.length;i++)splashes[i].w=0
    rings=0
    geo.setDrawRange(0,count)
    spray.visible=count>0
    if(!count)return
    for(const attr of [vertex,launch,drop]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,count*attr.itemSize)
      attr.needsUpdate=true
    }
    count=0
  }
  return {trail,splash,flush}
}

function surfer(geometry:T.BufferGeometry,skin:SkinMaps,board:T.Mesh,i:number){
  const bib=i?36:21
  const body=athlete(geometry,skin,bib)
  const group=new T.Group()
  const deck=visitorBoard(board,bib)
  group.name='surfer-'+bib
  group.add(deck,body.mesh)
  const stance=begin(0,true)
  return {group,body,stance}
}

// Anchor an encounter in world space when it starts. Once airborne the
// animal follows its own path, even if the player wipes out or hits Fever.
function encounter(period:number,first:number,lead:number){
  let cycle=-1, anchor=0, ride:Ride|undefined
  return (b:Ride)=>{
    const n=Math.floor((b.time-first)/period)
    const age=b.time-first-n*period
    if(n!==cycle||b!==ride){
      ride=b
      cycle=n
      anchor=b.s+lead-age*b.spot.pace
    }
    return {age,s:anchor,n}
  }
}

export function lineup(scene:T.Scene,geometry:T.BufferGeometry,skin:SkinMaps,board:T.Mesh,models:MarineModels,
    wakes:ReturnType<typeof ocean>['wakes'],material:T.ShaderMaterial){
  const boats=models.boats
  const riders=[surfer(geometry,skin,board,0),surfer(geometry,skin,board,1)]
  const pod=[3,2.8,2.4].map(length=>cetacean(models.dolphin,length))
  const whale=cetacean(models.humpback,16)
  const orca=cetacean(models.orca,8)
  const spray=plumes(scene,material,wakes.splashes)
  const jump=encounter(8.7,.22,49),breach=encounter(8.9,4.7,51)
  scene.add(...boats,...riders.map(r=>r.group),...pod.map(d=>d.mesh),whale.mesh,orca.mesh)

  function update(b:Ride){
    const {time:t,s,spot}=b
    const offset=(spot.seed%997)/997*tau
    // Wrap only outside the view. Different headings, hulls and
    // distances keep successive boats from sailing in formation.
    boats.forEach((boat,i)=>{
      const speed=i?-4.8:1.8
      const course=(i?279:110)+speed*t
      const station=course+420*Math.ceil((s-46-course)/420)
      const range=station-s
      boat.visible=range<348
      wakes.boats[i].set(0,0,0,0)
      if(!boat.visible)return
      // Keep separate sailing lanes. The bow follows the course tangent.
      const turn=i?.087:.092
      const phase=turn*t+.24*Math.sin(offset)+i*1.18
      const x=(i?-53:-82)+(i?-8:11)*Math.sin(phase)
      const heading=Math.atan2(speed,(i?-8:11)*turn*Math.cos(phase))
      const heave=.072*Math.sin(1.32*t+i)+.042*Math.sin(1.94*t+offset)
      boat.position.set(x,heave-14*smooth(260,347,range),-station)
      if(range<260)wakes.boats[i].set(x,station,Math.cos(heading),Math.sin(heading))
      boat.rotation.set((i?.009:.115)+.028*Math.sin(1.19*t),heading,
        .016*Math.cos(1.32*t+i),'YZX')
    })

    // Follow the secondary reef. Sample both ends and both rails to pick
    // up its changing slope while leaning and trimming across the face.
    riders.forEach(({group,body,stance},i)=>{
      const travel=44+54*i+5.68*t
      const station=travel+108*Math.ceil((s-6-travel)/108)
      const range=station-s
      group.visible=range>-5&&range<98
      if(!group.visible)return
      const phase=1.53*t+3*i+offset
      const face=sectionAt(spot,station,t)
      const x=face.innerX+1.16+1.63*Math.sin(phase)
      const yaw=.44*Math.cos(phase)-.14*Math.cos(.096*station-.89*t)
      const dx=Math.sin(yaw),ds=Math.cos(yaw)
      const y=surface(face,x)
      const pitch=Math.atan((heightAt(spot,x+.8*dx,station+.8*ds,t)-heightAt(spot,x-.8*dx,station-.8*ds,t))/1.6)
      const bank=Math.atan((surface(face,x+.3)-surface(face,x-.3))/.6)
      const fade=smooth(-5,2,range)*smooth(98,72,range)
      group.position.set(x,y*smooth(178,42,range)+.06-2.6*(1-fade),-station)
      group.rotation.set(pitch+.044,-yaw,bank-.095*Math.sin(phase),'YXZ')
      stance.time=t
      stance.lean=-.76*Math.sin(phase)
      stance.roll=group.rotation.z
      stance.pitch=pitch
      stance.crouch=.43*smooth(.25,1,-Math.sin(phase))
      stance.pump=.31
      stance.stroke=4*t
      body.pose(stance)
      for(let j=0;j<64&&fade===1;j++){
        const a=(j/64+t*1.74)%1
        const side=j%2?1:-1
        const px=x-(.64+2.7*a)*dx+side*(.15+.73*a)
        const ps=station-(.64+2.7*a)*ds
        const h=heightAt(spot,px,ps,t)*smooth(178,42,range)
        spray.trail(px,h,ps,a,j)
        spray.trail(px,h,ps,a,j+64)
      }
    })

    const school=jump(b)
    pod.forEach(({mesh,phase},i)=>{
      const age=school.age-i*.31
      const flight=1.34+.14*(i%2)+.09*Math.sin(school.n+offset), from=18.4-.69*i
      const start=school.s-4.5*i
      const vx=-6.2,vs=3.4+1.9*Math.sin(school.n+offset)
      const x=from+vx*age,z=start+vs*age
      mesh.visible=age>-.27&&age<flight+.33
      if(age<-.27||age>flight+1.5)return
      const y0=heightAt(spot,from,start,t-age)
      const y1=heightAt(spot,from+vx*flight,start+vs*flight,t-age+flight)
      const vy=4.905*flight+(y1-y0)/flight
      mesh.position.set(x,y0+age*(vy-4.905*age),-z)
      mesh.rotation.set(.21*Math.sin(age*4),Math.atan2(vs,vx),Math.atan2(vy-9.81*age,7.42),'YZX')
      phase.value=6.8*age
      spray.splash(from,y0,start,age,.81)
      spray.splash(from+vx*flight,y1,start+vs*flight,age-flight+.14,.92)
    })

    // Alternate the slower rolling humpback with a shorter orca leap.
    const event=breach(b)
    const isOrca=event.n%2!==0
    const animal=isOrca?orca:whale
    const a=event.age-(isOrca?.56:.84)
    const x=(isOrca?-22:-26)+2.6*Math.cos(event.n+offset),z=event.s
    const vx=isOrca?6.2:4.6, vy=isOrca?7.22:8.8
    const flight=2*vy/9.81
    whale.mesh.visible=orca.mesh.visible=false
    if(a<flight+(isOrca?.56:.92)){
      animal.mesh.visible=true
      animal.mesh.position.set(x+vx*a,a*(vy-4.905*a),-z-1.26*a)
      const roll=isOrca?.38:1.52
      const pitch=isOrca?Math.atan2(vy-9.81*a,vx):1.09-1.87*smooth(.09,2.09,a)
      animal.mesh.rotation.set(.11+roll*smooth(.31,flight+.25,a),Math.atan2(1.26,vx),pitch,'YZX')
      animal.phase.value=(isOrca?5.2:3.6)*a
    }
    spray.splash(x,0,z,a+.21,isOrca?1.35:1.88)
    spray.splash(x+vx*flight,0,z+1.26*flight,a-flight+.17,isOrca?1.72:2.43)
    spray.flush()
  }
  return update
}

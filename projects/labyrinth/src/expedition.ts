// SPDX-License-Identifier: GPL-3.0-only
import { Mesh, Vector3, PerspectiveCamera, Points, Scene, type Material, type WebGLRenderer } from 'three'
import { newGame, LANTERN, TICK, step, type Movement } from './game.ts'
import { makePlan, EYE, elevation, type Size, clamp } from './maze.ts'
import { REVEAL, seaView, exitLight } from './arrival.ts'
import { lens } from './lens'
import { traces } from './traces'
import { createWorld } from './world'
import { createSpoils } from './spoils'
import type { Maps } from './maps'
import { field, instrumentPanel, select } from './interface'

export type Environment = {
  renderer: WebGLRenderer
  maps: Maps
  motion: MediaQueryList
  tiny: boolean
  manual: boolean
  smooth: boolean
}

const freshLuck=()=>crypto.getRandomValues(new Uint32Array(1))[0]

export function expedition(env:Environment, seed:number, size:Size) {
  const {renderer,maps,motion,tiny,manual,smooth}=env
  const camera=new PerspectiveCamera(59,1,.045,38)
  const scene=new Scene()
  const g=newGame(makePlan(seed,size),manual?seed:freshLuck())
  const world=createWorld(scene,g.plan,maps,g.smashed,tiny && !manual)
  const spoils=createSpoils(scene,g,world)
  const marks=traces(scene,g,maps,world.viewport,world.markedStone)
  let pointerX=.5,pointerY=.5
  const optics=lens(renderer,camera,scene,world)
  const hud=instrumentPanel(g,maps.stamp.image,()=>pick(pointerX,pointerY))
  const quality=select<HTMLSelectElement>('quality')
  let width=0,height=0,aa=false
  let carry=0, detail=1, expensive=0, inexpensive=0, lastScene=0
  let rendered={x:g.x,z:g.z,yaw:g.yaw,pitch:g.pitch,time:0}
  let settling=-2,wound=0
  function resize(moving=false) {
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    camera.aspect=w/h
    camera.fov=clamp(71 - (camera.aspect-1)*(camera.aspect<1?46:19),58,98)
    camera.updateProjectionMatrix()
    const high=quality.value==='high', fast=quality.value==='fast'
    const dense=devicePixelRatio>1.45 && Math.min(w,h)<901
    let limit=dense ? 1350000 : 2740000
    let ratio=Math.min(devicePixelRatio,2)
    if (!manual) {
      if(high) limit=dense?2130000:4600000
      else if(tiny) limit=moving?106000:1250000
      else if(fast) limit=845000
      ratio=Math.min(ratio,Math.sqrt(limit/(w*h)))*(tiny || high ? 1 : detail)
    }
    const x=Math.max(1,Math.round(ratio*w)),y=Math.max(1,Math.round(ratio*h))
    const enable=smooth && (manual || high || (!tiny && !fast && detail>.88 && !dense))
    if (x===width && y===height && aa===enable) return
    width=x;height=y;aa=enable
    renderer.setSize(x,y,false)
    optics.resize(x,y,enable)
  }
  function settings() {
    world.inMotion.value=false
    world.brightness.value=field('brightness').valueAsNumber/100
    world.gems.value=Number(field('gems').checked)
    optics.invalidate()
    resize()
  }
  function tick(elapsed:number, move:Movement, turn?:(dt:number)=>void) {
    carry+=elapsed
    while (carry+1e-10>=TICK) {
      if(g.escaped) {
        g.arrival=Math.min(REVEAL,g.arrival+TICK)
        g.time+=TICK
      } else {
        turn?.(TICK)
        step(g,move)
      }
      carry-=TICK
    }
  }
  // Retain the screen coordinate while idle. Reproject it for every camera
  // turn, aspect change and walking step, including the reflected floor pass.
  const beam=new Vector3()
  function pointAt(u:number,v:number) {
    pointerX=u
    pointerY=v
  }
  function pose() {
    let bob=0, roll=0
    if(field('bob').checked) {
      const motion=Math.min(1,Math.hypot(g.vx,g.vz)/3.2)
      bob=(-.016*Math.cos(g.stride*Math.PI*2)+.004)*motion
      roll=.0035*Math.sin(g.stride*Math.PI)*motion
    }
    if(g.escaped) {
      const end=seaView(g,camera.aspect,motion.matches)
      camera.rotation.set(end.pitch,-end.yaw,roll*end.steady,'YXZ')
      camera.position.set(end.x,end.y+bob*end.steady,end.z)
      world.reveal.value=motion.matches?0:g.arrival
    } else {
      camera.rotation.set(g.pitch,-g.yaw,roll,'YXZ')
      camera.position.set(g.x,EYE+elevation(g.plan.gate,g)+bob,g.z)
    }
    if(g.tool===LANTERN && !g.escaped) {
      beam.set(pointerX*2-1,1-pointerY*2,.5).applyMatrix4(camera.projectionMatrixInverse)
        .normalize().applyQuaternion(camera.quaternion)
      world.lanternOrigin.value.copy(camera.position)
      world.lantern.value.set(beam.x,beam.y,beam.z,1)
    } else world.lantern.value.w=0
    const {approach,clarity,glare,fade}=exitLight(g,motion.matches)
    const facing=Math.cos(camera.rotation.y+g.plan.gate.dir*Math.PI/2)*Math.cos(camera.rotation.x)
    world.exitLight.value.set(approach,clarity,glare*clamp((facing-.35)/.6,0,1),fade)
    world.clock.value=motion.matches?0:g.time
    marks.update()
    spoils.update(camera)
    hud()
  }
  // Use the camera that drew the visible frame. CSS coordinates are independent
  // of the render scale, and the quaternion includes the slight walking roll.
  function pick(u:number,v:number) {
    const {x,y:eye,z}=camera.position
    const dir=new Vector3(2*u-1,1-2*v,.5).applyMatrix4(camera.projectionMatrixInverse)
      .normalize().applyQuaternion(camera.quaternion)
    const horizontal=Math.max(1e-9,Math.hypot(dir.x,dir.z))
    return {x,z,eye,dx:dir.x/horizontal,dz:dir.z/horizontal,slope:dir.y/horizontal}
  }
  function paint(now:number,dirty:boolean) {
    if(wound!==g.wound) {dirty=true;wound=g.wound}
    const moved=rendered.x!==g.x || rendered.z!==g.z || rendered.yaw!==g.yaw || rendered.pitch!==g.pitch
    if(moved || dirty || rendered.time<g.lastAction+.61) settling=g.time
    const active=g.time-settling<.22 || spoils.moving()
    const slow=tiny && !manual && quality.value!=='high'
    if(!dirty && !moved && !active && !g.escaped && (motion.matches || slow) && rendered.time-settling>.22) {
      hud()
      return
    }
    if(!manual && !tiny && quality.value!=='high' && lastScene>0 && now-lastScene<320) {
      expensive = now-lastScene>28 ? expensive+1:0
      inexpensive = now-lastScene<19 ? inexpensive+1:0
      if (expensive>=9) {
        expensive=0
        detail=Math.max(.56,detail-.11)
      } else if(inexpensive>=110) {
        inexpensive=0
        detail=Math.min(1,detail+.055)
      }
    }
    lastScene=now
    world.inMotion.value=slow && (g.escaped ? g.arrival<REVEAL-.85 : active)
    resize(world.inMotion.value)
    pose()
    optics.draw()
    rendered={x:g.x,z:g.z,yaw:g.yaw,pitch:g.pitch,time:g.time}
  }
  // Dispose the renderer's resources while the current context owns them.
  // Geometry, canvas data and game state survive a transient context loss.
  function release() {
    world.releaseLevels()
    const materials=new Set<Material>()
    scene.traverse(obj=>{
      if(!(obj instanceof Mesh || obj instanceof Points)) return
      obj.geometry.dispose()
      if ('isInstancedMesh' in obj && 'dispose' in obj && typeof obj.dispose==='function') obj.dispose()
      for(const item of Array.isArray(obj.material)?obj.material:[obj.material]) materials.add(item)
    })
    for (const item of materials) item.dispose()
    world.lamps.map.dispose()
    world.lamps.floor.texture.dispose()
    world.lamps.foot.texture.dispose()
    optics.dispose()
    renderer.renderLists.dispose()
  }
  function dispose() {
    release()
    scene.clear()
  }
  settings()
  pose()
  return {spoils,g,renderer,camera,scene,world,marks,optics,pose,pick,pointAt,hud,paint,tick,settings,release,dispose}
}
export type Expedition=ReturnType<typeof expedition>

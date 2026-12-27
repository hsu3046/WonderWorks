// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { banks } from './cabinets'
import { artwork } from './graphics'
import { room } from './room'
import { loadKitten } from './kitten'
import { studio } from './sculpt'
import { spawn } from './layout'
import { warm } from '../runtime/quality'
import type { Shop } from './shop'
export async function build(canvas:HTMLCanvasElement,shop:Shop){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.info.autoReset=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.012,24)
  camera.position.set(spawn.x,spawn.y,spawn.z)
  camera.rotation.order='YXZ'
  camera.rotation.set(-.094,spawn.yaw,0)
  const env=studio(renderer)
  scene.background=new T.Color('#e9efef')
  scene.environment=env.texture;scene.environmentIntensity=.718
  const sky=new T.HemisphereLight(0xfafcff,0xf3efe9,1.11)
  const sun=new T.DirectionalLight(0xfff9ee,.54);sun.position.set(2,5,1)
  const rim=new T.DirectionalLight(0xe9f7ff,.348);rim.position.set(-2,1,-3)
  scene.add(sky,sun,rim)
  const [ground,forest,seasons,cabinets,bakery,neighbors,reflection,veneer,paper]=await Promise.all([
    artwork('aisle-light.png'),artwork('mural.webp'),artwork('seasons.webp'),banks(scene),
    artwork('komugido.webp'),artwork('arcade.webp'),artwork('glass.webp'),
    artwork('mizunara.webp'),artwork('sen-en.webp'),
    // A missing optional sculpt must not disable the machine, album or the other prizes.
    loadKitten().catch(error=>console.warn('Using the local kitten sculpt.',error))
  ])
  const {floor,specimens}=room(scene,renderer,ground,forest,seasons,veneer,cabinets.art,{bakery,neighbors,reflection})
  function resize(ratio=1){
    const w=innerWidth,h=innerHeight
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,Math.sqrt(2780000/(w*h)))*ratio)
    renderer.setSize(w,h,false)
    camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  resize()
  cabinets.update(camera,shop,0,0)
  await warm(renderer,scene,camera)
  return {renderer,scene,camera,env,resize,floor,cabinets,specimens,paper}
}
export type Stage=Awaited<ReturnType<typeof build>>

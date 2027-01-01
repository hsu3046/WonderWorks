// SPDX-License-Identifier: GPL-3.0-only
import { cobwebs } from './silk'
import {
  Box3, Color, Vector2, Vector3, Vector4, type Texture, DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh,
  LinearSRGBColorSpace, Matrix4, ShaderMaterial, Scene, Sphere,
  type BufferGeometry, type Camera, type Material,
} from 'three'
import { arch, bowl, column, flatWall, pier, slab, wallTrim } from './architecture'
import { daylight, skylight, stairs, sunDisc } from './daylight'
import { erode } from './weather'
import { visibleRooms } from './visibility'
import { CELL, ENTRY, HALL, DX, DZ, roomAt, type Piece, type Plan } from './maze.ts'
import { ivy, shoots, roots, fern } from './growth'
import { crate, pithos, vessels, hanging, fragments } from './relics'
import { bull, tablet } from './emblems'
import { matrix } from './mason'

import vertexShader from './shaders/stone.vert?raw'
import fragmentShader from './shaders/stone.frag?raw'
import { geode, mineral } from './minerals'
import { lighting } from './lights'
import { createFire } from './fire'
import type { Maps } from './maps'

// The haze and the tone curve of stone.frag.
const HAZE=[.012,.023,.033]
const tone=(x:number)=>x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)

interface Placement { lights: Float32Array; m: Matrix4; bounds: Sphere; box:Box3; rooms: number[]; store?:Piece }

export function createWorld(scene: Scene, plan: Plan, maps: Maps, smashed: ReadonlyMap<Piece,unknown>, optimize=false) {
  const batches = new Map<string, { geo: BufferGeometry; coarse?:BufferGeometry; mat: Material; list: Placement[] }>()
  const lamps = lighting(plan)
  const { gate }=plan
  const lantern={value:new Vector4(0,0,0,0)}, lanternOrigin={value:new Vector3()}
  const exitLight={value:new Vector4(0,0,0,0)}
  const exitGate={value:new Vector4(gate.x,gate.z,DX[gate.dir],DZ[gate.dir])}
  const mirror = {value: null as Texture | null}, viewport = {value: new Vector2()}
  const inMotion={value:false}
  const gems = {value:0}, clock = {value:0}, brightness = {value: 1}
  function material(type: 'rock' | 'wall' | 'floor' | 'veil') {
    const {color,normal,properties} = maps[type==='veil'?'rock':type]
    return new ShaderMaterial({
      vertexShader,fragmentShader, defines:{[type.toUpperCase()]:1},
      uniforms: {
        albedo: { value: color }, relief: { value: normal }, surface: { value: properties },
        cracks:{value:maps.cracks}, lichen:{value:maps.lichen}, art: {value:maps.art}, noiseMap: {value:maps.noise}, profile: { value: lamps.map },
        footing:{value:lamps.foot.texture},footUV:{value:lamps.foot.uv}, floorLamps:{value:lamps.floor.texture},
        inMotion, gems, lantern, lanternOrigin, exitLight, exitGate, viewport, mirror, inverseRows: {value: 1 / (lamps.lamps.length + 1)}, clock, brightness,
      },
    })
  }
  const rock = material('rock'), ground = material('floor'), wall = material('wall'), cloth=material('veil')
  // Beyond the last room drawn there is only haze. It has to be the very colour
  // that distant stone fades to, or the end of a long passage shows as a pale
  // hole that fills in with walls on the way towards it.
  const beyond=new Color()
  scene.background = beyond
  function add(key: string, make: (coarse?:boolean) => BufferGeometry, mat: Material, room: number, m: Matrix4, store?:Piece) {
    let batch = batches.get(key)
    if (!batch) {
      const geo = make()
      erode(geo,key)
      geo.name=key
      geo.computeBoundingSphere()
      geo.computeBoundingBox()
      const coarse=optimize && geo.index && geo.index.count>400 ? make(true):undefined
      if(coarse) {
        coarse.name=key
        erode(coarse,key)
        coarse.computeBoundingBox()
        geo.boundingBox!.union(coarse.boundingBox!)
      }
      batch = { geo, mat, coarse, list: [] }
      batches.set(key,batch)
    }
    const bounds = batch.geo.boundingSphere!.clone().applyMatrix4(m)
    const rooms = [room]
    if (key === 'arch' || key === 'entrance' || key === 'post') {
      for (const x of [-.56,.56]) for (const z of [-.56,.56]) {
        const j = roomAt(plan,{x: bounds.center.x+x, z: bounds.center.z+z})
        if (!rooms.includes(j)) rooms.push(j)
      }
    }
    const box=batch.geo.boundingBox!.clone().applyMatrix4(m)
    batch.list.push({store,rooms, m, bounds, box, lights:mat===ground?lamps.floor.header(room):lamps.nearest(bounds)})
  }
  const wells = new Set(plan.pieces.filter(p=>p.kind === 'well').map(p=>p.room))
  for (const r of plan.rooms) {
    const hall = r.id === plan.entry
    const dims = hall ? [HALL*2, ENTRY] as const : [CELL, CELL] as const
    const m = matrix([r.x,0,r.z])
    add('floor'+hall, () => slab(false,...dims),ground,r.id,m)
    if(wells.has(r.id)) add('shaft',skylight,rock,r.id,m)
    else add('ceiling'+hall, () => slab(true,...dims),wall,r.id,m)
  }
  for (const p of plan.pieces) {
    const { kind, dir, span, variant, room } = p
    const m = matrix([p.x,0,p.z],[0,-dir*Math.PI/2,0])
    switch (kind) {
      case 'urn': case 'jars':
        add(kind+variant, coarse=>vessels(kind === 'jars',variant,coarse),rock,room,m,p)
        break
      case 'pithos': add(kind,pithos,rock,room,m,p); break
      case 'crate': add(kind+variant,coarse=>crate(variant,coarse),rock,room,m,p); break
      case 'banner': add(kind,hanging,cloth,room,m); break
      case 'ivy':
        add(kind+variant,coarse=>ivy(variant,coarse),rock,room,m)
        if(room===plan.entry ? p.x>0 || dir===3 : (room+dir+plan.seed)%4!==0) {
          const offset = room===plan.entry && dir===0 ? .29 : variant*.38-.35
          add('roots'+variant,coarse=>roots(variant,coarse),rock,room,m.clone().multiply(matrix([offset,0,.027])))
        }
        break
      case 'rubble':
        add(kind+variant,coarse=>fragments(variant,coarse),rock,room,m)
        add('shoots'+variant,coarse=>shoots(variant,coarse),rock,room,m)
        if(room===plan.entry || (room+dir+plan.seed)%3===0) {
          const x=room===plan.entry ? (dir===1?(variant?-.192:-.166):(variant?-.01:1.029)) : Math.sin(room*531+dir*1.4)*1.48
          add('fern'+variant,coarse=>fern(variant,coarse),rock,room,m.clone().multiply(matrix([x,0,.127])))
        }
        break
      case 'wall':
        add(kind+span+'-'+variant, () => flatWall(span,variant),wall,room,m)
        add('edge'+span, coarse=>wallTrim(span,coarse),rock,room,m)
        break
      case 'entrance': case 'arch': case 'exit':
        add(kind, coarse=>arch(kind !== 'arch',coarse),rock,room,m)
        if (kind === 'exit') {
          add('stair',stairs,rock,room,m)
          add('sun',sunDisc,rock,room,m.clone().multiply(matrix([0,3.756,.541])))
        }
        if(kind === 'entrance') add('mask', bull,rock,room,m.clone().multiply(matrix([0,3.756,.541])))
        break
      case 'relief': case 'tablet':
        add(kind,kind === 'relief' ? bull : tablet,rock,room,m.clone().multiply(matrix([0,1.82,.016])))
        break
      case 'post': add(kind,pier,rock,room,m); break
      case 'column': add(kind,column,rock,room,m); break
      case 'vein': case 'torch': case 'brazier':
        add('geode'+kind+variant, coarse=>geode(mineral(p),kind === 'vein',kind === 'brazier',coarse),rock,room,m)
        if (kind === 'vein') break
        add(kind, coarse=>bowl(kind === 'brazier',coarse),rock,room,m)

        break

    }
  }

  const webs=cobwebs(scene,plan,maps.silk)
  const reveal={value:0}
  const outside = daylight(scene,plan,maps.noise,maps.sky,clock,reveal,exitLight)
  const fire = createFire(scene,plan,lamps.lamps,clock,maps.noise,gems)
  const groups = [...batches.values()].map(({geo,coarse,mat,list}) => {
    const mesh = new InstancedMesh(geo,mat,list.length)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    if (mat === ground) mesh.layers.set(1)
    scene.add(mesh)
    const attr = [0,1,2,3].map(i => {
      const a = new InstancedBufferAttribute(new Float32Array(list.length*4),4)
      geo.setAttribute('l'+i,a)
      coarse?.setAttribute('l'+i,a)
      return a
    })
    if (mat===cloth) mesh.renderOrder=2
    else if (geo.name.startsWith('wall')) mesh.renderOrder=-1
    else if (geo.name.startsWith('arch') || geo.name==='entrance' || geo.name==='exit') mesh.renderOrder=-3
    else if(geo.name==='post') mesh.renderOrder=-2
    const optional=geo.name==='geodetorch0'
    const reach=24
    return { mesh,geo,coarse,list,attr,reach,optional }
  })
  const markedStone=new Set<string>()
  const frustum = new Frustum(), view = new Matrix4()
  function visibility(camera: Camera, height = innerHeight) {
    beyond.setRGB(...HAZE.map(v=>tone(v*brightness.value)) as [number,number,number],LinearSRGBColorSpace)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    fire(camera.position,height,frustum)
    webs(camera.position,frustum)
    const seen = visibleRooms(plan,camera.position)
    outside.visible = seen.has(plan.finish,plan.gate,4)
    for (const {mesh,geo,coarse,list,attr,reach,optional} of groups) {
      if(optional && !gems.value) {mesh.visible=false;continue}
      mesh.geometry=coarse && inMotion.value && !markedStone.has(geo.name)?coarse:geo
      let count = 0
      for (const {bounds,box,m,lights,rooms,store} of list) {
        if(store && smashed.has(store)) continue
        if(!rooms.some(id=>seen.has(id,bounds.center,bounds.radius))) continue
        if (bounds.center.distanceToSquared(camera.position) > (reach+bounds.radius)**2 || !frustum.intersectsSphere(bounds) || !frustum.intersectsBox(box)) continue
        for (let j = 0; j < 4; ++j) attr[j].setXYZW(count,lights[j*4],lights[j*4+1],lights[j*4+2],lights[j*4+3])
        mesh.setMatrixAt(count++,m)
      }
      for (const a of attr) a.needsUpdate = true
      mesh.count = count
      mesh.visible = !!count
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  function releaseLevels() {
    for(const {mesh,geo,coarse} of groups) {
      mesh.geometry=geo
      coarse?.dispose()
    }
  }
  return {rock,releaseLevels,reveal,exitLight,lantern,lanternOrigin,markedStone,visibility,inMotion,clock,brightness,lamps,mirror,viewport,gems}
}
export type World = ReturnType<typeof createWorld>

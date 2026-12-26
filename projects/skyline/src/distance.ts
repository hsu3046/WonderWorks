// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Box3,BufferAttribute,Frustum,Matrix4,Mesh,PerspectiveCamera,type OrthographicCamera,type BufferGeometry} from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {binary} from './files'
import index from '../tools/distance.json'
import type {Model} from './landmark'

type Camera=PerspectiveCamera|OrthographicCamera
interface Range {g:BufferGeometry;full:number;far:number}
type Entry=(typeof index.models)['giza'][number]
type Part={mesh:Mesh;box:Box3}
type Row={model:Model;box:Box3;parts:Part[];ranges:Range[];distant:boolean}

export async function distanceData(){
  const bytes=await binary('distance.bin',data=>new Uint8Array(data))
  if(bytes.byteLength!==index.bytes)throw Error('원거리 모델의 크기가 맞지 않습니다.')
  await MeshoptDecoder.ready
  return bytes
}

// Each surface keeps a single vertex stream and one index buffer. Switching
// views changes just its draw interval, without new GPU allocations or uploads.
export class Distances{
  private entries=new WeakMap<Model,Row>()
  private active:Row[]=[]
  private view=new Matrix4()
  private frustum=new Frustum()
  register(model:Model,bytes:Uint8Array){
    const specs:Entry[]=index.models[model.meta.id as keyof typeof index.models]
    const ranges:Range[]=[],parts:Part[]=[]
    for(const [part,mesh] of model.group.children.entries()){
      if(!(mesh instanceof Mesh))continue
      parts.push({mesh,box:new Box3()})
      const g:BufferGeometry=mesh.geometry
      // Only the live viewer packs the already transformed unit normals.
      // Keep positions, measurements and the offline GLB export at full precision.
      const normal=g.attributes.normal
      if(normal instanceof BufferAttribute&&normal.array instanceof Float32Array&&normal.itemSize===3){
        const values=normal.array,packed=new Int16Array(values.length)
        for(let i=0;i<packed.length;i++)packed[i]=Math.round(values[i]*32767)
        g.setAttribute('normal',new BufferAttribute(packed,3,true))
      }
      if(!g.index)continue
      const count=g.attributes.position.count
      const spec=specs.find(s=>s.part===part)
      const full=g.index.count
      const Index=count<65535?Uint16Array:Uint32Array
      // A changed procedural mesh must always fall back to its own full index.
      if(!spec||spec.material!==mesh.name||spec.vertices!==count||spec.full!==full){
        if(count<65535&&g.index.array instanceof Uint32Array)
          g.setIndex(new BufferAttribute(new Uint16Array(g.index.array),1))
        continue
      }
      const {far,start,length}=spec
      const combined=new Index(full+far)
      combined.set(g.index.array)
      const target=new Uint8Array(combined.buffer,full*Index.BYTES_PER_ELEMENT)
      MeshoptDecoder.decodeIndexBuffer(target,far,Index.BYTES_PER_ELEMENT,bytes.subarray(start,start+length))
      g.setIndex(new BufferAttribute(combined,1))
      g.setDrawRange(0,full)
      ranges.push({g,full,far})
    }
    this.entries.set(model,{model,parts,ranges,box:new Box3(),distant:false})
  }
  place(models:Model[]){
    this.active=[]
    for(const model of models){
      const row=this.entries.get(model)
      if(!row)continue
      const {x,y,z}=model.size,cx=model.origin.value
      row.box.min.set(cx-x/2,-.01,-z/2)
      row.box.max.set(cx+x/2,y+.01,z/2)
      // Mesh bounds already exist for measurement. Cache their world boxes
      // once per layout so a tall spire never forces a whole plaza to render.
      for(const p of row.parts)p.box.copy(p.mesh.geometry.boundingBox!).applyMatrix4(p.mesh.matrixWorld)
      this.active.push(row)
    }
  }
  // Use the closest point of the *whole* rotated plaza. Keep hysteresis in
  // world metres per screen pixel, independent of pointer or playback state.
  project(camera:Camera,pixels:number,detail=false){
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const perspective=camera instanceof PerspectiveCamera
    const scale=2/(camera.projectionMatrix.elements[5]*pixels)
    for(const row of this.active){
      const {model,box,ranges}=row
      model.group.visible=this.frustum.intersectsBox(box)
      if(!model.group.visible)continue
      for(const p of row.parts)p.mesh.visible=this.frustum.intersectsBox(p.box)
      if(detail)continue
      const metres=scale*(perspective?box.distanceToPoint(camera.position):1)
      row.distant=metres>(row.distant?.77:.95)
      if(row.distant)for(const r of ranges)r.g.setDrawRange(r.full,r.far)
    }
    return this.frustum
  }
  // Capture maps are one-off renders. Only wide shadow atlases qualify.
  shadow(metres:number){
    if(metres<.76)return
    for(const row of this.active)for(const r of row.ranges)r.g.setDrawRange(r.full,r.far)
  }
  restore(){
    for(const row of this.active){
      if(row.model.group.visible){
        for(const p of row.parts)p.mesh.visible=true
      }else row.model.group.visible=true
      for(const r of row.ranges)if(r.g.drawRange.start)r.g.setDrawRange(0,r.full)
    }
  }
}

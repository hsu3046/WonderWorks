// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {binary} from './files'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {lacquer} from './fins'
import {sites} from './sites'
import {envelope} from './envelope'
import {extras} from './towers'
import {Structure} from './structure'
import type {Desert} from './desert'
import type {Landmark} from './atlas'

export const parametric = new Set(['nseoul','skytree','tokyo','auckland','santiago'])
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const yAxis=new T.Vector3(0,1,0)

/** Bring the generated ornament and clock down to the dimensions of the engineering drawing.
 * Keep the face almost square at the clock and stretch only the shaft between landmarks. */
function clockTower(g:T.BufferGeometry){
  const p=g.attributes.position,points=new Float32Array(p.count*3)
  g.computeBoundingBox()
  const box=g.boundingBox!,span=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3())
  const levels=[[0,0],[.312,343],[.36,380],[.43,425],[.49,450],[.55,475],[.61,493],[.713,519],[.79,538],[.93,578],[1,601]]
  for(let i=0;i<p.count;i++){
    const t=(p.getY(i)-box.min.y)/span.y
    const idx=levels.findIndex(([a],k)=>k>0&&t<=a+1e-7)
    const [a,b]=levels[idx-1],[d,e]=levels[idx]
    const width=.672+.098*T.MathUtils.smoothstep(t,.60,.78)-.059*T.MathUtils.smoothstep(t,.87,.91)
    points[3*i]=(p.getX(i)-c.x)*408/span.y*width
    points[3*i+1]=b+(e-b)*(t-a)/(d-a)
    points[3*i+2]=(p.getZ(i)-c.z)*408/span.y*width
  }
  g.setAttribute('position',new T.BufferAttribute(points,3))
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
}

export class Model {
  readonly group = new T.Group()
  readonly origin={value:0}
  readonly tip=new T.Vector3()
  readonly size=new T.Vector3()
  readonly mats=new Map<string,T.ShaderMaterial>()
  readonly geometry=new Set<T.BufferGeometry>()
  readonly textures=new Set<T.Texture>()
  constructor(readonly meta:Landmark,private desert:Desert){
    this.group.name=meta.id
  }
  add(geometry:T.BufferGeometry,key:string,texture:T.Texture|null=null){
    this.geometry.add(geometry)
    if(texture)this.textures.add(texture)
    const tag=key+(texture?.uuid??'')
    if(!this.mats.has(tag))this.mats.set(tag,this.desert.material(key,this.meta,this.origin,texture))
    const m=new T.Mesh(geometry,this.mats.get(tag))
    m.name=key;m.matrixAutoUpdate=false
    this.group.add(m)
  }
  async load(signal:AbortSignal){
    const {id}=this.meta
    if(!parametric.has(id)){
      return binary('models/'+id+'.glb',async data=>{
        const {scene}=await loader.parseAsync(data,'')
        return this.assemble(scene,signal)
      },signal)
    }
    return this.assemble(null,signal)
  }
  // The offline glTF writer deliberately shares the display path up to material shading.
  assemble(scene:T.Group|null,signal?:AbortSignal){
    const {id,height,bearing}=this.meta
    if(scene){
      scene.updateMatrixWorld(true)
      const geos=new Set<T.BufferGeometry>(),mats=new Set<T.MeshStandardMaterial>()
      const bb=new T.Box3().setFromObject(scene,true)
      const center=bb.getCenter(new T.Vector3()),scale=height/(bb.max.y-bb.min.y)
      scene.traverse(child=>{
        if(!(child instanceof T.Mesh))return
        const g=child.geometry as T.BufferGeometry,mat=child.material as T.MeshStandardMaterial
        geos.add(g);mats.add(mat)
        const geo=g.clone()
        // Decode normalised accessor positions before baking matrices into the local frame.
        const p=geo.attributes.position
        if(p.normalized||'isInterleavedBufferAttribute' in p){
          const floats=new Float32Array(p.count*3)
          for(let i=0;i<p.count;i++){floats[i*3]=p.getX(i);floats[i*3+1]=p.getY(i);floats[i*3+2]=p.getZ(i)}
          geo.setAttribute('position',new T.BufferAttribute(floats,3))
        }
        if(geo.attributes.normal?.normalized){
          const n=geo.attributes.normal,arr=new Float32Array(n.count*3)
          for(let i=0;i<n.count;i++){arr[i*3]=n.getX(i);arr[i*3+1]=n.getY(i);arr[i*3+2]=n.getZ(i)}
          geo.setAttribute('normal',new T.BufferAttribute(arr,3))
        }
        geo.applyMatrix4(child.matrixWorld)
        if(id==='ben')geo.translate(-center.x,-bb.min.y,-center.z).scale(scale,scale,scale)
        if(id==='makkah'){clockTower(geo);geo.rotateY(Math.PI/2)}
        this.add(geo,mat.map?'photo':mat.name,mat.map)
      })
      geos.forEach(g=>g.dispose())
      mats.forEach(m=>{ for(const tex of [m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap,m.emissiveMap])if(tex&&!this.textures.has(tex))tex.dispose(); m.dispose() })
    }
    if(signal?.aborted){this.dispose();throw new DOMException('Aborted','AbortError')}
    const s=new Structure()
    extras(id,s)
    envelope(id,this.group,s)
    if(id==='lotte')lacquer(this.group,s,bearing)
    sites(id,s)
    for(const [key,part] of s.parts){
      const g=part.build()
      // Trim the bottom lip of inclined tubes at grade. A buried end must not
      // shift the datum of every step, planter and foot above the sand.
      const pos=g.attributes.position
      for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)pos.setY(i,0)
      this.add(g,key)
    }
    const box=new T.Box3()
    for(const geo of this.geometry){
      geo.computeBoundingBox()
      box.union(geo.boundingBox!)
    }
    box.getSize(this.size)
    if(!Number.isFinite(this.size.y)||Math.abs(this.size.y-height)>.7)throw Error(this.meta.name+' · 잘못된 모델 높이 '+this.size.y)
    // The extent includes the technical tip. Final correction accounts for sub-centimetre
    // rounding during mesh packing, and does not stretch the height of neighbouring models.
    const f=height/this.size.y
    this.group.scale.y=f
    this.group.position.y=-box.min.y*f
    this.group.rotation.y=bearing
    this.size.y=height
    const top=new T.Box3()
    const pt=new T.Vector3()
    for(const g of this.geometry){
      if(g.boundingBox!.max.y<box.max.y-.15)continue
      const attr=g.attributes.position
      for(let i=0;i<attr.count;i++)if(attr.getY(i)>box.max.y-.15)top.expandByPoint(pt.fromBufferAttribute(attr,i))
    }
    top.getCenter(this.tip).setY(height).applyAxisAngle(yAxis,bearing)
    this.group.updateMatrixWorld(true)
    // The footprint used for clearance must include the rotated site and any
    // offset entrance steps. Keep the building origin and the measured height.
    const extents=new T.Box3().setFromObject(this.group,true)
    this.size.x=2*Math.max(-extents.min.x,extents.max.x)
    this.size.z=2*Math.max(-extents.min.z,extents.max.z)
    this.group.userData.height=height
    this.group.userData.lights=s.lights.slice(0,24)
    if(s.lights.length){
      const points=new Float32Array(24*4)
      points.set(this.group.userData.lights.flat())
      const lamps={value:points},lampCount={value:Math.min(24,s.lights.length)}
      for(const mat of this.mats.values())Object.assign(mat.uniforms,{lamps,lampCount})
    }
    return this
  }
  place(x:number){
    this.origin.value=x;this.group.position.x=x
    this.group.updateMatrixWorld(true)
  }
  dispose(){
    this.group.removeFromParent()
    this.geometry.forEach(g=>g.dispose())
    this.mats.forEach(m=>m.dispose())
    this.textures.forEach(t=>{t.dispose();if(t.image instanceof ImageBitmap)t.image.close()})
  }
}


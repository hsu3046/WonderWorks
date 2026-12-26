// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Authoring copies use core glTF 2.0. No mesh compression decoder or custom shader required.
import {createHash} from 'node:crypto'
import {seams,scanned,windows,columns,rows} from './paint.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Vector3,Matrix3,Color,Box3} from 'three'
import {workflow} from './assemble.mjs'
import {glb} from './source.mjs'

import {delivery} from './paths.mjs'
const target=resolve(process.argv[2]??resolve(delivery,'GLB'))
mkdirSync(target+'/models',{recursive:true})
const work=await workflow()
const single=process.argv.slice(3)
const pad=i=>String(i).padStart(2,'0')
const vector=new Vector3(),n=new Vector3()
const write=(file,bytes)=>{
  writeFileSync(resolve(target,file),bytes)
  return {file,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
}
const finishCredit='Surface maps · Charlotte Baglioni and Rob Tuytel, Poly Haven. Metal 011 and Surface Imperfections 001 and 010, ambientCG. CC0. Adapted by AIB Inc.'
const reviewColors={}
function encode(source,meta){
  const {model,photo,original}=source
  const {group}=model,b=meta,height=b.height
  const title=b.name+' / '+b.en
  const credit=original?
    original.name+' by '+original.author+(b.id==='cn'?' · Canada':'')+' · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · '+original.url+' · adapted from Objaverse 1.0':
    b.id==='makkah'?'Tripo Studio via Tripo MCP · geometry, proportions and clock detailing adapted by AIB Inc.':'Procedural reconstruction by AIB Inc.'
  const extras={id:b.id,name:b.name,city:b.city,country:b.country,metresToTip:height,
    reference:b.ref,source:b.method,credit,units:'metres',baseline:0,site:'Plaza and entrance geometry estimated for the desert display'}
  const parts=[],groups=[],images=[],tex=new Map(),mats=[],box=new Box3(),normalMatrix=new Matrix3()
  let triangles=0
  const binary=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
  const add=(arr,kind,itemSize)=>{
    const index=parts.length
    parts.push({bytes:binary(arr),kind,itemSize})
    return index
  }
  const saveImage=(image,kind)=>{
    const digest=createHash('sha256').update(image.bytes).digest('hex')
    const tag=kind+'-'+digest
    if(!tex.has(tag)){
      tex.set(tag,images.length)
      images.push({...image,tag})
    }
    return tex.get(tag)
  }
  const materials=new Map()
  function material(key,hex,type,spec,isGlass,isPhoto){
    if(materials.has(key))return materials.get(key)
    const review=new Color(isPhoto?0xb89b7b:hex).toArray()
    reviewColors[key]=key==='khufu'?new Color(0xc9af8c).toArray():review
    const tint=spec.map?review.map(v=>Math.min(1,v*1.215)):review
    const pbr={baseColorFactor:[...tint,1],roughnessFactor:spec.rough,metallicFactor:spec.metal}
    const mat={name:b.id+' / '+key,doubleSided:true,pbrMetallicRoughness:pbr}
    if(isPhoto){
      pbr.baseColorFactor=[1,1,1,1]
      pbr.baseColorTexture={index:saveImage({...photo,name:b.en+' · original photograph'},'color')}
    }else if(isGlass||spec.map){
      const maps=isGlass?windows(b.id,type,hex):scanned(spec.map)
      pbr.baseColorTexture={index:saveImage(maps.color,'color')}
      pbr.metallicRoughnessTexture={index:saveImage(maps.orm,'orm')}
      mat.normalTexture={index:saveImage(maps.normal,'normal'),scale:isGlass?.83:spec.bump}
      mat.occlusionTexture={index:pbr.metallicRoughnessTexture.index,strength:isGlass?.89:.67}
      pbr.roughnessFactor=isGlass?1:Math.min(1,spec.rough/.843)
      if(isGlass){
        pbr.baseColorFactor=[1,1,1,1]
        pbr.metallicFactor=1
      }
    }
    if(key==='sconce')mat.emissiveFactor=[.59,.359,.167]
    const m=mats.push(mat)-1
    materials.set(key,m)
    return m
  }
  group.updateMatrixWorld(true)
  for(const mesh of group.children){
    const g=mesh.geometry,key=mesh.name
    if(!work.palette[key])throw Error('Missing palette for '+key+' in '+title)
    const [hex,finish=0]=work.palette[key]
    const spec=work.schedule(key,finish)
    const glass=work.glazed(finish),useMap=!!photo&&key==='photo'
    const p=g.attributes.position,normal=g.attributes.normal
    const unsplit=g.index?.array??Uint32Array.from({length:p.count},(_,i)=>i)
    const projected=(glass||spec.map)?seams(g,unsplit):null
    const count=projected?.total??p.count
    const points=new Float32Array(count*3),normals=new Float32Array(count*3)
    const uv=(projected||useMap)?new Float32Array(count*2):null
    const wear=key==='khufu'?new Uint8Array(count*4):null
    const uScale=glass?columns*(b.id==='empire'?2.5:1.55):spec.metres
    const vScale=glass?rows*(finish===16?4.45:work.floors[b.id]??3.8):spec.metres
    normalMatrix.getNormalMatrix(mesh.matrixWorld)
    const bb=new Box3()
    for(let i=0;i<count;i++){
      const original=projected?projected.original(i):i
      if(wear)for(let c=0;c<4;c++)wear[4*i+c]=Math.round(255*g.attributes.color.getComponent(original,c))
      vector.fromBufferAttribute(p,original)
      n.fromBufferAttribute(normal,original)
      if(uv&&useMap){
        uv[2*i]=g.attributes.uv.getX(i);uv[2*i+1]=g.attributes.uv.getY(i)
      }else if(uv){
        const a=projected.axis(i)
        const u=Math.abs(a)===1?-vector.z*a:a===-3?-vector.x:vector.x
        const v=Math.abs(a)===2?-vector.z*Math.sign(a):vector.y
        uv[2*i]=u/uScale;uv[2*i+1]=-v/vScale
      }
      vector.applyMatrix4(mesh.matrixWorld)
      n.applyMatrix3(normalMatrix).normalize()
      if(n.lengthSq()<.99)n.set(0,1,0)
      if(!Number.isFinite(vector.x+vector.y+vector.z+n.x+n.y+n.z+(uv?uv[2*i]+uv[2*i+1]:0)))
        throw Error('Invalid vertex in '+title)
      vector.toArray(points,i*3);n.toArray(normals,i*3)
      bb.expandByPoint(vector)
    }
    box.union(bb)
    const index=projected?.index??unsplit
    triangles+=index.length/3
    const attrs={POSITION:add(points,'float',3),NORMAL:add(normals,'float',3)}
    parts[attrs.POSITION].box=bb
    if(uv)attrs.TEXCOORD_0=add(uv,'float',2)
    if(wear)attrs.COLOR_0=add(wear,'color',4)
    const mat=material(key,hex,finish,spec,glass,useMap)
    groups.push({attributes:attrs,indices:add(index,index.BYTES_PER_ELEMENT===2?'short':'int',1),material:mat})
  }
  const dims=box.getSize(new Vector3()).toArray()
  if(Math.abs(height-dims[1])>.0001||Math.abs(box.min.y)>.0001)throw Error('Height error '+title)
  return {images,groups,mats,parts,title,extras,triangles,dims,box}
}

function pack(objects,gap=0){
  const d={asset:{version:'2.0',generator:'Skyline · AIB Inc. · https://www.aib.vote',copyright:[finishCredit,...objects.map(o=>o.extras.credit)].join(' | ')},
    scene:0,scenes:[{name:'Skyline',nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[],buffers:[]}
  const buffers=[],shared=new Map()
  let length=0
  const buffer=(bytes,target)=>{
    const view={buffer:0,byteOffset:length,byteLength:bytes.length}
    if(target)view.target=target
    buffers.push(bytes);length+=bytes.length
    const pad=(-length)&3
    if(pad){buffers.push(Buffer.alloc(pad));length+=pad}
    return d.bufferViews.push(view)-1
  }
  const total=objects.reduce((s,obj)=>s+obj.dims[0],0)+gap*(objects.length-1)
  let cursor=-total*.5
  for(const {parts,groups,images,title,mats,extras,box} of objects){
    const start=d.accessors.length,ms=d.materials.length
    const x=objects.length===1?0:cursor-box.min.x
    cursor+=box.max.x-box.min.x+gap
    const primitives=groups.map(({indices,material,attributes})=>({
      indices:indices+start,material:material+ms,
      attributes:Object.fromEntries(Object.entries(attributes).map(([key,val])=>[key,val+start]))
    }))
    d.scenes[0].nodes.push(d.nodes.length)
    d.nodes.push({name:title,mesh:d.meshes.length,translation:[x,0,0],extras})
    d.meshes.push({name:title,primitives})
    for(const part of parts){
      const {kind,itemSize,box:bb,bytes}=part
      const accessor={bufferView:buffer(bytes,kind==='float'||kind==='color'?34962:34963),type:['','SCALAR','VEC2','VEC3','VEC4'][itemSize],
        componentType:{float:5126,short:5123,int:5125,color:5121}[kind],count:bytes.length/(kind==='color'?1:kind==='short'?2:4)/itemSize}
      if(kind==='color')accessor.normalized=true
      if(bb){
        accessor.min=bb.min.toArray().map(Math.fround)
        accessor.max=bb.max.toArray().map(Math.fround)
      }
      d.accessors.push(accessor)
    }
    // In the complete skyline, a scan used on twenty plazas is packed once.
    const remap=images.map(image=>{
      if(shared.has(image.tag))return shared.get(image.tag)
      d.images??=[];d.textures??=[]
      const index=d.textures.length
      d.textures.push({source:d.images.length})
      d.images.push({name:image.name,bufferView:buffer(image.bytes),mimeType:image.mimeType})
      shared.set(image.tag,index)
      return index
    })
    for(const m of mats){
      const mat=structuredClone(m)
      const pbr=mat.pbrMetallicRoughness
      for(const field of [pbr.baseColorTexture,pbr.metallicRoughnessTexture,mat.normalTexture,mat.occlusionTexture]){
        if(!field)continue
        field.index=remap[field.index]
        if(!Number.isInteger(field.index))throw Error('Texture missing for '+mat.name)
      }
      d.materials.push(mat)
    }
  }
  d.buffers.push({byteLength:length})
  return glb(d,Buffer.concat(buffers))
}
try{
  const items=[],report=[]
  for(const [i,b] of work.atlas.entries()){
    if(single.length&&!single.includes(b.id))continue
    const source=await work.assemble(b)
    const obj=encode(source,b);items.push(obj)
    const record=write('models/'+pad(i+1)+'-'+b.id+'.glb',pack([obj]))
    report.push({...obj.extras,...record,triangles:obj.triangles,bounds:obj.dims,maps:obj.images.length})
    console.log(b.id,b.height,record.size,obj.triangles)
    source.model.dispose()
  }
  if(!single.length){
    const all=write('Skyline-20.glb',pack(items,46))
    const manifest={units:'metres',up:'+Y',gap:46,all,models:report,finishCredit,reviewColors}
    writeFileSync(resolve(target,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
    console.log('20 objects',all.size,items.reduce((sum,item)=>sum+item.triangles,0),'triangles')
  }
}finally{await work.close()}


// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {miniature} from './miniatures'
import {coat,dispose,draw,ink,pi} from './sculpt'
import {samples} from './layout'

type Toy=(typeof samples)[number]['toys'][number]
export type Specimen={box:T.Box3,line:number,v:number}

// The tiny silk-screened decals share one texture, including the carton fronts.
// Tripo coats retain the original GLB texture and their own pose-aware shader.
function decals(){
  const w=2048,h=1024,cell=256,row=64
  const canvas=draw(w,h,()=>{}),ctx=canvas.getContext('2d')!
  let count=0
  function add(geometry:T.BufferGeometry,map:T.Texture){
    const x=(count%(w/cell))*cell+3,y=Math.floor(count/(w/cell))*row+3
    if(y+row-6>h)throw Error('The shelf label sheet is full')
    ctx.drawImage(map.image as CanvasImageSource,x,y,cell-6,row-6)
    const uv=geometry.getAttribute('uv')
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(x+uv.getX(i)*(cell-6))/w,1-(y+(1-uv.getY(i))*(row-6))/h)
    }
    count++
  }
  return {add,material:new T.MeshStandardMaterial({map:ink(canvas),roughness:.58})}
}

function place(line:number,toy:Toy){
  const model=miniature(line,toy.v,true)
  // Sculpt.finish normalises the mould's longest dimension to two units.
  // Measure the real vertices as some sculpts also have rotated child groups.
  const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3())
  model.scale.setScalar(toy.length/Math.max(size.x,size.y,size.z))
  model.rotation.y=pi+.15*Math.cos(37*line+toy.v*.85)
  model.updateMatrixWorld(true)
  box.setFromObject(model,true)
  const centre=box.getCenter(new T.Vector3())
  model.position.set(toy.x-centre.x,toy.y-box.min.y,toy.z-centre.z)
  model.updateMatrixWorld(true)
  return {model,box:box.translate(model.position)}
}

export function shelfToys(scene:T.Scene){
  const hits:Specimen[]=[],sheet=decals()
  for(const sign of [-1,1]){
    const group=new T.Group()
    group.name=sign>0?'Collection':'Pick up'
    const opaque:T.BufferGeometry[]=[],clear:T.BufferGeometry[]=[],labels:T.BufferGeometry[]=[]
    for(const {line,toys,x} of samples){
      if(sign*x<0)continue
      for(const toy of toys){
        const {model,box}=place(line,toy)
        hits.push({box,line,v:toy.v})
        model.traverse(mesh=>{
          if(!(mesh instanceof T.Mesh))return
          const mat:T.MeshStandardMaterial=mesh.material
          const geo:T.BufferGeometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
          if(mat.map?.userData.shared){
            const label=mat.clone()
            label.onBeforeCompile=mat.onBeforeCompile
            label.customProgramCacheKey=mat.customProgramCacheKey
            group.add(new T.Mesh(geo,label))
          }else if(mat.map){
            sheet.add(geo,mat.map)
            labels.push(geo)
          }else{
            const pos=geo.getAttribute('position'),col=geo.getAttribute('color')
            const colors=new T.BufferAttribute(new Uint8Array(pos.count*3),3,true)
            for(let i=0;i<pos.count;i++){
              const tint=.75+.25*Math.min(1,(pos.getY(i)-toy.y)/(.51*toy.length))
              colors.setXYZ(i,Math.min(1,mat.color.r*tint*(col?.getX(i)??1)),
                Math.min(1,mat.color.g*tint*(col?.getY(i)??1)),Math.min(1,mat.color.b*tint*(col?.getZ(i)??1)))
            }
            geo.deleteAttribute('uv')
            geo.setAttribute('color',colors)
            const batch=mat.transparent?clear:opaque
            batch.push(geo)
          }
        })
        dispose(model)
      }
    }
    function batch(geos:T.BufferGeometry[],material:T.Material){
      if(!geos.length)return
      group.add(new T.Mesh(mergeGeometries(geos,false),material))
      geos.forEach(g=>g.dispose())
    }
    const resin=coat('#ffffff',.34,.05),glass=coat('#ffffff',.14,.04,.316)
    resin.vertexColors=glass.vertexColors=true
    batch(opaque,resin);batch(clear,glass);batch(labels,sheet.material)
    scene.add(group)
  }
  return hits
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Sculpt,coat,draw,dispose,ink,pi} from './sculpt'
import {chars,printed} from './graphics'
import {miniature} from './miniatures'
import {catalog} from './catalog'
import {samples} from './layout'

/** Two shop-window exhibits. Build low-poly copies from the original moulds,
 *  then batch opaque resin across an entire case. Labelled faces retain UVs. */
export function exhibits(s:Sculpt,scene:T.Scene){
  const trim='#dad8c9',inkBlue='#18374e',silver=coat('#d5d7dd',.225,.55)
  const edge=new T.MeshBasicMaterial({color:0xfffefa})
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:ink(draw(128,128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64)
    fade.addColorStop(0,'#3a140daf');fade.addColorStop(.53,'#43251138');fade.addColorStop(1,'#97653800')
    c.fillStyle=fade;c.fillRect(0,0,128,128)
  }))})
  const backing=printed(draw(300,270,c=>{
    const g=c.createLinearGradient(0,0,0,270)
    g.addColorStop(0,'#fffdf4');g.addColorStop(.52,'#e5e5db');g.addColorStop(1,'#c5b9a7')
    c.fillStyle=g;c.fillRect(0,0,300,270)
  }))
  for(const sign of [-1,1]){
    const x=1.431*sign
    const batches:T.BufferGeometry[][]=[[],[]]
    const trimColor=sign===1?'#b54139':inkBlue
    const caseGroup=new T.Group()
    caseGroup.position.set(x,0,3.737)
    scene.add(caseGroup)
    for(const side of [-1,1]){
      s.block(trim,[x+side*.557,1.475,3.731],[.037,1.055,.233],.006)
      s.block(silver,[x+side*.555,1.47,3.608],[.04,1.046,.017],.004)
    }
    s.block(trim,[x,2.015,3.737],[1.158,.164,.246],.013)
    s.label([x,2.015,3.611],1.119,.134,sign===1?'コレクション   |   COLLECTION':'おすすめ   |   PICK UP',trimColor,'#fffdf3').rotation.y=pi
    for(let row=0;row<3;row++){
      const y=.958+.325*row
      s.add(new T.PlaneGeometry(1.096,.325),backing,[x,y+.162,3.84],[0,pi,0])
      s.block('#f5f1e6',[x,y-.009,3.73],[1.104,.018,.24],.003)
      s.block(silver,[x,y-.012,3.611],[1.102,.024,.013],.002)
      s.block(edge,[x,y+.301,3.648],[1.06,.012,.023],.003)
    }
    // The door joins fall between each pair of miniatures.
    for(const side of [-1,0,1]){
      s.block(coat('#defbff',.112,.07,.074),[x+side*.358,1.436,3.605],[.354,.969,.003],0)
      if(side){
        s.block(silver,[x+side*.179,1.441,3.6],[.006,.974,.011],.002)
        s.block(silver,[x+side*.193,1.498,3.59],[.011,.102,.027],.005)
      }
    }
    for(const entry of samples.filter(a=>a.x*sign>0)){
      const {x:cx,y,z,line,v}=entry
      const subject=catalog[line],model=miniature(line,v,true)
      model.rotation.y=pi+.19*Math.cos(37*line)
      model.updateMatrixWorld(true)
      const bounds=new T.Box3().setFromObject(model,true)
      const b=bounds.getSize(new T.Vector3()),ctr=bounds.getCenter(new T.Vector3())
      const f=Math.min(.217/b.y,.231/b.x,.18/b.z)
      model.scale.setScalar(f)
      model.position.set(cx-x-ctr.x*f,y+.034-bounds.min.y*f,-ctr.z*f)
      model.updateMatrixWorld(true)
      s.cyl('#f7f2ed',[cx,y+.017,z],.107,.034,.108,undefined,24)
      s.cyl(trimColor,[cx,y+.008,z],.109,.008,.109,undefined,24)
      s.add(new T.PlaneGeometry(.222,.194),shadow,[cx,y+.035,z],[-pi/2,0,0])
      s.add(new T.PlaneGeometry(.328,.048),printed(draw(596,86,c=>{
        c.fillStyle='#fffdfa';c.fillRect(0,0,596,86)
        chars(c,subject.headline,209,45,44,382,inkBlue)
        chars(c,'¥'+subject.price,506,45,49,138,'#bd3d28')
      })),[cx,y+.018,3.619],[0,pi,0])
      model.traverse(mesh=>{
        if(!(mesh instanceof T.Mesh))return
        const mat:T.MeshStandardMaterial=mesh.material
        const geo:T.BufferGeometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        if(mat.map){
          const label=mat.clone()
          if(!mat.map.userData.shared){
            label.map=mat.map.clone();label.map.needsUpdate=true
          }
          label.onBeforeCompile=mat.onBeforeCompile
          label.customProgramCacheKey=mat.customProgramCacheKey
          caseGroup.add(new T.Mesh(geo,label));return
        }
        const pos=geo.getAttribute('position'),col=geo.getAttribute('color')
        const colors=new Float32Array(pos.count*3)
        for(let i=0;i<pos.count;i++){
          const tint=.85+.19*Math.min(1,(pos.getY(i)-y)/.17)
          colors[3*i]=mat.color.r*tint*(col?.getX(i)??1)
          colors[3*i+1]=mat.color.g*tint*(col?.getY(i)??1)
          colors[3*i+2]=mat.color.b*tint*(col?.getZ(i)??1)
        }
        geo.setAttribute('color',new T.BufferAttribute(colors,3))
        geo.deleteAttribute('uv')
        batches[mat.transparent?1:0].push(geo)
      })
      dispose(model)
    }
    batches.forEach((group,k)=>{
      if(!group.length)return
      const resin=coat('#ffffff',k?.16:.382,.057,k?.352:1)
      resin.vertexColors=true
      caseGroup.add(new T.Mesh(mergeGeometries(group,false),resin))
      group.forEach(g=>g.dispose())
    })
  }
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A small modelling kit for the injection-moulded prizes. +Z faces the visitor.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type XYZ = [number,number,number]
export type Paint=string|number|T.Material
export const tau=Math.PI*2, pi=Math.PI
export const white='#fff4dc', black='#221e2b', gold='#e8a636', brown='#613428', red='#e92d3f'
export function coat(color:T.ColorRepresentation,roughness=.32,metalness=0,opacity=1){
  return new T.MeshStandardMaterial({color,roughness,metalness,transparent:opacity<1,opacity,depthWrite:opacity===1})
}
export function studio(renderer:T.WebGLRenderer) {
  // The brightest strips give the domes long highlights. A warm counter and
  // dark stripe below the horizon keep polished steel readable at all angles.
  const sky=new T.Scene()
  sky.background=new T.Color(.49,.55,.62)
  function card(x:number,y:number,z:number,w:number,h:number,c:XYZ){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...c),side:T.DoubleSide}))
    m.position.set(x,y,z);m.lookAt(0,0,0);sky.add(m)
  }
  card(0,-3,0,12,12,[.34,.291,.24])
  for(let i=0;i<4;i++){
    const a=i*pi*.5, x=Math.sin(a),z=Math.cos(a)
    card(x*5,-.6,z*5,10,2.8,[.12,.11,.13])
    card(x*5,.6,z*5,8,.68,[.94,.91,.87])
    card(x*5+z*1.7,1.7,z*5,1.3,3,[2.9,3,3.2])
  }
  for(const i of [-2,0,2])card(i,4,.35,.38,7,[8,8,7.8])
  card(-3,2.5,1.8,2.3,3,[4.9,4.8,4.4])
  card(3,1.4,-2,1,4,[4,4.4,5.1])
  const gen=new T.PMREMGenerator(renderer)
  const env=gen.fromScene(sky,.015,.1,30,{size:128})
  gen.dispose()
  dispose(sky)
  return env
}
export function dispose(root:T.Object3D){
  const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>()
  root.traverse(o=>{
    if(o instanceof T.Mesh){
      geometries.add(o.geometry)
      for(const m of [o.material].flat())materials.add(m)
    }
  })
  geometries.forEach(g=>g.dispose())
  materials.forEach(m=>{
    if((m instanceof T.MeshStandardMaterial||m instanceof T.MeshBasicMaterial)&&!m.map?.userData.shared)m.map?.dispose()
    if(m instanceof T.MeshStandardMaterial&&m.bumpMap!==m.map)m.bumpMap?.dispose()
    m.dispose()
  })
}
export function draw(w:number,h:number,paint:(c:CanvasRenderingContext2D,w:number,h:number)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  paint(ctx,w,h)
  return canvas
}
export function ink(canvas:HTMLCanvasElement){
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}
export class Sculpt{
  readonly small:boolean
  private bevelSteps:number
  constructor(small=false,bevelSteps=small?1:3){this.small=small;this.bevelSteps=bevelSteps}
  root=new T.Group()
  parent=this.root
  silver=coat('#e2e2e4',.21,.83)
  brass=coat('#eab348',.24,.73)
  glass=coat('#d7f6fc',.1,.26,.24)
  private standalone=new WeakSet<T.Mesh>()
  private joints=new Map<T.Mesh,T.Group>()
  private joint?:T.Group
  paint=new Map<string,T.Material>()
  mat(c:Paint){
    if(c instanceof T.Material)return c
    const key=String(c)
    if(!this.paint.has(key))this.paint.set(key,coat(c))
    return this.paint.get(key)!
  }
  add(g:T.BufferGeometry,c:Paint,p:XYZ,rot:XYZ=[0,0,0]){
    const m=new T.Mesh(g,this.mat(c))
    if(this.joint)this.joints.set(m,this.joint)
    m.position.set(...p);m.rotation.set(...rot);this.parent.add(m);return m
  }
  // Coordinates for an articulated part and its pivot share the model's rest frame.
  part(name:string,origin:XYZ,build:()=>void){
    const parent=this.joint,part=new T.Group()
    part.name=name;part.position.set(...origin);this.joint=part
    build();this.joint=parent
  }
  // Keep a textured sculpt's vertex index. The other parts are batched by material.
  independent(g:T.BufferGeometry,c:Paint,p:XYZ){
    const mesh=this.add(g,c,p)
    this.standalone.add(mesh)
    return mesh
  }
  group(p:XYZ,rot:XYZ,s:number|XYZ,make:()=>void){
    const prev=this.parent,m=new T.Group()
    prev.add(m);m.position.set(...p);m.rotation.set(...rot)
    if(typeof s==='number')m.scale.setScalar(s);else m.scale.set(...s)
    this.parent=m;make();this.parent=prev
    return m
  }
  egg(c:Paint,p:XYZ,size:XYZ,rot?:XYZ,n=24){
    // Only the 20–104 mm exhibition moulds take this path. A rice grain or
    // a sesame seed needs fewer rings than the animal it sits beside.
    if(this.small){
      const r=Math.max(...size)
      n=Math.min(n,r<.065?6:r<.16?8:r<.245?10:12)
    }
    const m=this.add(new T.SphereGeometry(1,n,Math.max(this.small?4:7,Math.ceil(n*(this.small?.625:.68)))),c,p,rot)
    m.scale.set(...size);return m
  }
  ball(c:Paint,p:XYZ,r:number,n=20){return this.egg(c,p,[r,r,r],undefined,n)}
  block(c:Paint,p:XYZ,size:XYZ,r=.04,rot?:XYZ){
    if(this.small&&r<.014)r=0
    return this.add(r>0?new RoundedBoxGeometry(...size,this.bevelSteps,r):new T.BoxGeometry(...size),c,p,rot)
  }
  cyl(c:Paint,p:XYZ,r:number,h:number,top=r,rot?:XYZ,n=40){
    return this.add(new T.CylinderGeometry(top,r,h,this.small?Math.min(n,Math.max(r,top)<.2?10:16):n),c,p,rot)
  }
  disk(c:Paint,p:XYZ,r:number,h:number,top=r,n=48){
    return this.cyl(c,p,r,h,top,[pi/2,0,0],n)
  }
  ring(c:Paint,p:XYZ,r:number,t:number,vertical=false,rot?:XYZ){
    return this.add(new T.TorusGeometry(r,t,this.small?4:10,this.small?(r<.2?10:16):48),c,p,rot??(vertical?[0,0,0]:[pi/2,0,0]))
  }
  lathe(c:Paint,profile:number[][],p:XYZ=[0,0,0],size=56){
    return this.add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),this.small?14:size),c,p)
  }
  line(c:Paint,points:XYZ[],radius:number,steps=16){
    return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),this.small?Math.min(steps,6):steps,radius,this.small?4:8),c,[0,0,0])
  }
  flat(c:Paint,p:XYZ,outline: [number,number][],depth:number,bevel=.03,rot?:XYZ){
    const path=new T.Shape(outline.map(q=>new T.Vector2(...q)))
    path.closePath()
    return this.add(new T.ExtrudeGeometry(path,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:this.small?1:4}).translate(0,0,-depth/2),c,p,rot)
  }
  label(p:XYZ,w:number,h:number,txt:string,bg:string,fg:string,weight=800){
    const map=ink(draw(512,Math.max(48,Math.round(512*h/w)),(c,W,H)=>{
      c.fillStyle=bg;c.fillRect(0,0,W,H)
      c.font=weight+' '+Math.min(250,H*.67)+'px "Hiragino Sans",sans-serif'
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.fillText(txt,W/2,H*.53,W*.93)
    }))
    return this.add(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.45}),p)
  }
  finish(normalize=true,packPaint=false){
    // Batch by material only within the same joint so a moving grip or lid
    // remains independent even if it shares its paint with the body.
    this.root.updateMatrixWorld(true)
    const result=new T.Group()
    // Static architecture has dozens of small pieces of identical finish
    // whose only difference is the tint. Preserve linear colour in 16 bits.
    const paints=new Set(packPaint?this.paint.values():[])
    const enamel=packPaint?new T.MeshStandardMaterial({roughness:.32,vertexColors:true}):null
    const batches=new Map<T.Group,Map<T.Material,T.BufferGeometry[]>>()
    this.root.traverse(m=>{
      if(!(m instanceof T.Mesh))return
      const node=this.joints.get(m)??result,p=node.position
      if(this.standalone.has(m)){
        m.geometry.applyMatrix4(m.matrixWorld).translate(-p.x,-p.y,-p.z)
        if(node!==result)result.add(node)
        node.add(new T.Mesh(m.geometry,m.material))
        return
      }
      const geo:T.BufferGeometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry
      geo.applyMatrix4(m.matrixWorld).translate(-p.x,-p.y,-p.z)
      if(!batches.has(node))batches.set(node,new Map())
      const byMat=batches.get(node)!
      let finish=m.material
      if(enamel&&paints.has(finish)&&finish instanceof T.MeshStandardMaterial){
        const count=geo.getAttribute('position').count
        const color=new T.BufferAttribute(new Uint16Array(count*3),3,true)
        const {r,g,b}=finish.color
        for(let i=0;i<count;i++)color.setXYZ(i,r,g,b)
        geo.deleteAttribute('uv');geo.setAttribute('color',color)
        finish=enamel
      }
      if(!byMat.has(finish))byMat.set(finish,[])
      byMat.get(finish)!.push(geo)
      m.geometry.dispose()
    })
    for(const [node,byMat] of batches){
      if(node!==result)result.add(node)
      for(const [mat,geos] of byMat){
        const g=mergeGeometries(geos,false)
        node.add(new T.Mesh(g,mat))
        geos.forEach(t=>t.dispose())
      }
    }
    if(!normalize)return result
    const bounds=new T.Box3().setFromObject(result),center=bounds.getCenter(new T.Vector3())
    const factor=2/Math.max(...bounds.getSize(new T.Vector3()).toArray())
    for(const m of result.children){
      if(m instanceof T.Mesh)m.geometry.translate(-center.x,-center.y,-center.z).scale(factor,factor,factor)
      else {m.position.sub(center).multiplyScalar(factor);m.scale.setScalar(factor)}
    }
    return result
  }
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Architectural kit. All dimensions in metres, +X east, +Z south.
import {BufferAttribute, BufferGeometry, Vector3} from 'three'
import {Structure,tau} from '../skyline/structure.ts'
import {Plaza} from '../skyline/plaza.ts'
export {Structure,tau,Plaza}
export const half = Math.PI/2
export const sq = (x:number)=>x*x
export const sides = [-1,1] as const
export function random(seed:number){
  let state=seed
  return () => ((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
}
export function around(p:Plaza,angle:number,r:number) {
  return p.at(r*Math.sin(angle),r*Math.cos(angle),angle)
}

// Palette entries encode unlit sRGB and the surface treatment. Batch a
// whole building into one draw, including the coloured stone inlays.
const palette:Record<string,[number,number]>={
  marble:[0xe6dfcf,0], clean:[0xf5efdf,0], warm:[0xcdbcaa,0], ash:[0xc0bcb6,0],
  pearl:[0xd3cdc7,0], grey:[0x968e88,0], dark:[0x585958,0], travertine:[0xdbceba,0],
  core:[0xd4c6b3,1], base:[0xe6e0d5,1], band:[0x887f78,0],
  wall:[0xe1dacb,2], stripes:[0xe5e1d5,3], limestone:[0xd6c8af,2],
  patina:[0x496157,4], bronze:[0x93704c,4], brass:[0xdab57a,4], iron:[0x40393a,4],
  void:[0x211f20,5], pane:[0x3b4043,5], timber:[0x70503a,5], oak:[0x8e6951,5],
  moss:[0x48544c,5], rose:[0xa75741,0], sienna:[0xa77452,2],
  tile:[0xba6646,6], pantile:[0x945340,6], lead:[0x878789,7], dome:[0x7f8182,7],
  path:[0xb5aa98,8], cobble:[0x998c80,8], lawn:[0x7c9644,9],
  gravel:[0xcbbea8,10], brick:[0xa86d51,11], red:[0xd53934,5], bark:[0x624c39,5],
}
export function tint(rgb:number, kind=0){
  const id=rgb.toString(16)+'_'+kind
  palette[id]??=[rgb,kind]
  return id
}

export function build(source:Structure){
  const geo=new BufferGeometry()
  let size=0,count=0
  for(const s of source.parts.values()){size+=s.pos.length/3;count+=s.ix.length}
  const pos=new Float32Array(size*3),norm=new Float32Array(size*3)
  const mat=new Uint8Array(size*4),indices=size<=65535?new Uint16Array(count):new Uint32Array(count)
  let cursor=0,index=0
  for(const [key,s] of source.parts){
    const [rgb,kind]=palette[key]??[]
    if(rgb===undefined)throw Error('Missing finish '+key)
    pos.set(s.pos,cursor*3)
    norm.set(s.normal,cursor*3)
    for(const i of s.ix)indices[index++]=i+cursor
    const end=cursor+s.pos.length/3
    for(;cursor<end;cursor++){
      mat[4*cursor]=rgb>>16
      mat[4*cursor+1]=(rgb>>8)&255
      mat[4*cursor+2]=rgb&255
      mat[4*cursor+3]=kind
    }
  }
  source.parts.clear()
  geo.setIndex(new BufferAttribute(indices,1))
  geo.setAttribute('position',new BufferAttribute(pos,3))
  geo.setAttribute('normal',new BufferAttribute(norm,3))
  geo.setAttribute('stone',new BufferAttribute(mat,4))
  geo.setAttribute('access',new BufferAttribute(new Uint8Array(size).fill(255),1,true))
  geo.computeBoundingSphere()
  return geo
}
export function rim(p:Plaza,y:number,r:number,depth:number,width:number,key='marble',n=90){
  for(let k=0;k<n;k++){
    const a=around(p,tau*k/n,r),b=around(p,tau*(k+1)/n,r)
    const f=(z:number,h:number)=>a.p(0,y+h,z)
    const g=(z:number,h:number)=>b.p(0,y+h,z)
    p.mesh.quad(key,f(0,0),g(0,0),g(0,depth),f(0,depth))
    p.mesh.quad(key,g(-width,0),f(-width,0),f(-width,depth),g(-width,depth))
    p.mesh.quad(key,f(0,depth),g(0,depth),g(-width,depth),f(-width,depth))
    p.mesh.quad(key,f(-width,0),g(-width,0),g(0,0),f(0,0))
  }
}
// A true semicircular soffit and a recessed face, not an alpha mask.
// Local +Z faces out. Piers on adjacent bays can share a spring stone.
export function arch(p:Plaza,y:number,r:number,outer:number,z:number,depth:number,key='marble',courses=14,alternate?:string){
  const point=(i:number,R:number,d:number)=>p.p(-Math.cos(i*Math.PI/courses)*R,y+Math.sin(i*Math.PI/courses)*R,d)
  for(let i=0;i<courses;i++){
    const name=i%2&&alternate?alternate:key
    const a=point(i,r,z),b=point(i+1,r,z),c=point(i+1,outer,z),d=point(i,outer,z)
    const e=point(i,r,z-depth),f=point(i+1,r,z-depth),g=point(i+1,outer,z-depth),h=point(i,outer,z-depth)
    p.mesh.quad(name,d,a,b,c)
    p.mesh.quad(name,a,e,f,b)
    p.mesh.quad(name,c,g,h,d)
    p.mesh.quad(name,h,g,f,e)
  }
}
export function spandrel(p:Plaza,y:number,r:number,w:number,top:number,z:number,depth:number,key:string,n=16){
  // Fill from the arch to the level above, without rendering across the aperture.
  const point=(i:number,d:number)=>p.p(-Math.cos(i*Math.PI/n)*r,y+Math.sin(i*Math.PI/n)*r,d)
  for(let i=0;i<n;i++){
    const a=point(i,z),b=point(i+1,z),c=b.clone().setY(top),d=a.clone().setY(top)
    const e=point(i,z-depth),f=point(i+1,z-depth)
    p.mesh.quad(key,a,b,c,d)
    p.mesh.quad(key,f,e,e.clone().setY(top),f.clone().setY(top))
    p.mesh.quad(key,b,a,e,f)
  }
  for(const side of sides)if(w>r*2)p.box(key,side*(r+w*.5)*.5,y,z-depth/2,w*.5-r,top-y,depth)
}
export function diamond(p:Plaza,y:number,size:number,z:number,colors=['ash','clean','dark','marble','ash','dark']){
  const v=(i:number,s:number,h:number)=>p.p(s*Math.sin(i*half),y+s*Math.cos(i*half),h)
  for(let j=0;j<colors.length;j++){
    const r=size*(1-j/colors.length),rr=size*(1-(j+1)/colors.length),d=z+(j%2?.02:0)
    for(let i=0;i<4;i++)p.mesh.quad(colors[j],v(i,r,d),v(i+1,r,d),v(i+1,rr,d+(j%2?-.02:.02)),v(i,rr,d+(j%2?-.02:.02)))
  }
}
export function windowArch(p:Plaza,y:number,w:number,h:number,z:number,key='void',trim=true){
  const r=w/2,top=y+h-r
  p.box(key,0,y,z-.03,w,h-r,.068)
  for(let i=0;i<10;i++){
    const v=(n:number)=>p.p(Math.cos(n*Math.PI/10)*r,top+Math.sin(n*Math.PI/10)*r,z)
    p.mesh.triangle(key,p.p(0,top,z),v(i),v(i+1))
  }
  if(trim){
    arch(p,top,r,r+.12,z+.11,.16,'pearl',10)
    for(const s of sides)p.box('ash',s*(r+.06),y,z+.01,.12,h-r,.17)
    p.box('clean',0,y-.1,z+.02,w+.37,.11,.32)
  }
}
export function spire(p:Plaza,h:number,r:number,y:number,key='clean'){
  p.box('pearl',0,y,0,r*2.3,h*.14,r*2.3)
  p.column(key,0,0,y+h*.13,y+h*.76,r,.07*r,6)
  p.column(key,0,0,y+h*.76,y+h*.84,r*.42,r*.42,6)
  p.column(key,0,0,y+h*.84,y+h,r*.42,.008,6)
}
export function cross(p:Plaza,y:number,h:number){
  p.column('bronze',0,0,y,y+h,.03*h,.023*h)
  p.mesh.beam('bronze',p.p(-.28*h,y+h*.69,0),p.p(.28*h,y+h*.69,0),.03*h)
}
export function ball(s:Structure,key:string,centre:Vector3,r:number,h=r,n=12){
  for(let i=0;i<8;i++){
    const a=(i-4)*Math.PI/8,b=(i-3)*Math.PI/8
    s.beam(key,centre.clone().setY(centre.y+Math.sin(a)*h),centre.clone().setY(centre.y+Math.sin(b)*h),r*Math.cos(a),n,r*Math.cos(b))
  }
}

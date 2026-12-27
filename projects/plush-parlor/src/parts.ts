// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function finish(color:number, metalness=0, roughness=.37){
  return new T.MeshStandardMaterial({color,metalness,roughness});
}
export function paint(color:number, metal=.06) {
  return new T.MeshPhysicalMaterial({color,metalness:metal,clearcoat:.87,clearcoatRoughness:.135,roughness:.285});
}
export function lamp(color:number,intensity=1){
  return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity)});
}
export function glass(color:number,opacity:number,metal=.13) {
  return new T.MeshPhysicalMaterial({
    color,roughness:.13,metalness:metal,transparent:true,opacity,depthWrite:false,
    clearcoat:1,clearcoatRoughness:.065,side:T.DoubleSide,forceSinglePass:true,
  });
}
export function finishes(){
  return {
    cream:paint(0xfffaef),pearl:paint(0xe9e3e8,.17),pink:paint(0xff477b),rose:paint(0xd61c5a,.22),
    shell:paint(0xff9fb9),navy:finish(0x372f50,.44,.38),rim:finish(0x958998,.77,.21),
    silver:finish(0xe1e4e9,.84,.25),chrome:finish(0xf5f4ff,.98,.13),gold:finish(0xffb945,.69,.25),
    teal:paint(0x52e2e9),seal:finish(0x392d43,.07,.65),rubber:finish(0xff5881,.04,.67),
    optic:glass(0xc5faff,.076),clear:glass(0xd0fcff,.32),acrylic:glass(0xc5dded,.53,.39),
    white:lamp(0xfff8e8,1.55),ice:lamp(0x81fdff,1.6),neon:lamp(0xff488e,1.55),honey:lamp(0xffd567,1.5),
  };
}
export type Finishes=ReturnType<typeof finishes>;
type Parent=T.Object3D;
export function add<G extends T.BufferGeometry,M extends T.Material>(p:Parent,geo:G,mat:M,x=0,y=0,z=0){
  const o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o;
}
export function box(p:Parent,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,r=0) {
  return add(p,r>0?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
}
export function cyl(p:Parent,m:T.Material,r:number,h:number,x:number,y:number,z:number,axis:'x'|'y'|'z'='y',n=32) {
  const o=add(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
  if(axis==='x')o.rotation.z=Math.PI/2;
  if(axis==='z')o.rotation.x=Math.PI/2;
  return o;
}
export function ell(p:Parent,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number) {
  const o=add(p,new T.SphereGeometry(1,24,16),m,x,y,z);
  o.scale.set(a,b,c);return o;
}
export function strip(p:Parent,m:T.Material,path:number[][],r:number,t=32,facets=8) {
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)));
  return add(p,new T.TubeGeometry(curve,t,r,facets,false),m);
}
export function face(p:Parent,m:T.Material,w:number,h:number,x:number,y:number,z:number,ry=0) {
  const o=add(p,new T.PlaneGeometry(w,h),m,x,y,z);
  o.rotation.y=ry;return o;
}
export function screw(p:Parent,m:Finishes,x:number,y:number,z:number,r=.0036){
  cyl(p,m.rim,r,.001,x,y,z,'z',12);
  cyl(p,m.silver,r*.87,.0012,x,y,z+.0003,'z',12);
  for(let i=0;i<2;i++)box(p,m.seal,r*1.16,r*.22,.0006,x,y,z+.00072).rotation.z=i*Math.PI*.5+x*57;
}

// Flatten only static children. Leave the glass sorted separately from opaque fittings.
export function batch(g:T.Group,shadow=false) {
  const sets=new Map<T.Material,T.BufferGeometry[]>();
  for(const obj of g.children.slice()){
    if(!(obj instanceof T.Mesh)||obj instanceof T.InstancedMesh||Array.isArray(obj.material)||obj.material.transparent)continue;
    obj.updateMatrix();
    const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
    geo.applyMatrix4(obj.matrix);
    const set=sets.get(obj.material)??[];
    set.push(geo);sets.set(obj.material,set);g.remove(obj);
    obj.geometry.dispose();
  }
  for(const [m,geos] of sets){
    const geo=mergeGeometries(geos);
    if(!geo)throw new Error('Incompatible cabinet geometry');
    const obj=add(g,geo,m);
    obj.castShadow=shadow;obj.receiveShadow=true;
    geos.forEach(source=>source.dispose());
  }
}
export function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d')!;
  draw(ctx);
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}
export function print(map:T.Texture,transparent=false){
  return new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent,side:T.FrontSide});
}
export function disposeTree(group:T.Object3D) {
  const mats=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>(), maps=new Set<T.Texture>();
  group.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Sprite){
      geometries.add(o.geometry);
      if(o instanceof T.InstancedMesh)o.dispose();
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        mats.add(m);if(m.map)maps.add(m.map);
      }
    }
  });
  for(const item of [...geometries,...mats,...maps])item.dispose();
}

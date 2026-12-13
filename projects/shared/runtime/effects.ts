// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Color, FogExp2, HemisphereLight, DirectionalLight, type Scene, BufferGeometry, Float32BufferAttribute, PointsMaterial, Points} from 'three';

export function atmosphere(scene:Scene,sky:number,ground:number,sun:number,density:number){
  scene.background=new Color(sky);
  scene.fog=new FogExp2(sky,density);
  const key=new DirectionalLight(sun,3);
  key.position.set(6,9,-3);
  scene.add(key,new HemisphereLight(0xfffcfa,ground,1.25));
  return key;
}
export function dust(scene:Scene,signal:AbortSignal,count:number,radius:number){
  const geometry=new BufferGeometry();
  const coords=Float32Array.from({length:count*3},()=>radius*(Math.random()-.5));
  geometry.setAttribute('position',new Float32BufferAttribute(coords,3));
  const material=new PointsMaterial({color:0xe3faff,size:.035,transparent:true,opacity:.54,depthWrite:false});
  const points=new Points(geometry,material);
  scene.add(points);
  signal.addEventListener('abort',()=>{geometry.dispose();material.dispose()},{once:true});
  return points;
}

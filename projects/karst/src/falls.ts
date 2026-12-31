// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, GLSL3, Group, Mesh,
  ShaderMaterial, Vector3,
} from 'three';
import type {Light} from './world';
import {random, type Fall} from './route';
import light from './light.glsl?raw';
import sheetVertex from './cascade.vert.glsl?raw';
import sheetFragment from './cascade.frag.glsl?raw';
import sprayVertex from './spray.vert.glsl?raw';
import sprayFragment from './spray.frag.glsl?raw';

/** The horizontal component stays almost constant. The time to the lower
 * pool, not a linear height coordinate, drives transport through the mesh. */
function cascade(fall:Fall, sky:Light, seed:number) {
  const [x,s,top,low,width,dx,ds] = fall;
  const stream = new Group();
  const rng = random(seed);
  const forward = new Vector3(dx,0,-ds).normalize();
  const edge = new Vector3(forward.z,0,-forward.x);
  const flightTime = Math.sqrt(2*(top-low)/9.81);
  const uniforms = {...sky, uFlow:{value:forward}, uAcross:{value:edge}, uDuration:{value:flightTime}};
  for(let layer=0;layer<2;layer++){
    const strands = layer ? 23 : 1;
    const p:number[]=[], uv:number[]=[], faces:number[]=[], parts:number[]=[];
    for(let j=0;j<strands;j++){
      const rows=92, columns=layer ? 6 : 56;
      const head = layer ? (rng()-.5)*1.12 : 0;
      const radius = layer ? .032+.163*rng() : 1;
      const velocity = layer ? .91+rng()*.273 : 1;
      const phase = rng()*123;
      const pull = (.5-rng())*.66;
      for(let i=0;i<=rows;i++){
        const t=i/rows*1.56-.51;
        const along = Math.max(0,t);
        const h = top - along*along*(top-low);
        const weight = .29+.92*along;
        const spread = (1.-.23*Math.sin(Math.PI*along)+.18*along);
        for(let k=0;k<=columns;k++) {
          const u = k/columns;
          const v = (head+(u-.5)*radius);
          const wobble = Math.sin(14.4*v+phase)*.09+Math.sin(30.3*v)*.05;
          const front = wobble*weight + (layer?.115:0);
          const side = width*v*spread + pull*along*along;
          const tx = x+dx*t*velocity+edge.x*side+forward.x*front;
          const tz = -s-ds*t*velocity+edge.z*side+forward.z*front;
          const ty = h+Math.sin(v*11.)*.069+Math.min(0,t)*.58 - 1.4*Math.max(0.,-t-.31)**2*20.;
          p.push(tx,ty,tz);
          uv.push(u,t);
          parts.push(phase,width*radius);
          const m=p.length/3-1;
          if(k && i) faces.push(m-columns-2,m-columns-1,m,m-columns-2,m,m-1);
        }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
    geo.setAttribute('pieces',new Float32BufferAttribute(parts,2));
    geo.setIndex(faces);
    const material = new ShaderMaterial({
      side: DoubleSide, uniforms, glslVersion:GLSL3, defines:layer?{VEIL:1}:{},
      vertexShader:light+'\n'+sheetVertex, fragmentShader:light+'\n'+sheetFragment, transparent:true,
      depthWrite:false, forceSinglePass:true,
    });
    const mesh = new Mesh(geo,material);
    mesh.renderOrder=2+layer;
    stream.add(mesh);
  }

  // Water thrown back ballistically at the lower lip. A second, slower fraction
  // is carried outwards as tiny droplets entrained in the cool air.
  const p:number[]=[], flight:number[]=[], uv:number[]=[], ids:number[]=[];
  const count = Math.ceil(880*width+230);
  for(let i=0;i<count;i++){
    const fog = i%39===0, airborne=i%2===0 && !fog;
    const off = (rng()-.5)*width*1.25;
    const spread = (rng()-.5)*.78;
    const time = rng()*13.;
    const speed = .42+rng()*1.3;
    const size = (fog ? -.31-rng()*1.45 : .005+rng()**2*.020)*Math.min(1.22,.88+.22*width);
    const drift=rng()-.5;
    for(let k=0;k<4;k++){
      if(airborne){
        p.push(x+edge.x*off*.88,top,-s+edge.z*off*.88);
      } else {
        p.push(x+dx+edge.x*off+forward.x*spread,low-.035,-s-ds+edge.z*off+forward.z*spread);
      }
      flight.push(size,time,airborne?-speed:speed,drift);
      uv.push(k%2, k>1?1:0);
    }
    const j = 4*i;
    ids.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('flight',new Float32BufferAttribute(flight,4));
  geo.setIndex(ids);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius+=6;
  Object.assign(uniforms,{uJump:{value:new Vector3(dx,low-top,-ds)}});
  const mist = new Mesh(geo,new ShaderMaterial({
    glslVersion:GLSL3, transparent:true, depthWrite:false, uniforms,
    vertexShader:light+'\n'+sprayVertex,fragmentShader:light+'\n'+sprayFragment,
  }));
  mist.renderOrder = 4;
  stream.add(mist);
  return stream;
}

export function waterfalls(falls: Fall[], sky:Light) {
  const family = new Group();
  falls.forEach((fall,i) => family.add(cascade(fall,sky,i*537+45)));
  return family;
}

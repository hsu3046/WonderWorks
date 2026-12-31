// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, GLSL3, Group, Mesh,
  ShaderMaterial, Vector3,
} from 'three';
import {random, water, type Point, type Survey} from './route';
import type {Light} from './world';
import type {Picture} from './picture';
import light from './light.glsl?raw';
import vertex from './air.vert.glsl?raw';
import fragment from './air.frag.glsl?raw';

const MOTE=0, LARVA=1, SILK=2, RAIN=3;

class Cloud {
  private points:number[]=[];
  private details:number[]=[];
  private uv:number[]=[];
  private faces:number[]=[];
  add(x:number,y:number,z:number,radius:number,kind:number,phase:number,duration=0) {
    const j=this.points.length/3;
    for(let i=0;i<4;i++){
      this.points.push(x,y,z);
      this.details.push(radius,kind,phase,duration);
      this.uv.push(i%2,Math.floor(i/2));
    }
    this.faces.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  mesh(material:ShaderMaterial){
    const geo = new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.points,3));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.setAttribute('details',new Float32BufferAttribute(this.details,4));
    geo.setIndex(this.faces);
    geo.computeBoundingSphere();
    geo.boundingSphere!.radius+=3;
    const mesh = new Mesh(geo,material);
    mesh.renderOrder = 6;
    return mesh;
  }
}

interface Tip {x:number; s:number; t:number; phase:number; cycle:number}
export class Air {
  readonly group = new Group();
  private tips: Tip[] = [];
  private then=0;
  lastDrop:Point = [0,0,-4];
  constructor(survey:Survey, sky:Light){
    const material = new ShaderMaterial({
      uniforms:sky,glslVersion:GLSL3,vertexShader:light+'\n'+vertex,fragmentShader:light+'\n'+fragment,
      blending:AdditiveBlending,transparent:true,depthWrite:false,
    });
    const rng=random(101);
    const silk=new Cloud();
    for(const [x,s,y] of survey.larvae){
      const r = .042+.113*rng()**2, phase = rng()*121;
      silk.add(x,y-.042,-s,r,LARVA,phase);
      if(rng()<.63){
        const length=.24+rng()*.51;
        silk.add(x,y-.046,-s,length,SILK,phase);
        // Only the brightest nearby strands resolve individually in the lamp.
        if(r>.076) {
          silk.add(x+.019,y-.043,-s+.016,length*.73,SILK,phase+.46);
          silk.add(x-.028,y-.043,-s-.024,length*.88,SILK,phase-.21);
        }
      }
    }
    this.group.add(silk.mesh(material));
    const drops=[new Cloud(),new Cloud()];
    for(const [x,s,y] of survey.drips) {
      const t=Math.sqrt((y-water(s))/4.905), cycle=t+2.6+9*rng();
      const phase=rng()*cycle;
      drops[s<96?0:1].add(x,y,-s,.007+.008*rng(),RAIN,phase,cycle);
      this.tips.push({x,s,t,phase,cycle});
    }
    for(const c of drops) {
      const m=c.mesh(material);
      m.geometry.boundingSphere!.radius+=12;
      this.group.add(m);
    }
    // Slowly settling silt in water, pollen near day, occasional motes in a lamp.
    for(let j=0;j<survey.path.length;j+=44) {
      const dust=new Cloud();
      for(let k=0;k<1480;k++){
        const a=survey.path[j+Math.floor(rng()*Math.min(44,survey.path.length-j))];
        const y=a[2]+rng()*(a[0]<52?21:13);
        dust.add(a[1]+(rng()-.5)*16,y,-a[0]-.5*rng(),.003+rng()**4*.019,MOTE,rng()*22.);
      }
      this.group.add(dust.mesh(material));
    }
  }
  update(time:number,eye:Vector3,picture:Picture) {
    const dt = time-this.then;
    this.then=time;
    if(dt<=0 || dt>.5) return;
    for(const q of this.tips){
      const distance=Math.hypot(q.x-eye.x,q.s+eye.z);
      if(distance>13) continue;
      if ((time+q.phase-q.t+q.cycle)%q.cycle<dt) {
        picture.ring(q.x,-q.s,time,.37);
        if(distance<5.8) this.lastDrop=[q.x,q.s,time];
      }
    }
  }
}

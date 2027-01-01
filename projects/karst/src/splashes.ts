// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry,Float32BufferAttribute,GLSL3,Points,ShaderMaterial,Vector4} from 'three';
import {random} from './route';
import type {Light} from './world';
import light from './light.glsl?raw';

// The splash shares the spray pass, so rock occludes the drops and water
// reflects them. Positions are launch velocities in metres per second.
export class Splashes {
  readonly points:Points;
  private hits=Array.from({length:4},()=>new Vector4(0,0,-10,0));
  private slot=0;
  constructor(sky:Light){
    const rng=random(3384), velocity=[], slot=[];
    for(let j=0;j<4;j++)for(let i=0;i<48;i++){
      const a=rng()*Math.PI*2, r=.54+1.66*rng();
      velocity.push(Math.cos(a)*r,.72+2.11*rng(),Math.sin(a)*r);
      slot.push(j);
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(velocity,3));
    geo.setAttribute('slot',new Float32BufferAttribute(slot,1));
    const mat=new ShaderMaterial({glslVersion:GLSL3,transparent:true,depthWrite:false,
      uniforms:{...sky,uFoot:{value:this.hits}},
      vertexShader:light+`
        uniform vec4 uFoot[4];
        in float slot;
        out float opacity;
        void main(){
          vec4 h=uFoot[int(slot)];
          float t=uTime-h.z;
          vec3 p=vec3(h.x,0.,h.y);
          p.y=levelAt(p);
          float rise=t*(position.y*h.w-4.905*t);
          p+=vec3(position.x*(.055+t),rise,position.z*(.055+t));
          float d=distance(p,uEye);
          opacity=smoothstep(0.,.052,rise)*smoothstep(.21,.68,d)*(.27+.16*position.y);
          gl_Position=opacity>0.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
          gl_PointSize=clamp((6.-position.y)/max(.28,d),1.1,5.);
        }`,
      fragmentShader:`
        uniform sampler2D tOpaque;
        uniform float uSeparate;
        in float opacity;
        out vec4 frag;
        void main(){
          if(uSeparate>.5 && gl_FragCoord.z>texelFetch(tOpaque,ivec2(gl_FragCoord.xy),0).x)discard;
          vec2 uv=(gl_PointCoord-.5)*vec2(2.45,2.);
          float a=opacity*(1.-smoothstep(.16,1.,dot(uv,uv)));
          frag=vec4(vec3(.48,.77,.84)*(1.15-.55*uv.y),a);
        }`,
    });
    this.points=new Points(geo,mat);
    this.points.frustumCulled=false;
    this.points.visible=false;
  }
  add(x:number,z:number,time:number,power:number){
    this.hits[this.slot].set(x,z,time,power);
    this.slot=(this.slot+1)%this.hits.length;
  }
  update(time:number){
    this.points.visible=this.hits.some(h=>time>=h.z && time-h.z<.74);
  }
}

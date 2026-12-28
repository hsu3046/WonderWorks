// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {seeded} from './objects';
import type {Passage} from './encounters';

// One draw call. Project each grain twice through the real camera to get the
// trail over a short exposure. Reversing or strafing moves the vanishing point.
export function motes(scene:T.Scene,passage:Passage){
  const count=3900,period=.24,random=seeded(7217);
  const seeds=new Float32Array(count*4);
  for(let j=0;j<seeds.length;j++)seeds[j]=random();
  const geometry=new T.InstancedBufferGeometry();
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0, 1,-1,0, 1,1,0, 0,1,0],3));
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  geometry.instanceCount=count;
  const uniforms={
    viewSize:{value:new T.Vector2()},origin:{value:new T.Vector3()},shutter:{value:new T.Vector3()},
    amount:{value:0},period:{value:period}
  };
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      varying vec2 uvLine;
      varying vec3 tone;
      varying float gain;
      uniform vec2 viewSize;
      uniform vec3 origin,shutter;
      uniform float amount,period;
      void main(){
        vec3 p=(fract(seed.xyz-origin+.5)-.5)*period;
        float d=length(p);
        vec3 start=mat3(viewMatrix)*(p+shutter);
        vec3 end=mat3(viewMatrix)*p;
        if(max(start.z,end.z)>-.002||d>period*.49){
          gl_Position=vec4(2.,2.,2.,1.); return;
        }
        vec4 a=projectionMatrix*vec4(start*10./(d+.065),1.);
        vec4 b=projectionMatrix*vec4(end*10./(d+.065),1.);
        vec2 v=(a.xy/a.w-b.xy/b.w)*viewSize*.5;
        float len=length(v);
        vec2 normal=len>.001?vec2(-v.y,v.x)/len:vec2(0.,1.);
        float width=(.58+.65*seed.w)*clamp(viewSize.y/850.,.86,1.7);
        float travel=clamp(len,1.4,viewSize.y*.095);
        vec2 offset=normal*position.y*width + vec2(normal.y,-normal.x)*travel*position.x;
        b.xy+=offset*2./viewSize*b.w;
        gl_Position=b;
        uvLine=position.xy;
        float fade=smoothstep(.009,.029,d)*(1.-smoothstep(.065,.117,d));
        tone=mix(vec3(.60,.78,1.),vec3(1.,.84,.67),smoothstep(.72,1.,fract(seed.z*5.)));
        gain=amount*fade*(.14+.78*pow(seed.w,2.))*(1.-.35*smoothstep(12.,65.,len));
      }`,
    fragmentShader:`
      varying vec2 uvLine;
      varying vec3 tone;
      varying float gain;
      void main(){
        float a=1.-smoothstep(.0,1.,abs(uvLine.y));
        float tail=(1.-uvLine.x)*(1.-uvLine.x);
        gl_FragColor=vec4(tone,gain*a*(.35+.65*tail)*(1.-smoothstep(.72,1.,uvLine.x)));
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
  return ()=>{
    const v=passage.intensity;
    mesh.visible=passage.enabled&&v>.008;
    if(!mesh.visible)return;
    uniforms.origin.value.copy(passage.center).divideScalar(period);
    uniforms.origin.value.sub(uniforms.shutter.value.copy(uniforms.origin.value).floor());
    uniforms.shutter.value.copy(passage.flow).multiplyScalar(.012+.013*v);
    uniforms.amount.value=Math.min(1,v*1.55)*(.78+.22*passage.belt);
    uniforms.viewSize.value.set(innerWidth,innerHeight);
  };
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {random} from '../../../projects/fog-mountain/src/land';
import type {Environment} from './air';
import {geography} from './alps';
import type {Flight} from './flight';
import {smooth} from './relief';

// A few windblown seeds hover just above the same turf as the grass.
// Keep their light local to the meadow, even when looking down a cliff.
export function drift(scene:T.Scene,env:Environment) {
  const quad=new T.PlaneGeometry();
  const g=new T.InstancedBufferGeometry();
  g.setIndex(quad.index);
  g.setAttribute('position',quad.attributes.position);
  const rand=random(392);
  g.instanceCount=128;
  g.setAttribute('mote',new T.InstancedBufferAttribute(
    Float32Array.from({length:g.instanceCount*4},()=>rand()),4));
  const intensity={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{...env,intensity},transparent:true,depthWrite:false,
    vertexShader:geography+/* glsl */`
      attribute vec4 mote;
      uniform vec2 uTravel;
      uniform float uTime,uMirror,intensity;
      uniform vec3 uSun,uBeam;
      varying vec2 vPoint;
      varying vec4 vLight;
      void main(){
        vec3 flow=vec3(uTravel.x,.48*sin(uTime*.91+mote.w*42.),uTravel.y);
        vec3 delta=mod(mote.xyz*48.+flow-cameraPosition+24.,48.)-24.;
        vec3 p=mat3(viewMatrix)*delta;
        float range=length(p);
        if(uMirror>0.||range>=24.||p.z>=-3.){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        vec3 world=cameraPosition+delta;
        float ground=heightAt(world.xz);
        float height=world.y-ground;
        float cover=meadowCover(world.xz)*smoothstep(565.65,568.,ground)
          *(1.-smoothstep(1920.,2210.,ground));
        float loft=smoothstep(0.,.55,height)*(1.-smoothstep(1.5,6.,height));
        float radius=.005+.008*mote.w;
        vPoint=position.xy*2.;
        p.xy+=radius*vPoint;
        float sun=max(0.,dot(delta/range,uSun));
        float alpha=smoothstep(3.,6.,-p.z)*(1.-smoothstep(11.,24.,range));
        vLight=vec4(vec3(.54,.36,.12)*(.33+.58*uBeam),
          intensity*cover*loft*alpha*(.10+.09*mote.w+.10*sun));
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vPoint;
      varying vec4 vLight;
      void main(){
        float blur=1.-smoothstep(.0,1.,dot(vPoint,vPoint));
        gl_FragColor=vec4(vLight.rgb,vLight.a*blur);
        #include <colorspace_fragment>
      }`,
  });
  const field=new T.Mesh(g,mat);
  field.frustumCulled=false;
  scene.add(field);
  return (f:Flight,reduced:boolean)=>{
    intensity.value=smooth(.05,1.1,f.elapsed)*smooth(3,9,f.airspeed)*(1-smooth(6,16,f.clearance));
    field.visible=!reduced&&intensity.value>0;
  };
}

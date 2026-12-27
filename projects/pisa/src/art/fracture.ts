// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import type {Fracture} from '../impact.ts'
import type {Lighting} from '../light.ts'
import {splits} from './splits.ts'
import {dust,rubble} from './rubble.ts'
import {inPiazza} from './sun.ts'

export function brokenStone(d:Fracture,origin:{x:number,z:number},gravity:number,lights:Lighting){
  const surface=inPiazza(lights),seconds=new T.Uniform(0)
  const {x,z}=origin
  const seed=Math.round(22577*x+47729*z)
  const shape=splits(d.radius,lights.fields.sun.value,seed)
  const scars=new T.Mesh(shape,new T.ShaderMaterial({
    uniforms:{...surface.uniforms,seconds,span:{value:.042+.021*d.radius}},
    side:T.DoubleSide,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec2 tone;
      varying vec3 world;varying vec2 tint,local;
      void main(){
        local=position.xz;tint=tone;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:surface.glsl+`
      uniform float seconds,span;
      varying vec3 world;varying vec2 tint,local;
      void main(){
        float front=.064+1.07*sqrt(min(seconds/span,1.));
        float edge=1.-smoothstep(front-.067,front,length(local));
        float light=sunlightAt(world);
        vec3 shade=mix(vec3(.506,.561,.641),vec3(1.,.959,.873),light);
        vec3 cut=vec3(.975,.889,.768)*tint.x*shade;
        gl_FragColor=vec4(cut,edge*tint.y);
      }
    `
  }))
  const chips=rubble(d,gravity,seconds,lights,seed)
  const powder=dust(d,seconds,lights,seed)
  const root=new T.Group()
  root.name='fracture'
  root.scale.setScalar(d.radius)
  root.position.set(x+d.x,.00017,z+d.z)
  root.add(scars,chips,powder)
  return {root,move(time:number){
    root.visible=time>=d.time
    seconds.value=Math.max(0,Math.min(d.lifetime,time-d.time))
    powder.visible=seconds.value>0&&seconds.value<d.lifetime
  },dispose(){
    for(const mesh of [scars,chips,powder]){
      mesh.geometry.dispose();mesh.material.dispose()
    }
  }}
}

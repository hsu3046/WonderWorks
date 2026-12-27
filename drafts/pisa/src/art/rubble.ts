// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {random,tau} from './kit.ts'
import type {Fracture} from '../impact.ts'
import type {Lighting} from '../light.ts'
import {inPiazza} from './sun.ts'

// Distances are in crack radii, time in seconds. Each flake has its own
// launch vector and impact time, all in one draw. No cached particle state.
export function rubble(d:Fracture,gravity:number,seconds:T.Uniform<number>,lights:Lighting,seed:number){
  const pos:number[]=[],launch:number[]=[],face:number[]=[],tri:number[]=[]
  const rand=random(seed+63),light=inPiazza(lights)
  const count=24+Math.round(29*d.radius)
  for(let j=0;j<count;j++){
    const angle=tau*rand()
    const size=.003+.023*rand()**2.6
    const time=(.12+.64*rand()**1.46)*d.lifetime
    const distance=(.12+.83*rand())*(.25+.78*time/d.lifetime)
    const start=.049+.204*rand()
    const brightness=.33+.54*rand()
    const add=(x:number,y:number,z:number)=>{
      pos.push(x*size,y*size,z*size)
      launch.push(Math.cos(angle)*distance,Math.sin(angle)*distance,time,start)
      face.push(brightness,rand()-.5)
      return pos.length/3-1
    }
    const top=add(rand()-.5,.42+.68*rand(),rand()-.5)
    const sides=4+Math.floor(rand()*4)
    for(let i=0;i<sides;i++){
      const a=tau*(i+.35*rand())/sides
      add(Math.cos(a)*(.59+.63*rand()),0,Math.sin(a)*(.43+.44*rand()))
      tri.push(top,top+1+i,top+1+(i+1)%sides)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('launch',new T.Float32BufferAttribute(launch,4))
  geometry.setAttribute('face',new T.Float32BufferAttribute(face,2))
  geometry.setIndex(tri)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.3)
  const material=new T.ShaderMaterial({
    uniforms:{...light.uniforms,seconds,sun:lights.fields.sun,gravity:{value:gravity/d.radius}},
    side:T.DoubleSide,
    vertexShader:`
      uniform float seconds,gravity;
      attribute vec4 launch;attribute vec2 face;
      varying vec3 world;varying float shade;
      void main(){
        float flight=launch.z;
        float t=min(flight,seconds);
        float secondary=min(.21*flight,max(0.,seconds-flight));
        float height=.5*gravity*(t*(flight-t)+secondary*(.21*flight-secondary));
        float phase=t/flight;
        float spin=(phase+.21*secondary/flight)*(5.+face.x*14.);
        float c=cos(spin),s=sin(spin);
        vec3 p=position;
        p.xz=mat2(c,s,-s,c)*p.xz;
        float roll=1.28*sin(phase*6.283185);
        p.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
        p.y+=height;
        p.xz+=normalize(launch.xy)*launch.w+launch.xy*(phase+.43*secondary/flight);
        world=(modelMatrix*vec4(p,1.)).xyz;
        shade=face.x+face.y*.13;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:light.glsl+`
      uniform vec3 sun;varying vec3 world;varying float shade;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float direct=max(0.,dot(n,sun))*sunlightAt(world);
        vec3 colour=shade*(vec3(.36,.375,.41)+max(0.,n.y)*.28+vec3(.594,.49,.36)*direct);
        gl_FragColor=vec4(colour*vec3(1.,.933,.81),1.);
      }
    `
  })
  return new T.Mesh(geometry,material)
}

export function dust(d:Fracture,seconds:T.Uniform<number>,lights:Lighting,seed:number){
  const rand=random(seed+936),light=inPiazza(lights)
  const pos:number[]=[],dir:number[]=[],tri:number[]=[]
  const count=11+Math.round(4*d.radius)
  for(let j=0;j<count;j++){
    const start=pos.length/3
    const a=tau*(j+rand())/count,dist=.39+.57*rand(),height=.054+.144*rand()
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      pos.push(x,y,j)
      dir.push(Math.cos(a)*dist,Math.sin(a)*dist,height,(j*.618034)%1)
    }
    tri.push(start,start+1,start+2,start+2,start+1,start+3)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('plume',new T.Float32BufferAttribute(dir,4))
  geometry.setIndex(tri)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.44)
  const material=new T.ShaderMaterial({
    uniforms:{...light.uniforms,seconds,lifetime:{value:d.lifetime},radius:{value:d.radius}},
    depthWrite:false,transparent:true,
    vertexShader:`
      uniform float seconds,lifetime,radius;
      attribute vec4 plume;
      varying vec2 uvDust;varying float phase,seed;varying vec3 world;
      void main(){
        float u=clamp(seconds/lifetime*(1.+.51*plume.w),0.,1.);
        vec2 centre=plume.xy*(.142+.85*(1.-exp(-4.7*u)));
        vec3 p=vec3(centre.x,plume.z*(1.-exp(-6.*u)),centre.y);
        vec2 sz=vec2(.127+.23*sqrt(u)) * vec2(1.+.21*plume.w,.62+.13*plume.w);
        vec3 offset=vec3(position.xy*sz*radius,0.);
        world=(modelMatrix*vec4(p,1.)).xyz+offset*mat3(viewMatrix);
        uvDust=position.xy;seed=position.z;phase=u;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:light.glsl+`
      uniform float radius;varying vec2 uvDust;varying float phase,seed;varying vec3 world;
      float hash2(vec2 u){
        vec3 p=fract(u.xyx*vec3(.1139,.1131,.0973));
        p+=dot(p,p.yxz+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float cloud(vec2 p){
        vec2 a=floor(p),q=fract(p);
        q=q*q*(3.-2.*q);
        return mix(mix(hash2(a),hash2(a+vec2(1.,0.)),q.x),
          mix(hash2(a+vec2(0.,1.)),hash2(a+vec2(1.)),q.x),q.y);
      }
      void main(){
        vec2 p=uvDust*3.88+seed*31.-vec2(phase*.65,1.88*phase);
        float grit=.5*cloud(p)+.25*cloud(p*2.4)+.125*cloud(p*5.6)+.0625*cloud(p*11.);
        float opacity=(1.-smoothstep(.16,.97,length(uvDust)+.36*(.48-grit)));
        opacity*=smoothstep(0.,.064,phase)*(1.-smoothstep(.11,.94,phase))*smoothstep(0.,.031,world.y/radius);
        vec3 shade=mix(vec3(.64,.61,.566),vec3(.923,.856,.734),sunlightAt(world));
        gl_FragColor=vec4(shade+.13*grit,opacity*(.13+.37*grit));
      }
    `
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.renderOrder=3
  return mesh
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { machines, mixSeed } from './layout'
import { shellColors } from './graphics'
import { radius, settle } from './stock'
import type { Shop } from './shop'

// Two triangles bound the exact projection of each sphere. Its seam, highlights
// and depth come from the ray/sphere intersection, including in the floor pass.
// Every physical capsule has one fixed slot, irrespective of the visitor's eye.
const vertexShader=`
  attribute float live;
  attribute vec3 bin;
  uniform vec2 pulse;
  varying vec2 xy;
  flat varying vec3 centre, shade, pole, label;
  flat varying mat3 axes;
  flat varying float ratio;
  const float r=${radius.toFixed(7)};
  void main(){
    if(live<.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
    centre=instanceMatrix[3].xyz;
    if(bin.x==pulse.x)centre.y+=bin.y*pulse.y;
    pole=instanceMatrix[1].xyz;
    label=instanceMatrix[2].xyz;
    shade=instanceColor*bin.z;
    vec3 eye=cameraPosition-centre;
    vec3 Z=normalize(eye);
    vec3 X=normalize(cross(abs(Z.y)<.9999?vec3(0.,1.,0.):vec3(0.,0.,1.),Z));
    axes=mat3(X,cross(Z,X),Z);
    ratio=r/length(eye);
    xy=position.xy;
    vec3 point=centre+axes*vec3(xy*r*inversesqrt(1.-ratio*ratio),0.);
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`
const fragmentShader=`
  uniform mat4 projectionMatrix;
  varying vec2 xy;
  flat varying vec3 centre, shade, pole, label;
  flat varying mat3 axes;
  flat varying float ratio;
  const float r=${radius.toFixed(7)};
  void main(){
    float d=dot(xy,xy);
    if(d>=1.)discard;
    float z=sqrt(1.-d);
    float k=1.-ratio*ratio;
    float f=1./(k+d*ratio*ratio);
    vec3 N=axes*vec3(xy*(1.-ratio*z)*sqrt(k)*f,(z*k+d*ratio)*f);
    vec3 point=centre+N*r;
    vec4 p=projectionMatrix*viewMatrix*vec4(point,1.);
    gl_FragDepth=.5+.5*p.z/p.w;

    // Moulded lip, clear upper half and a curl of printed paper inside it.
    float t=dot(pole,N), u=dot(label,N);
    float w=max(.009,.55*fwidth(t)),v=max(.012,.55*fwidth(u));
    float rim=1.-smoothstep(.033-w,.041+w,abs(t));
    float bead=1.-smoothstep(.01,.023+w,abs(abs(t)-.061));
    float cap=smoothstep(-w,w,t);
    vec3 colour=mix(shade,vec3(.48,.57,.62)+.19*shade,.37*cap);
    float paper=smoothstep(.09-w,.13+w,t)*(1.-smoothstep(.71-w,.75+w,t))*smoothstep(.22-v,.3+v,u);
    float printLine=smoothstep(.29,.36,fract(t*9.));
    printLine=mix(printLine,.69,smoothstep(.018,.065,w));
    colour=mix(colour,vec3(.53,.49,.45)*(.56+.44*printLine),.85*paper);
    vec3 V=normalize(cameraPosition-point),R=reflect(-V,N);
    float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
    float wash=.58+.27*N.y+.19*max(.0,dot(N,normalize(vec3(-.4,.8,.53))));
    vec3 rgb=colour*wash*(1.-.51*rim)+.10*bead+.018;
    // Reflected strip lights stay in shop coordinates as the camera moves.
    float stripe=smoothstep(.86,.985,R.y)*.41;
    float glint=pow(max(0.,dot(R,normalize(vec3(-.55,.81,.29)))),38.)*.59;
    float soft=pow(max(0.,dot(R,normalize(vec3(.86,.39,-.27)))),22.)*.21;
    rgb+=vec3(.98,.995,1.)*((glint+stripe+soft)*(1.-.6*rim)+.24*edge);
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
  }`

export function hopper(scene:T.Scene,world:T.Matrix4[]){
  const length=machines.reduce((sum,m)=>sum+m.capacity,0)
  const live=new T.InstancedBufferAttribute(new Uint8Array(length),1).setUsage(T.DynamicDrawUsage)
  const bin=new T.InstancedBufferAttribute(new Float32Array(length*3),3)
  const plane=new T.PlaneGeometry(2,2)
  plane.setAttribute('live',live);plane.setAttribute('bin',bin)
  const pulse=new T.Vector2(-1,0)
  const resin=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{pulse:{value:pulse}}})
  const balls=new T.InstancedMesh(plane,resin,length)
  balls.name='Capsule hoppers'
  balls.frustumCulled=false
  const packs=Array.from({length:12},(_,n)=>settle(n+18,(n+18)*73+1))
  const colours=shellColors.map(c=>new T.Color(c))
  const mat=new T.Matrix4(),spin=new T.Euler()
  const starts=new Uint16Array(machines.length)
  let cursor=0
  for(const m of machines){
    starts[m.id]=cursor
    for(const [j,p] of packs[m.capacity-18].entries()){
      const k=m.id*82+j*334
      spin.set(mixSeed(k)*3,mixSeed(k+21)*6,mixSeed(k+32)*3)
      mat.makeRotationFromEuler(spin).setPosition(m.id%2?p.x:-p.x,p.y,p.z)
      balls.setMatrixAt(cursor,mat.premultiply(world[m.id]))
      balls.setColorAt(cursor,colours[Math.floor(mixSeed(k+58)*colours.length)])
      bin.setXYZ(cursor++,m.id,.001+.0015*mixSeed(m.id+j),.68+1.39*(p.y-.33)+1.3*(p.z+.122))
    }
  }
  scene.add(balls)
  // Upload only a byte mask on a frustum/stock change. Never stream the
  // immutable transforms or colours, and never cull a row within a visible bin.
  const counts=new Uint8Array(machines.length)
  let changed=false
  function show(i:number,n:number){
    const then=counts[i]
    if(then===n)return
    const start=starts[i]
    live.array.fill(n>then?1:0,start+Math.min(n,then),start+Math.max(n,then))
    changed=true;counts[i]=n
  }
  function commit(shop:Shop){
    if(changed){live.needsUpdate=true;changed=false}
    pulse.set(shop.machine?.id??-1,shop.crank.active?Math.sin(shop.turn*12*Math.PI)**4:0)
  }
  return {show,commit}
}

// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {whaleMotion,WHALE_PERIOD} from './wildlife-motion.ts';
import {flukeEdge,halfSpan} from './humpback.ts';

type WhalePose=ReturnType<typeof whaleMotion>;
/** Fixed GPU pools share scene time; no extra animation loop or reflection render. */
export function createWhaleWater(scene:T.Scene,water:T.ShaderMaterial){
 const uniforms={time:{value:0},phase:{value:0},breath:{value:-1},heading:{value:0},
  blow:{value:new T.Vector3()},fluke:{value:new T.Matrix4()},body:{value:new T.Vector3()},impact:{value:new T.Vector3()},
  impactHeading:{value:0},impactPhase:{value:29},span:{value:0},
  tint:water.uniforms.sunColor,waterTint:water.uniforms.waterColor};
 const count=2800,seeds=new Float32Array(count*4),edge=new Float32Array(count*3);
 const contact=new T.BufferAttribute(new Float32Array(count*4),4);
 const point=new T.Vector3();
 // Independent seeds avoid the radial spokes produced by correlated launch angles and speeds.
 const random=(n:number)=>T.MathUtils.euclideanModulo(Math.sin(n*87.71)*43758.5453,1);
 for(let i=0;i<count;i++){
  seeds.set([random(i*3),random(i*3+1),random(i*3+2),i<900?0:i<1500?1:2],i*4);
  flukeEdge(seeds[i*4+1]*2-1,point).toArray(edge,i*3);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(edge,3));
 geo.setAttribute('seed',new T.BufferAttribute(seeds,4));
 geo.setAttribute('contact',contact);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
 vertexShader:`attribute vec4 seed,contact;uniform float time,phase,breath,impactHeading;uniform vec3 blow;uniform mat4 fluke;varying float opacity;varying float softness;
 void main(){float angle=seed.y*6.2831853;vec3 p;float size;float alpha;float age;
  if(seed.w<.5){
   age=breath*5.-seed.x*1.32;float a=max(age,0.);
   // Coarse droplets fall back through the expanding windblown mist.
   softness=step(.36,seed.z);
   float speed=fract(seed.z*8.31+seed.y*3.7);
   float fan=.055+a*(.22+speed*1.65)*smoothstep(.0,.65,a);
   float jet=(5.1+speed*3.4)*(1.-exp(-a*3.1))-.39*a*a;
   float arc=a*(8.+speed*4.2)-4.9*a*a;
   p=blow+vec3(cos(angle)*fan+a*a*.27,mix(arc,jet,softness),sin(angle)*fan+a*.42);
   float life=mix(2.45,3.45,softness);
   alpha=step(0.,age)*smoothstep(.0,.34,p.y)*(1.-smoothstep(life*.38,life,a));
   size=mix(.055+speed*.085,.24+a*.53,softness);
   opacity=alpha*mix(.65,.098,softness)*(1.-smoothstep(.64,life,a));
  }else if(seed.w<1.5){
   // Short rivulets fall from the irregular trailing edge while the flukes lift.
   age=fract(time*1.17+seed.x)*.85;
   p=(fluke*vec4(position,1.)).xyz;
   p+=vec3(cos(angle)*.20*age,-4.9*age*age,sin(angle)*.22*age);
   opacity=smoothstep(20.,22.,phase)*(1.-smoothstep(24.,28.,phase))*smoothstep(.05,.26,p.y)
     *(1.-smoothstep(.25,.85,age))*.45;
   softness=0.;size=.025+seed.z*.067;
  }else{
   // Low, staggered sheets of spray follow the flukes across the waterline.
   age=phase-contact.w+.21-seed.x*.43;
   float a=max(0.,age);
   float jitter=fract(53.71*seed.x+seed.y*31.19);
   float speed=.6+jitter*2.6;
   float launch=(1.2+seed.z*3.1)*(.78+.22*sin(angle*7.));
   vec2 forward=vec2(sin(impactHeading),cos(impactHeading));
   vec2 drift=forward*(jitter-.62)*2.+vec2(cos(seed.x*35.),sin(seed.x*35.));
   vec2 q=contact.xz+drift*(.32+speed*a*.56);
   p=vec3(q.x,.09+a*(launch-4.9*a),q.y);
   softness=step(.66,jitter);
   opacity=step(0.,age)*smoothstep(.03,.22,p.y)*(1.-smoothstep(.28,.94,a))*mix(.62,.19,softness);
   size=mix(.038+seed.z*.069,.28+a*.47,softness);
  }
  vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=opacity>.001?clamp(size*850./max(1.,-mv.z),1.,52.):0.;
 }`,fragmentShader:`uniform vec3 tint;varying float opacity;varying float softness;
 void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||opacity<.001)discard;
  float shape=mix(1.-smoothstep(.2,1.,r),exp(-r*r*3.)*(1.-smoothstep(.75,1.,r)),softness);
  gl_FragColor=vec4(mix(vec3(.68,.83,.85),tint,.28),shape*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const spray=new T.Points(geo,material);spray.name='WhaleBreathAndSplash';spray.frustumCulled=false;scene.add(spray);

 // Two patches of turbulent foam, one over the back and one along the entry line.
 const waveGeo=new T.PlaneGeometry(2,2);
 waveGeo.setAttribute('entry',new T.InstancedBufferAttribute(new Float32Array([0,1]),1));
 const waveMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`attribute float entry;uniform float heading,impactHeading;
 uniform vec3 body,impact;varying vec2 q;varying float tail;
 void main(){
  tail=entry;q=position.xy*mix(vec2(9.,16.),vec2(15.,8.),entry);
  float a=mix(heading,impactHeading,entry);
  vec2 p=mix(body.xz,impact.xz,entry)+mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.085,p.y,1.);
 }`,fragmentShader:`uniform vec3 tint,waterTint;uniform float time,phase,impactPhase,span;
 varying vec2 q;varying float tail;
 float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  vec2 drift=vec2(.16,.23)*time;
  float swell=noise(q*.79+drift)-.5;
  float broken=noise(q*2.4-drift+swell*2.)*.68+noise(q*6.+drift)*.32;
  float density;
  if(tail>.5){
   float u=abs(q.x)/max(1.,span);
   float age=phase-impactPhase+.25-.48*u*u;
   float distanceToEntry=length(vec2(max(0.,abs(q.x)-span*.89),q.y+.38*sin(q.x)+swell*1.55));
   float wash=1.-smoothstep(.05,1.55+max(age,0.)*.57,distanceToEntry);
   float wave=1.-smoothstep(0.,.72,abs(distanceToEntry-age*1.38));
   density=(wash*.69+wave*.24)*smoothstep(-.38,.18,age)*(1.-smoothstep(.4,5.,age));
  }else{
   float offset=smoothstep(18.,24.,phase);
   vec2 local=vec2(q.x,(q.y+offset*7.)*.42);
   float d=length(local)+swell*.91;
   float front=3.4-offset*1.55+sin(q.y*1.28+time)*.14;
   density=(1.-smoothstep(.05,1.5,abs(d-front)))*smoothstep(2.,5.,phase)*(1.-smoothstep(20.,24.,phase))*.32;
  }
  float foam=smoothstep(.33,.79,broken);
  float alpha=density*(.08+foam*.92);
  if(alpha<.004)discard;
  gl_FragColor=vec4(mix(waterTint,mix(vec3(.54,.73,.72),tint,.22),.45+.55*foam),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const waves=new T.InstancedMesh(waveGeo,waveMat,2);waves.name='WhaleDisplacementWaves';waves.frustumCulled=false;scene.add(waves);

 // Sample the animated edge once per dive. Interpolate crossings in scene time,
 // so seeking or dropping frames never detaches the wake from the point of entry.
 const steps=32;
 const samples=Array.from({length:steps+1},(_,i)=>({
  edge:flukeEdge(i*2/steps-1,new T.Vector3()),previous:new T.Vector3(),hit:new T.Vector4()
 }));
 let lastCycle=-Infinity;
 function prepareDive(time:number,w:WhalePose,pose:(t:number,w:WhalePose)=>T.Matrix4){
  const cycle=Math.floor((time+5)/WHALE_PERIOD);
  if(w.phase<20||cycle===lastCycle)return;
  lastCycle=cycle;
  const start=time-w.phase,dt=.125;
  for(let phase=25;phase<=31;phase+=dt){
   const t=start+phase,transform=pose(t,whaleMotion(t));
   for(const {edge,previous,hit} of samples){
    point.copy(edge).applyMatrix4(transform);
    if(phase>25&&previous.y>.05&&point.y<=.05){
     const f=(previous.y-.05)/(previous.y-point.y);
     previous.lerp(point,f);
     hit.set(previous.x,.08,previous.z,phase-dt+dt*f);
    }
    previous.copy(point);
   }
  }
  const center=samples[steps/2].hit,left=samples[0].hit,right=samples[steps].hit;
  uniforms.impact.value.set(center.x,.08,center.z);
  uniforms.impactPhase.value=center.w;
  uniforms.impactHeading.value=Math.atan2(left.z-right.z,right.x-left.x);
  uniforms.span.value=Math.hypot(left.z-right.z,right.x-left.x)*.5;
  const hit=new T.Vector4();
  for(let i=1500;i<count;i++){
   const u=T.MathUtils.clamp((edge[i*3]/halfSpan+1)*steps*.5,0,steps);
   const j=Math.min(steps-1,Math.floor(u));
   hit.copy(samples[j].hit).lerp(samples[j+1].hit,u-j);
   contact.setXYZW(i,hit.x,hit.y,hit.z,hit.w);
  }
  contact.needsUpdate=true;
 }
 function update(time:number,w:WhalePose,blow:T.Vector3,fluke:T.Matrix4){
  uniforms.time.value=time;uniforms.phase.value=w.phase;uniforms.breath.value=w.spout;uniforms.heading.value=w.heading;
  uniforms.blow.value.copy(blow);uniforms.fluke.value.copy(fluke);uniforms.body.value.set(w.x,0,w.z);
  spray.visible=w.spout>=0||(w.phase>20&&w.phase<32);
  waves.visible=w.phase>2&&w.phase<35;
 }
 return {prepareDive,update};
}

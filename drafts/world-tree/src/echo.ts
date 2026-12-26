// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {AdditiveBlending,BufferGeometry,Float32BufferAttribute,Points,ShaderMaterial,type Scene,type PerspectiveCamera} from 'three';
import {creatures} from './habitat';
import {V,type Uniforms} from './model';
import {air} from './light';
import {random,TAU,TOP} from './land';
import type {Grove} from './forest';

// Project real bough sockets, avoiding a raycast against millions of moving needles.
// A press between them still elicits a local answer in the plane of the closest roost.
export function makePick(grove:Grove,feature:V) {
  const sockets=[...creatures.map(({p,size})=>p.clone().add(new V(0,size*.52,0))),feature,new V(0,TOP,0),new V(0,9,8),new V(-1,6,33),new V(7,4,165),
    new V(-12.8,3,159),new V(0,0,159),...grove.layers.flat().map(l=>l.anchor)];
  const clip=new V();
  return (x:number,y:number,camera:PerspectiveCamera) => {
    let best=1e6,chosen=feature;
    for(const p of sockets){
      clip.copy(p).project(camera);
      if(clip.z<0||clip.z>=1) continue;
      const metric=(camera.aspect*(clip.x-x))**2+(clip.y-y)**2+camera.position.distanceToSquared(p)*1e-7;
      if(metric<best){chosen=p;best=metric;}
    }
    const depth=clip.copy(chosen).project(camera).z;
    const at=new V(x,y,depth).unproject(camera);
    return at.lerp(chosen,best<.015?.86:.09);
  };
}

export function pollen(scene:Scene,uniforms:Uniforms){
  const rng=random(429),p:number[]=[];
  for(let i=0;i<380;i++)p.push(rng(-1,1),rng(0,TAU),rng(.015,1.));
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  const material=new ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:air+/* glsl */`
    varying vec3 colour;
    void main(){
      float r=position.z,angle=position.y;
      float age=uTime-uEcho.w-.31*r;
      vec3 toEye=cameraPosition-uEcho.xyz;
      float scale=clamp(length(toEye)*.06,.55,9.);
      float t=clamp(age/2.7,0.,1.);
      vec3 p=uEcho.xyz+(1.-exp(-t*6.))*scale*vec3(cos(angle)*r,sin(angle)*r,position.x*.64);
      p.y+=scale*t*(1.5+.6*r);
      p.x+=scale*sin(1.4*t*3.14+r*4.)*t*.65;
      p+=normalize(toEye)*(.4*scale);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp((.003+.015*r)*uPixels.y,3.,46.);
      colour=mix(gold,ice,step(.74,position.x))*(1.-t)*(1.-t)*3.46;
      if(age<0.||age>2.70)gl_Position=vec4(4.,4.,4.,1.);
    }`,
    fragmentShader:`varying vec3 colour;void main(){
      float r=length(gl_PointCoord-.5);gl_FragColor=vec4(colour*(exp(-r*15.)+.18*exp(-r*7.)),1.);
    }`});
  const mesh=new Points(geo,material);
  mesh.frustumCulled=false;mesh.renderOrder=86;mesh.name='Call to the branches';
  scene.add(mesh);
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {BufferAttribute,BufferGeometry,Mesh,ShaderMaterial,SRGBColorSpace,TextureLoader,Vector3 as V,
  type Scene,type Texture} from 'three';
import {air} from './light';
import {creatures} from './habitat';
import type {Uniforms} from './model';

// Local, Y up, one unit across the longest dimension. Mesh pivots were measured from
// the four neutral poses. Keep toes fixed when the ears, muzzle, chest or tail move.
const animals=['owl','fox','hare','squirrel'] as const;
type Species=typeof animals[number];
const feet:Record<Species,readonly [number,number,number]>={
  owl:[.005,-.436,.21],fox:[.12,-.485,-.154],hare:[0,-.454,.04],squirrel:[0,-.399,-.059],
};
const file=(name:string)=>document.getElementById('animal-'+name)?.textContent||
  import.meta.env.BASE_URL+'animals/'+name;
async function mesh(name:Species){
  const response=await fetch(file(name+'.bin'));
  if(!response.ok)throw Error('Could not load '+name+' mesh, HTTP '+response.status);
  const data=await response.arrayBuffer(),[version,n,i]=new Uint32Array(data,0,3);
  if(version!==0x31574146||12+n*17+2*i!==data.byteLength||!n||!i)throw Error('Invalid '+name+' mesh');
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Int16Array(data,12,n*3),3,true));
  g.setAttribute('uv',new BufferAttribute(new Uint16Array(data,12+6*n,n*2),2,true));
  g.setIndex(new BufferAttribute(new Uint16Array(data,12+10*n,i),1));
  const start=12+10*n+2*i;
  g.setAttribute('normal',new BufferAttribute(new Int8Array(data,start,n*3),3,true));
  g.setAttribute('fiber',new BufferAttribute(new Int8Array(data,start+n*3,n*4),4,true));
  return g;
}

const vertex=air+/* glsl */`
attribute vec4 fiber;
varying vec3 vP,vN;
varying vec4 vT;
varying vec2 vUv;
varying float nearFeet;
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position*.5,n=normal,tangent=fiber.xyz;
  float y=p.y;
  vec3 loc=modelMatrix[3].xyz;
  float seed=loc.z*1.57;
  float t=uTime+seed;
  vec3 eye=cameraPosition-loc;
  // The animals turn within a limited range. Shadows use rest pose, not the light as a target.
  vec3 forward=normalize(modelMatrix[2].xyz);
  vec3 right=normalize(modelMatrix[0].xyz);
  float look=atan(dot(eye,right),dot(eye,forward));
  float curious=uCasting?0.:(1.-smoothstep(5.,13.,length(eye)));
  float listen=.5+.5*tanh(2.4*sin(t*1.08)+.83*sin(t*2.13));
  float breathe=sin(t*2.57)+.3*sin(t*4.15);
  float startle=exp(-.34*dot(loc-uEcho.xyz,loc-uEcho.xyz))*exp(-1.6*max(0.,uTime-uEcho.w));
  float flex=0.,yaw=0.,tilt=0.;
  vec3 pivot=vec3(0.);
  #if KIND == 0
    pivot=vec3(.0,.188,.257);
    flex=smoothstep(.105,.235,y);
    yaw=mix(.85*(listen-.52),clamp(look-.70,-1.14,1.14),curious*.81)+.053*sin(t*3.);
    tilt=-.065+.052*cos(t*1.45)+.13*startle;
    p.z+=.005*breathe*smoothstep(-.36,.04,y);
  #elif KIND == 1
    pivot=vec3(.291,.14,-.175);
    flex=smoothstep(.05,.232,y);
    yaw=mix(-.34+.55*listen,clamp(look-.65,-.54,.56),curious*.83);
    tilt=-.057+.059*sin(t*1.25)+.088*startle;
    float tail=(1.-smoothstep(-.29,-.095,p.x))*(1.-smoothstep(-.28,-.18,y));
    p.z+=tail*(.055*sin(t*1.13)+.03*sin(t*2.2));
    p.x+=.006*breathe*smoothstep(-.38,.046,y);
  #elif KIND == 2
    pivot=vec3(0.,.027,.228);
    flex=smoothstep(-.036,.163,y)*smoothstep(-.045,.134,p.z+.23*y);
    yaw=mix(.48*(listen-.65),clamp(look,-.63,.63),curious*.78);
    tilt=.043*sin(t*1.77)+.028*breathe+.139*startle;
    float ear=smoothstep(.21,.33,y);
    float twitch=pow(max(0.,cos(1.58*t+sign(p.x)*1.41)),14.);
    p.z-=ear*(twitch*.094+startle*.05);
    p.y+=.0065*sin(t*5.6)*smoothstep(-.29,-.016,y);
  #else
    pivot=vec3(0.,.088,-.207);
    flex=smoothstep(-.037,.16,y)*(1.-smoothstep(-.07,.01,p.z));
    float bite=pow(.5+.5*sin(t*1.57),2.);
    yaw=.24*(listen-.5)-.37*curious;
    tilt=.065+.105*bite*(1.+.35*sin(t*24.))-.084*startle;
    float tail=smoothstep(.03,.23,p.z)*smoothstep(-.33,.13,y);
    p.x+=tail*(.114*sin(t*1.75)+.043*sin(t*4.13));
    p.y+=.012*breathe*smoothstep(-.16,.2,y);
  #endif
  mat2 horizontal=spin(-flex*yaw),vertical=spin(-flex*tilt);
  p-=pivot;
  p.yz=vertical*p.yz;n.yz=vertical*n.yz;tangent.yz=vertical*tangent.yz;
  p.xz=horizontal*p.xz;n.xz=horizontal*n.xz;tangent.xz=horizontal*tangent.xz;
  p+=pivot;
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*n);
  vT=vec4(normalize(mat3(modelMatrix)*tangent),fiber.w);
  vUv=uv;
  nearFeet=smoothstep(-.475,-.228,y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const pixel=air+/* glsl */`
varying vec3 vP,vN;
varying vec4 vT;
varying vec2 vUv;
varying float nearFeet;
uniform sampler2D tFur,tFibre;
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 N=normalize(vN),view=normalize(cameraPosition-vP);
  vec3 base=texture2D(tFur,vUv).rgb;
  vec3 ridge=texture2D(tFibre,vUv).xyz*2.-1.;
  vec3 T=normalize(vT.xyz-N*dot(N,vT.xyz));
  vec3 n=normalize(N+mat3(T,cross(N,T)*vT.w,N)*vec3(ridge.xy*.78,0.));
  float sun=moonlight(vP+n*.13);
  float rim=pow(1.-clamp(dot(N,view),0.,1.),3.);
  float diffuse=max(0.,dot(n,uMoon));
  float fill=max(0.,dot(n,normalize(vec3(-.53,.48,.62))));
  vec3 c=base*(vec3(.079,.145,.242)*(.85+.37*n.y)+vec3(.091,.102,.14)
    +silver*(.34+.66*sun)*(.086+diffuse*.96)+vec3(.51,.309,.128)*fill);
  float frost=pow(max(dot(n,normalize(view+uMoon)),0.),31.);
  c+=vec3(.24,.49,.71)*(frost*.30+rim*(.21+.79*diffuse))*(.4+.6*sun);
  c+=base*gold*(resin(vP)+.95*pulse(vP));
  #if KIND == 0
    float iris=smoothstep(.23,.48,base.r-base.b)*smoothstep(.053,.16,base.g);
    c+=gold*iris*.39;
  #endif
  c*=.53+.47*nearFeet;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

export async function loadWildlife(){
  const loader=new TextureLoader();
  return Promise.all(animals.map(async name=>{
    const [geometry,colour,fibre]=await Promise.all([mesh(name),loader.loadAsync(file(name+'.webp')),
      loader.loadAsync(file(name+'-n.webp'))]);
    colour.colorSpace=SRGBColorSpace;
    for(const t of [colour,fibre]){
      t.flipY=false;t.anisotropy=4;
    }
    return {name,geometry,colour,fibre};
  }));
}
export function wildlife(scene:Scene,uniforms:Uniforms,models:Awaited<ReturnType<typeof loadWildlife>>){
  const textures:Texture[]=[];
  for(const [kind,{name,geometry,colour,fibre}] of models.entries()){
    const mat=new ShaderMaterial({vertexShader:vertex,fragmentShader:pixel,defines:{KIND:kind},
      uniforms:{...uniforms,tFur:{value:colour},tFibre:{value:fibre}}});
    textures.push(colour,fibre);
    for(const item of creatures){
      if(item.name!==name)continue;
      const m=new Mesh(geometry,mat);
      m.name='Winter coat · '+name;
      m.scale.setScalar(item.size);
      m.rotation.y=item.yaw;
      const anchor=new V(...feet[name]).multiplyScalar(item.size).applyQuaternion(m.quaternion);
      m.position.copy(item.p).sub(anchor);
      scene.add(m);
    }
  }
  return {count:creatures.length,dispose:()=>textures.forEach(t=>t.dispose())};
}

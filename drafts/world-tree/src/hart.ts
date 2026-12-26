// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Two quiet scale references. The crown follows the poll, the ears move independently,
// and only the ribcage expands on the breath so all four hooves stay in the snow.
import {BufferGeometry,Float32BufferAttribute,Points,Scene,ShaderMaterial} from 'three';
import {Batch,V,spline,surface,type Tint,type Uniforms} from './model';
import {air,fragment} from './light';
import {ground,mix,random} from './land';

const moving=air+/* glsl */`
attribute vec3 tint;
varying vec3 vP,vN,vTint;
varying vec2 vUv;
void main(){
  vec3 p=position;
  float t=uTime+modelMatrix[3].z;
  float breath=.5+.5*sin(t*2.36);
  p.z*=1.+.024*breath*smoothstep(.7,1.2,p.y)*(1.-smoothstep(.4,.8,abs(p.x)));
  float listen=.054*sin(t*.63)+.28*pow(.5+.5*sin(.45*t),5.);
  float turn=listen*smoothstep(1.35,1.82,p.y);
  float nod=(.053*cos(t*.92)+.013*breath)*smoothstep(1.61,1.99,p.y);
  float flick=tint.z*pow(max(0.,sin(2.64*t+sign(p.z))),11.);
  p.x+=flick*max(p.y-1.93,0.)*.42;
  vec3 q=p-vec3(.8,1.73,0.);
  q.xy=mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*q.xy;
  q.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q.xz;
  p=vec3(.8,1.73,0.)+q;
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*normal);vTint=tint;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
const fur=fragment+/* glsl */`
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 n=normalize(vN), v=normalize(cameraPosition-vP);
  float grain=windNoise(vec2(vP.x*108.+vP.z*110.,vP.y*47.));
  float soft=pow(1.-abs(dot(n,v)),2.);
  float sun=max(dot(n,normalize(vec3(-.3,.8,.45))),0.);
  vec3 pelt=mix(vec3(.124,.083,.052),vec3(.79,.75,.65),vTint.x)*(.76+grain*.41);
  vec3 c=pelt*(vec3(.064,.117,.19)+silver*sun*.32+.22*gold*max(n.y,0.));
  c+=vec3(.22,.39,.48)*soft*.33;
  if(vTint.y>.4)c=gold*(.32+sun*.5+.48*soft+.31*grain)+ice*.075;
  if(vTint.x<0.)c=vec3(.004,.006,.009)+silver*pow(sun,37.)*.37;
  c+=gold*pulse(vP)*.17;
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

function stag(snow:boolean) {
  const b=new Batch(),rng=random(434);
  const coat:Tint=[snow?.83:.062,0,0], white:Tint=[.96,0,0], dark:Tint=[-1,0,0],
    inner:Tint=[snow?.59:.04,0,1], bone:Tint=[.65,1,0];
  const form=(centre:V,x:number,y:number,z:number,tint:Tint=coat)=>b.ellipsoid(centre,new V(x,y,z),tint,16,12);
  const limb=(path:V[],r:number[],tint:Tint=coat)=>{
    b.tube(spline(path,4*(path.length-1)),u=>{
      const k=u*(path.length-1),i=Math.min(path.length-2,Math.floor(k));
      return mix(r[i],r[i+1],k-i);
    },tint,10);
  };
  // Ribcage, flank, shoulders, brisket and rump.
  form(new V(.04,1.14,0),.81,.344,.275);
  form(new V(-.51,1.16,0),.385,.333,.282);
  form(new V(.55,1.17,0),.346,.408,.261);
  limb([new V(.47,1.22,0),new V(.66,1.37,0),new V(.808,1.59,0),new V(.91,1.83,0)],
    [.315,.281,.215,.142]);
  limb([new V(.735,1.32,.001),new V(.906,1.51,0),new V(.98,1.73,.0)],[.169,.135,.085],white);
  for(let i=0;i<65;i++) {
    const t=rng(), y=1.37+t*.33, z=rng(-.15,.15);
    const p=new V(.90+.17*t-z*z*2,y,z);
    b.branch([p,p.clone().add(new V(-.02,-rng(.055,.184),.012))],.016,.001,i%4===0?white:coat,4);
  }
  limb([new V(-.76,1.27,0),new V(-.91,1.196,0),new V(-.94,1.03,0)],[.061,.083,.016],white);
  // The bridge is higher than the muzzle. Eye and nose highlights are actual small volumes.
  form(new V(.991,1.854,0),.202,.179,.152);
  limb([new V(1.04,1.883,0),new V(1.185,1.805,0),new V(1.349,1.729,0)],[.157,.115,.079]);
  form(new V(1.36,1.757,0),.072,.053,.077,dark);
  limb([new V(1.043,1.764,0),new V(1.223,1.685,0),new V(1.341,1.69,0)],[.104,.059,.037],white);
  for(const s of [-1,1]) {
    form(new V(1.11,1.886,.119*s),.051,.041,.027,white);
    form(new V(1.116,1.892,.135*s),.029,.024,.016,dark);
    form(new V(1.123,1.899,.15*s),.006,.006,.004,white);
    limb([new V(.915,1.935,.104*s),new V(.841,2.02,.224*s),new V(.699,2.156,.35*s)],[.041,.077,.002],inner);
    const dx=s*.074;
    for(const rear of [false,true]){
      const sign=rear?-1:1, x=sign*.544+dx;
      const z=.175*s;
      form(new V(x,1.097,z),rear?.257:.192,.321,.125);
      const hock=rear?-.72+dx:.56+dx;
      const toe=x+(rear?-.069:.032);
      limb([new V(x,1.15,z),new V(x+(rear?.128:-.037),.83,z),new V(hock,.54,z),
        new V(toe-.04,.153,z),new V(toe,.062,z)],rear?[.142,.121,.065,.038,.048]:[.127,.087,.049,.032,.041]);
      form(new V(toe+.031,.027,z),.076,.048,.05,dark);
    }
    // Beam and individually placed tines, tapered right out to the tips.
    const point=(x:number,y:number,z:number)=>new V(x,y,z*s);
    const beam=[point(.934,1.98,.091),point(.875,2.126,.202),point(.684,2.27,.359),
      point(.363,2.42,.512),point(.249,2.64,.488),point(.312,2.84,.422)];
    limb(beam,[.044,.04,.037,.030,.017,.002],bone);
    for(const [k,end] of [[1,point(1.1,2.39,.238)],[2,point(.778,2.64,.415)],[3,point(.502,2.79,.57)],
      [4,point(.082,2.816,.534)],[3,point(.21,2.52,.691)]] as const){
      const mid=beam[k].clone().lerp(end,.5).add(new V(-.031,-.041,.038*s));
      limb([beam[k],mid,end],[.031,.019,.001],bone);
    }
  }
  return b.geometry();
}

// Short puffs on the outward breath. At emission time we evaluate the same head turn
// as the stag, then let each small parcel rise and travel independently with the breeze.
function breath(uniforms:Uniforms) {
  const rng=random(173),p=[];
  for(let j=0;j<29;j++)p.push(j/29,rng(-1,1),rng(-1,1));
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(p,3));
  const shader=new ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:air+/* glsl */`
      varying float opacity;
      void main(){
        float clock=uTime+modelMatrix[3].z;
        float age=mod(clock-.65-.63*position.x,6.2831853/2.36);
        float t=clock-age;
        float turn=(.054*sin(t*.63)+.28*pow(.5+.5*sin(.45*t),5.))*.94;
        float nod=(.053*cos(t*.92)+.0065*(1.+sin(t*2.36)))*.33;
        float speed=.16+.84*age;
        vec3 p=vec3(.8+.607*cos(turn),1.744+.607*sin(nod),.607*sin(turn));
        p+=vec3(.65*(1.-exp(-2.*age)),-.13*age+.32*age*age,.02*position.z);
        p+=vec3(0.,position.y,position.z)*speed*.113;
        vec3 world=(modelMatrix*vec4(p,1.)).xyz;
        world.xz+=uWind.xy*age*age*uWind.z*.061;
        vec4 eye=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((.082+.47*age)*uPixels.y*projectionMatrix[1][1]/max(1.,-eye.z),1.,99.);
        opacity=.092*smoothstep(.0,.19,age)*(1.-smoothstep(.23,1.21,age))*(1.-smoothstep(31.,74.,-eye.z));
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(.49,.62,.72,opacity*exp(-dot(q,q)*5.));
      }`});
  const mist=new Points(geometry,shader);
  mist.name='Midwinter breath';mist.renderOrder=83;mist.layers.set(1);
  mist.frustumCulled=false;
  return mist;
}

export function guardians(scene:Scene,uniforms:Uniforms) {
  for(const [x,z,turn,size,white] of [[8.17,165.85,2.58,.92,0],[-1.3,33,.66,1.22,1]]){
    const mesh=surface(scene,'Winter hart',stag(!!white),uniforms,moving,fur);
    mesh.position.set(x,ground(x,z)-.136,z);
    mesh.rotation.y=turn;
    mesh.scale.setScalar(size);
    mesh.add(breath(uniforms));
  }
}

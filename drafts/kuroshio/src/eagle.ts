// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { tau } from './dimensions.ts';
import { surface, type Lamps } from './light.ts';

// Aetobatus. A projecting bill, a diamond-shaped disc and slender tail distinguish
// these smaller rays from the horned mantas. Forward is +Z, span is along X.
export function spottedRay() {
  const positions:number[]=[],indices:number[]=[],parts:number[]=[];
  type XYZ=[number,number,number];
  function regular(steps:number,rings:number,part:number,section:(u:number,t:number)=>XYZ){
    const offset=positions.length/3;
    for(let i=0;i<=steps;i++)for(let j=0;j<rings;j++){
      positions.push(...section(i/steps,j*tau/rings));
      parts.push(part);
      if(!i)continue;
      const a=offset+(i-1)*rings+j, b=offset+(i-1)*rings+(j+1)%rings;
      indices.push(a,a+rings,b,b,a+rings,b+rings);
    }
  }
  // Cross section ordinates from the bill to the two end points of the disc.
  const ribs=[
    [0,.519,-.392,.114],[.045,.506,-.359,.111],[.074,.471,-.323,.098],
    [.099,.416,-.297,.087],[.115,.335,-.289,.081],[.163,.262,-.264,.062],
    [.288,.179,-.225,.049],[.431,.101,-.191,.032],[.595,.011,-.159,.019],
    [.710,-.046,-.137,.010],[.79,-.121,-.125,.001]
  ];
  regular(76,28,0,(u,t)=>{
    const x=(u-.5)*1.58, a=Math.abs(x);
    let k=0;
    while(k<ribs.length-2&&a>ribs[k+1][0])k++;
    const m=ribs[k],n=ribs[k+1];
    const at=(i:number)=>T.MathUtils.lerp(m[i],n[i],(a-m[0])/(n[0]-m[0]));
    const v=Math.cos(t)*.5+.5;
    const z=T.MathUtils.lerp(at(2),at(1),v);
    const beak=T.MathUtils.smoothstep(z,.29,.514);
    const y=at(3)*Math.sin(t)*(.53+.86*v)*(1-.69*beak)+.016*v-.053*beak;
    return [x,y,z];
  });
  regular(38,8,1,(u,t)=>{
    const r=.004+.014*(1-u)**6;
    return [r*Math.cos(t),r*Math.sin(t)-.024*u,-.293-1.57*u];
  });
  regular(8,10,1,(u,t)=>[.019*(1-u)*Math.cos(t),.018+.104*u,
    -.305-.081*u+.094*(1-u)*Math.sin(t)]);
  for(const side of [-1,1]){
    regular(10,10,2,(u,t)=>[side*.095+.016*Math.sin(Math.PI*(u-.5)),
      .027+.012*Math.sin(t)*Math.sin(Math.PI*u),.354+.018*Math.cos(t)*Math.sin(Math.PI*u)]);
    regular(10,8,0,(u,t)=>[side*.085+.061*Math.sin(Math.PI*(u-.5)),
      -.023+.015*Math.sin(t)*Math.sin(Math.PI*u),-.285+.091*Math.cos(t)*Math.sin(Math.PI*u)]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('part',new T.Float32BufferAttribute(parts,1));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

const flap=/* glsl */`
uniform float uTime;
uniform float uPhase;
attribute float part;
varying vec3 vRest;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vPart;
void main(){
  vec3 p=position;
  float time=uPhase+uTime*(2.09+.078*uPhase)+.14*sin(uTime*1.03+uPhase);
  float span=max(0.,abs(p.x)-.105);
  float u=span/.685;
  float phase=time-u*1.35+1.63*p.z;
  float angle=-.023+(.39+.47*u)*sin(phase);
  float slope=angle+u*(.47*sin(phase)-1.35*(.39+.47*u)*cos(phase));
  p.x=sign(p.x)*(min(.105,abs(p.x))+span*cos(angle));
  p.y+=span*sin(angle)-.039*sin(time);
  float aft=clamp((-p.z-.32)/1.55,0.,1.);
  p.x+=aft*aft*.19*sin(.626*time+3.3*position.z);
  p.y+=aft*.146*sin(position.z*2.47+time-.3);
  vec3 n=normal;
  vec2 axis=vec2(cos(slope),sign(p.x)*sin(slope));
  n.xy=mat2(axis.x,axis.y,-axis.y,axis.x)*n.xy;
  vRest=position; vPart=part;
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=normalize(mat3(modelMatrix)*n);
  gl_Position=throughPane(vWorld);
}`;

const pattern=/* glsl */`
varying vec3 vRest;
varying float vPart;
uniform float uPhase;
void main(){
  vec3 n=normalize(vNormal);
  vec2 uv=vRest.xz*vec2(17.6,19.3)+uPhase;
  vec2 cell=floor(uv);
  vec2 off=.49*(vec2(grain(cell),grain(cell.yx*1.82))-.5);
  float edge=clamp(length(fwidth(uv))*.26,.021,.27);
  float radius=.16+.048*grain(cell*.1147);
  float spots=1.-smoothstep(radius-edge,radius+edge,length(fract(uv)-.5-off));
  float mask=1.-smoothstep(.18,.39,vRest.z);
  vec3 brown=vec3(.215,.188,.136)+vec3(.775,.735,.67)*spots*mask;
  vec3 c=mix(vec3(.854,.875,.861),brown,smoothstep(-.32,.13,vRest.y*9.));
  if(vPart>.5)c=vec3(.098,.10,.13);
  if(vPart>1.5){
    float rim=smoothstep(.008,.016,length((vRest.zy-vec2(.354,.027))*vec2(.8,1.)));
    c=mix(vec3(.037,.036,.038),brown*.72,rim);
  }
  gl_FragColor=vec4(lightAnimal(c,vWorld,n,.098),1.);
}`;

export function eagle(geo:T.BufferGeometry,lamps:Lamps,phase:number) {
  const mesh=new T.Mesh(geo,surface(lamps,pattern,{side:T.DoubleSide, vertexShader:flap,uniforms:{uPhase:{value:phase}}}));
  mesh.frustumCulled=false;
  return mesh;
}

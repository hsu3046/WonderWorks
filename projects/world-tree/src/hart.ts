// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Red deer from Tripo Studio. The red and white harts at the roots
// share one mesh. The golden tines and the two winter coats are lit in scene.
import {BufferGeometry,Float32BufferAttribute,Mesh,Scene,ShaderMaterial,Vector4,Vector3 as V} from 'three';
import {surface,type Uniforms} from './model';
import {air} from './light';
import {deerSites,ground} from './land';
import {footwork} from './stride';
import type {loadWildlife} from './wildlife';

const neck=air+/* glsl */`
uniform float uWhite,uWeight;
uniform vec4 uLeg[4];
mat2 twist(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float visit(float t,float a,float b,float ease){
  return smoothstep(a,a+ease,t)-smoothstep(b,b+ease,t);
}
float lungs(float t){return (t+.84*uWhite)*2.36;}
float clockAt(float time){return mod(time*mix(1.,.89,uWhite)+mix(1.1,2.34,uWhite),17.6);}
void nod(inout vec3 p,inout vec3 n,inout vec3 axis,float t){
  float u=clockAt(t);
  float lower=visit(u,3.13,5.88,1.14)*(.92+.07*sin(7.*t));
  float still=visit(u,8.21,10.02,.52)+visit(u,13.4,15.1,.73);
  float attentive=exp(-.048*sq(length(modelMatrix[3].xyz-uEcho.xyz)))*exp(-1.9*max(0.,t-uEcho.w));
  float sniff=.048*sin(3.1*t)+.025*sin(5.3*t);
  float lift=sniff+.086*still-(.73*lower)*(1.-attentive)+.187*attentive;
  float turn=mix(-.49,.13,uWhite)+mix(-.62,.68,uWhite)*still+.171*sin(t*.86+uWhite*3.);
  // The neck bends first. The skull, antlers, eyes, muzzle and ears then
  // rotate as a rigid unit about the poll, keeping the two beams aligned.
  float head=smoothstep(.535,.631,p.y+.47*(p.x-.27));
  head=max(head,smoothstep(.649,.704,p.y));
  float throat=max(head,smoothstep(.146,.349,p.x+.36*(p.y-.478))*smoothstep(.402,.584,p.y));
  vec3 pivot=vec3(.315,.576,.009);
  mat2 browse=twist(head*(-.21*lower+.039*sin(t*2.02)));
  mat2 look=twist(head*turn);
  p-=pivot;
  p.xy=browse*p.xy;n.xy=browse*n.xy;axis.xy=browse*axis.xy;
  p.xz=look*p.xz;n.xz=look*n.xz;axis.xz=look*axis.xz;
  p+=pivot;
  mat2 bend=twist(throat*lift);
  vec2 shoulder=vec2(.145,.477);
  p.xy=bend*(p.xy-shoulder)+shoulder;
  n.xy=bend*n.xy;axis.xy=bend*axis.xy;
}
`;
const moving=neck+/* glsl */`
attribute vec4 fiber;
varying vec3 vP,vN,vRest;
varying vec4 vT;
varying vec2 st;
void main(){
  vec3 p=position*.5+vec3(0.,.5,0.),n=normal,a=fiber.xyz;
  vRest=p;st=uv;
  float t=uTime;
  float back=1.-smoothstep(-.225,-.084,p.x);
  float far=1.-smoothstep(-.04,-.015,p.z);
  vec4 foot=mix(mix(uLeg[0],uLeg[1],far),mix(uLeg[2],uLeg[3],far),back);
  float joint=1.-smoothstep(.212,.4,p.y);
  joint*=max(back,smoothstep(-.04,.067,p.x));
  float flex=exp(-sq((p.y-.193)*12.4));
  float tail=(1.-smoothstep(-.496,-.424,p.x))*smoothstep(.422,.536,p.y);
  float flag=pow(max(0.,sin(2.97*t)),6.);
  p.y+=tail*(.041*flag+.01*sin(t*3.1));
  p.z+=tail*.037*sin(6.*t);
  float ear=step(.29,p.x)*(1.-smoothstep(.346,.367,p.x))*smoothstep(.647,.673,p.y)*(1.-smoothstep(.699,.72,p.y));
  p.x+=ear*(.018+.022*sign(p.z))*pow(max(0.,cos(t*3.72+sign(p.z)*2.)),9.);
  float rib=smoothstep(.29,.38,p.y)*(1.-smoothstep(.08,.34,abs(p.x)));
  p.z+=rib*p.z*(.026*sin(lungs(t))+.011*sin(1.54*t));
  nod(p,n,a,t);
  p.x+=.103+mix(uWeight,foot.x,joint)+flex*foot.y*mix(.51,-.66,back);
  p.y+=foot.y*(1.-smoothstep(.092,.313,p.y))+foot.z*(1.-smoothstep(.047,.239,p.y));
  p.y+=.004*sin(lungs(t))*rib;
  vP=(modelMatrix*vec4(p,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*n);
  vT=vec4(normalize(mat3(modelMatrix)*a),fiber.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const fur=air+/* glsl */`
uniform float uWhite;
uniform sampler2D tFur,tFibre;
varying vec3 vP,vN,vRest;
varying vec4 vT;
varying vec2 st;
void main(){
  if(uCasting){gl_FragColor=vec4(0.);return;}
  vec3 p=vRest;
  vec3 v=normalize(cameraPosition-vP);
  vec3 N=normalize(vN);
  vec3 T=normalize(vT.xyz-dot(N,vT.xyz)*N);
  vec3 detail=texture2D(tFibre,st).rgb*2.-1.;
  float fleece=smoothstep(.241,.35,p.y)*(1.-smoothstep(.522,.64,p.y));
  vec3 n=normalize(N+mix(.68,.41,fleece)*(T*detail.x+cross(N,T)*detail.y*vT.w));
  vec3 base=texture2D(tFur,st).rgb;
  float level=dot(base,vec3(.32,.56,.12));
  float hoof=smoothstep(.014,.058,p.y);
  float nose=smoothstep(.461,.486,p.x)*(1.-smoothstep(.57,.598,p.y));
  float eye=min(length(p-vec3(.388,.623,.088)),length(p-vec3(.436,.628,.011)));
  float eyelid=(1.-smoothstep(.005,.013,eye))*(1.-smoothstep(.036,.139,level));
  float blink=pow(max(0.,cos(1.38*uTime+uWhite*2.3)),214.);
  base=mix(base,vec3(.119,.068,.044),eyelid*blink);
  vec3 white=vec3(.86,.904,.95)*(.29+1.08*sqrt(level)+.064*detail.y);
  float mask=hoof*(1.-nose)*(1.-eyelid*(1.-blink));
  base=mix(mix(base,vec3(level),.087)*vec3(1.03,1.,.96),white,uWhite*mask);
  float lit=moonlight(vP+.092*n),diffuse=clamp(dot(uMoon,n),0.,1.);
  // Rest-space grain stays on the skin. Short strands are lit by their
  // surrounding coat, even when the back of a narrow tuft faces the eye.
  float edge=pow(1.-clamp(abs(dot(v,N)),0.,1.),3.);
  vec2 comb=vec2((p.x-.25*p.y)+p.z*.63,p.y+p.x*.37);
  float grain=.894+.194*windNoise(comb*vec2(309.,104.));
  vec3 c=base*(vec3(.153,.246,.404)+silver*lit*(.14+1.26*diffuse)+vec3(.64,.38,.16)*max(0.,dot(n,vec3(-.47,.4,.78))));
  c+=base*gold*(resin(vP)*.96+.73*pulse(vP));
  c*=grain;
  float sheen=edge*lit*smoothstep(.01,.71,dot(N,uMoon)+.26)*(.83-.56*fleece);
  c+=sqrt(max(base,vec3(.0)))*vec3(.52,.67,.74)*(.345*sheen);
  c+=silver*pow(max(0.,dot(n,normalize(v+uMoon))),19.)*.017*lit;
  vec3 iris=p.z>.045?vec3(.389,.624,.087):vec3(.436,.629,.011);
  c+=vec3(.32,.41,.5)*(1.-blink)*eyelid*exp(-sq(distance(p,iris)*588.));
  float tines=max(smoothstep(.697,.724,p.y),smoothstep(.666,.705,p.y)*smoothstep(.33,.37,p.x));
  float heat=.4+1.15*smoothstep(.68,.971,p.y)+.37*sq(sin(8.*p.y-uTime*.76));
  c=mix(c,c*.67+gold*heat*(.32+level*1.28+edge*.42),tines);
  c*=.43+.57*smoothstep(.0,.18,p.y);
  gl_FragColor=vec4(fog(c,vP),1.);
}`;

// The two nostrils exhale as the ribs fall. A slice keeps its original
// muzzle pose, loses forward speed and rolls up into the same wind as the snow.
function breath(uniforms:Uniforms) {
  const corners=[],indices=[];
  for(const side of [-1,1])for(let i=0;i<12;i++){
    const id=corners.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])corners.push(u,v,side*(i+.5)/12);
    indices.push(id,id+1,id+2,id,id+2,id+3);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(corners,3));
  geometry.setIndex(indices);
  const shader=new ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:neck+/* glsl */`
      varying vec2 coord;
      varying vec3 eddy;
      varying float density;
      void main(){
        float side=sign(position.z),pulse=abs(position.z);
        float age=mod(lungs(uTime)/2.36-.638-.78*pulse-.013*side,6.2831853/2.36);
        if(age>1.32){gl_Position=vec4(2.,2.,2.,1.);return;}
        float time=uTime-age;
        vec3 p=side>0.?vec3(.4835,.5646,.1002):vec3(.4992,.5652,.0703);
        vec3 n=normalize(vec3(.897-.082*side,-.33,.39+.214*side)),a=vec3(0.);
        nod(p,n,a,time);
        p.x+=.103+.118*(visit(clockAt(time),.3,10.64,1.86)-.5);
        vec3 world=(modelMatrix*vec4(p,1.)).xyz;
        vec3 forward=normalize(mat3(modelMatrix)*n);
        float force=sin(pulse*3.14159265);
        float curl=sin(time*8.7+age*4.8+side*1.56);
        float reach=.414+.147*force+.052*sin(time*4.);
        float fast=exp(-2.74*age);
        world+=forward*(reach*(1.-fast));
        vec2 wind=uWind.xy*uWind.z*(.055+.085*gustAt(world.xz));
        world.xz+=wind*age*age+vec2(-forward.z,forward.x)*(.066*age*curl);
        world.y+=age*(age*.205+.042*sin(time*9.7+age*5.1));
        vec4 eye=viewMatrix*vec4(world,1.);
        // Actual metre-scale extent, stretched along the outflow. Reduce
        // density head-on, when a line of sight crosses more slices.
        vec3 flow=forward*reach*2.74*fast+age*vec3(2.*wind.x,.41,2.*wind.y);
        vec2 direction=(mat3(viewMatrix)*normalize(flow)).xy;
        float spread=length(direction);
        vec2 along=spread>.001?direction/spread:vec2(1.,0.);
        float radius=.039+age*(.174+.041*curl);
        vec2 size=vec2(radius+(.066+.084*age)*spread,radius);
        eye.xy+=mat2(along,vec2(-along.y,along.x))*(position.xy*size);
        gl_Position=projectionMatrix*eye;
        coord=position.xy;
        eddy=world*9.+vec3(0.,-.73*uTime,0.);
        density=(.037+.021*spread)*force*smoothstep(0.,.109,age)*
          (1.-smoothstep(.19,1.27,age))*(1.-smoothstep(12.,29.,-eye.z));
      }`,
    fragmentShader:air+/* glsl */`
      varying vec2 coord;
      varying vec3 eddy;
      varying float density;
      void main(){
        vec2 q=coord*1.62+eddy.xy+eddy.z*.38;
        float wide=windNoise(q);
        float curl=windNoise(2.42*q+wide*1.62);
        float filament=windNoise(4.93*q+curl*1.83);
        vec2 v=coord+vec2(curl-.5,wide-.5)*.34;
        float edge=1.-smoothstep(.06,.88,dot(v,v));
        float vapor=smoothstep(.21,.83,.44*wide+.39*curl+.17*filament);
        gl_FragColor=vec4(.351,.447,.525,density*edge*(.119+1.16*vapor));
      }`});
  const mist=new Mesh(geometry,shader);
  mist.name='Midwinter breath';mist.renderOrder=83;mist.layers.set(1);
  mist.frustumCulled=false;
  return mist;
}

export function guardians(scene:Scene,uniforms:Uniforms,model:Awaited<ReturnType<typeof loadWildlife>>[number],shade:Vector4[]) {
  const {geometry,colour,fibre}=model;
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.center.set(.095,.48,0);
  geometry.boundingSphere!.radius=.864;
  const pair=deerSites.map(([x,z,turn,size,white])=>{
    const scale=2.38*size;
    const root=ground(x,z);
    const legs=Array.from({length:4},()=>new Vector4());
    const weight={value:0};
    const local={...uniforms,uWhite:{value:white},uWeight:weight,uLeg:{value:legs},
      tFur:{value:colour},tFibre:{value:fibre}};
    const mesh=surface(scene,'Winter hart',geometry,local,moving,fur);
    mesh.position.set(x,root-.01,z);
    mesh.rotation.y=turn;
    mesh.scale.setScalar(scale);
    mesh.layers.set(1);
    mesh.add(breath(local));
    const world=new V();
    return (time:number)=>{
      const pose=footwork(time,!!white);
      weight.value=pose.body;
      for(const [i,foot] of pose.feet.entries()){
        world.set(foot.x,0,foot.z).multiplyScalar(scale).applyQuaternion(mesh.quaternion).add(mesh.position);
        const offset=ground(world.x,world.z)-root;
        legs[i].set(foot.dx,foot.lift,offset/scale,0);
        shade[white*4+i].set(world.x,world.z,.115*size+foot.lift,.71-foot.lift*6.4);
      }
    };
  });
  return (t:number)=>{for(const step of pair)step(t)};
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {smooth} from './landscape.ts';
import {EYE_BIND} from './squirrel-rig.ts';

const IRIS=.69,PUPIL=.43,GAZE=.43;

function eyeMaterial():T.MeshPhysicalMaterial {
  const material=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.20,clearcoat:1,clearcoatRoughness:.06,ior:1.38,envMapIntensity:.8});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vEye,vGaze;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEye=position;vGaze=normalMatrix*vec3(0.0,0.0,-1.0);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEye,vGaze;').replace('#include <color_fragment>',`#include <color_fragment>
vec3 eyeDir=normalize(vEye);
float eyeAngle=acos(clamp(-eyeDir.z,-1.0,1.0)),eyeEdge=max(fwidth(eyeAngle),.004),eyeTurn=atan(eyeDir.y,eyeDir.x);
float fibre=.5+.5*sin(eyeTurn*37.0+sin(eyeTurn*11.0)*2.0);
float irisRadius=eyeAngle/${IRIS.toFixed(3)};
vec3 irisColor=mix(vec3(.105,.030,.008),vec3(.50,.205,.045),smoothstep(.35,-.75,eyeDir.y/${Math.sin(IRIS).toFixed(3)}));
irisColor*=.80+.32*fibre*smoothstep(.55,.85,irisRadius);
irisColor*=1.0-.86*smoothstep(.84,1.0,irisRadius);
vec3 scleraColor=mix(vec3(.93,.905,.87),vec3(.60,.46,.40),smoothstep(1.05,1.75,eyeAngle));
diffuseColor.rgb=mix(irisColor,scleraColor,smoothstep(${IRIS.toFixed(3)}-eyeEdge,${IRIS.toFixed(3)}+eyeEdge,eyeAngle));
diffuseColor.rgb*=mix(.52,1.0,smoothstep(.86,.42,eyeDir.y)); // the brow shades the top of the ball
diffuseColor.rgb=mix(vec3(.010,.007,.006),diffuseColor.rgb,smoothstep(${PUPIL.toFixed(3)}-eyeEdge,${PUPIL.toFixed(3)}+eyeEdge,eyeAngle));
`).replace('#include <opaque_fragment>',`
// Two painted catch-lights keep the gaze alive; they dim with whatever light reaches the eye.
vec3 eyeNormal=normalize(vNormal);
float eyeLight=clamp(dot(totalDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),.006)*1.5,0.0,1.6);
vec3 gazeView=normalize(vGaze);
float sparkle=smoothstep(.976,.984,dot(eyeNormal,normalize(gazeView+vec3(-.27,.34,.12))))+.34*smoothstep(.991,.995,dot(eyeNormal,normalize(gazeView+vec3(.24,-.26,.10))));
outgoingLight=mix(outgoingLight,vec3(1.0,.975,.93)*eyeLight,min(1.0,sparkle)*step(eyeAngle,1.2));
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'squirrel-eye-v4';return material;
}

/** A visor turning about the corners of the eye: `edge` is the free margin in the bind pose. */
function lidGeometry(radius:number,upper:boolean):T.BufferGeometry {
  const rows=14,cols=28,span=1.95,positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[],color=new T.Color(),lash=new T.Color('#2b150c'),skin=new T.Color(upper?'#a4683c':'#c79a6c'),fold=new T.Color('#7b4423');
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const t=r/rows,angle=(upper?1:-1)*span*t*t,lateral=(c/cols-.5)*Math.PI*.985;
    // The margin has thickness: it curls back onto the cornea.
    const shell=radius*(r===0?.972:1+.012*Math.sin(Math.min(1,t*5)*Math.PI)),x=Math.sin(lateral),y=Math.cos(lateral)*Math.sin(angle),z=-Math.cos(lateral)*Math.cos(angle);
    positions.push(x*shell,y*shell,z*shell);normals.push(x,y,z);
    color.copy(lash).lerp(skin,smooth(upper?.10:.03,upper?.24:.13,t)).lerp(fold,upper?smooth(.45,.75,t):0);color.toArray(colors,colors.length);
    if(r<rows&&c<cols){const a=r*(cols+1)+c,b=a+cols+1;if(upper)indices.push(a,b,a+1,a+1,b,b+1);else indices.push(a,a+1,b,b,a+1,b+1);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);return geometry;
}

const hash=(n:number):number=>{const s=Math.sin(n*127.1+31.7)*43758.5453;return s-Math.floor(s);};
/** 0 open → 1 shut. Irregular, quick to close, slower to open, sometimes twice in a row. */
export function blinkAt(time:number):number {
  const period=3.7,cell=Math.floor(time/period),local=time-cell*period,start=.4+hash(cell)*2.4,single=(at:number)=>smooth(at,at+.07,local)*(1-smooth(at+.10,at+.25,local));
  return Math.max(single(start),hash(cell+.5)>.72?single(start+.34):0);
}

/** Real eyeballs seated in the sculpted sockets, with lids that blink and smile. */
export function createSquirrelEyes(parent:T.Group){
  const cornea=eyeMaterial(),skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),ball=new T.SphereGeometry(EYE_BIND.radius*1.010,56,40),upperShape=lidGeometry(EYE_BIND.radius*1.036,true),lowerShape=lidGeometry(EYE_BIND.radius*1.028,false);
  const eyes=[-1,1].map(sign=>{
    const [x,y,z]=EYE_BIND.centre,eye=new T.Mesh(ball,cornea);eye.name=sign<0?'Left eye':'Right eye';eye.position.set(sign*x,y,z);
    // The lids hinge about an axis turned with the socket, which faces outward more than the gaze does.
    const socket=new T.Group();socket.position.copy(eye.position);socket.rotation.y=-sign*.62;
    const upper=new T.Mesh(upperShape,skin),lower=new T.Mesh(lowerShape,skin);upper.name='Upper eyelid';lower.name='Lower eyelid';socket.add(upper,lower);parent.add(eye,socket);
    return {sign,eye,upper,lower};
  });
  return {update(time:number,happy:number,look:number){
    const blink=blinkAt(time),drift=Math.floor(time/1.9),ease=smooth(0,.09,time/1.9-drift),wander=(axis:number)=>T.MathUtils.lerp(hash(drift+axis)-.5,hash(drift+1+axis)-.5,ease);
    for(const {sign,eye,upper,lower} of eyes){
      eye.rotation.set(wander(.3)*.10,-sign*GAZE-look*.35+wander(.7)*.18,0,'YXZ');
      upper.rotation.x=T.MathUtils.lerp(.98-happy*.20,-.36,blink);
      lower.rotation.x=-T.MathUtils.lerp(.66-happy*.30,.40,blink);
    }
  }};
}

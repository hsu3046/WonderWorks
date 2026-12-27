// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { hinge,links,type Machine } from './machine.ts';
import { prizes,type Kind } from './prizes.ts';

// A panel (ear, paw, cheek, embroidery...) must fold to the same side of a
// thin blade, even when its outer vertices have crossed the blade centre.
// Bind each connected panel to the nearest stuffed part once per pattern.
export function bindPanels(geometry:T.BufferGeometry,kind:Kind){
  const pos=geometry.getAttribute('position'),indices=geometry.index!.array;
  const parent=Uint32Array.from({length:pos.count},(_,i)=>i);
  function root(i:number){
    while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i]);
    parent[root(indices[i+1])]=a;
    parent[root(indices[i+2])]=a;
  }
  const panels=new Map<number,T.Box3>(),p=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    const id=root(i);
    let box=panels.get(id);
    if(!box){box=new T.Box3();panels.set(id,box);}
    box.expandByPoint(p.fromBufferAttribute(pos,i));
  }
  const backing=new T.BufferAttribute(new Float32Array(3*pos.count),3);
  for(const [id,box] of panels){
    box.getCenter(p).multiplyScalar(1000);
    let best=Infinity;
    for(const [x,y,z,rx,ry,rz] of prizes[kind].parts){
      const distance=((p.x-x)/rx)**2+((p.y-y)/ry)**2+((p.z-z)/rz)**2;
      if(distance<best){best=distance;backing.setXYZ(id,x*.001,y*.001,z*.001);}
    }
  }
  for(let i=0;i<pos.count;i++)backing.copyAt(i,backing,root(i));
  geometry.setAttribute('backing',backing);
}

// Both fingers use one pattern, mirrored about their actual moving hinges.
// Share these two transforms across the pile, including the shadow pass.
export class FingerFrames {
  readonly inverse=[new T.Matrix4(),new T.Matrix4()];
  private origin=new T.Vector3();
  private pose=new T.Quaternion();
  private scale=new T.Vector3();

  update(machine:Machine){
    const s=machine.scale;
    machine.fingers.forEach(({body,side},i)=>{
      const m=this.inverse[i];
      m.compose(this.origin.copy(body.translation()),this.pose.copy(body.rotation()),
        this.scale.set(s*side,s,s)).invert();
      m.elements[12]+=hinge;
    });
  }
}

// Same centre lines as the carriage. Include tread, rolled nose and pivot caps.
// Bake the unchanging dimensions once, in metres in the right finger's frame.
const vec=(...v:number[])=>'vec'+v.length+'('+v.map(n=>n.toFixed(7)).join(',')+')';
const outline=links.map(([a,b,c,d,width,depth],i)=>{
  const length=Math.hypot(c-a,d-b), shoe=i===links.length-1;
  const x=(c-a)/length,y=(d-b)/length,rise=shoe ? .0005 : 0;
  const origin=vec((a+c)*.5+y*rise,(b+d)*.5-x*rise);
  const half=vec(length*.5+(shoe ? .0049 : .001),shoe ? .0045 : width*.5,depth*.5+(shoe ? .00045 : .001));
  const tip=vec(c,d,0);
  const cap=shoe?'':`p+=foldAround(p-${tip},centre-${tip},vec3(.0066,.0066,.013),.0014,true);`;
  return `
    bend(p,centre,${origin},${vec(x,y)},${half},${shoe?'.003':'.002'});
    ${cap}`;
}).join('');

// The lining faces the contact. First flatten against its tangent plane,
// then allow the cloth to wrap around the rolled edges of the shoe.
export const contact=/* glsl */`
  attribute vec3 backing;
  uniform mat4 uArms[2];
  uniform float uSpan;
  vec3 closest(vec3 p,vec3 core,bool pin){
    if(pin)return vec3(p.xy*min(1.,core.x/max(.00001,length(p.xy))),clamp(p.z,-core.z,core.z));
    return clamp(p,-core,core);
  }
  vec3 foldAround(vec3 p,vec3 centre,vec3 core,float bevel,bool pin){
    if(any(greaterThan(abs(p),core+bevel+.018)))return vec3(0.);
    vec3 foot=closest(centre,core,pin);
    vec3 inward=centre-foot;
    float gap=length(inward);
    if(gap<.00001)return vec3(0.);
    inward/=gap;
    // Faces spanning a curved rim need a small allowance. Keep the same
    // minimum bend radius in world metres when the mini tray shrinks the claw.
    float scale=min(1.,uSpan);
    float radius=bevel+.00059/scale;
    float press=radius-dot(p-foot,inward);
    if(press<=0.)return vec3(0.);
    // Keep the guide inside the panel. A fixed offset from each vertex
    // could cross a narrow ear and flip the contact to the opposite face.
    vec3 guide=mix(p+press*inward,centre,clamp(.014/(gap*scale),.30,.71));
    foot=closest(guide,core,pin);
    vec3 n=normalize(guide-foot);
    return n*max(0.,radius-dot(p-foot,n));
  }
  void bend(inout vec3 p,vec3 centre,vec2 origin,vec2 along,vec3 halfSize,float bevel){
    mat2 basis=mat2(along,along.y,-along.x);
    vec3 q=vec3((p.xy-origin)*basis,p.z);
    vec3 local=vec3((centre.xy-origin)*basis,centre.z);
    vec3 shift=foldAround(q,local,halfSize-bevel,bevel,false);
    p+=vec3(basis*shift.xy,shift.z);
  }
  vec3 pressClaw(vec3 world,vec3 anchor,mat4 arm){
    vec3 start=(arm*vec4(world,1.)).xyz;
    if(abs(start.z)>.043||start.x<-.006||start.x>.123||start.y>.025||start.y<-.202)return vec3(0.);
    vec3 p=start,centre=(arm*vec4(anchor,1.)).xyz;
    ${outline}
    // Invert the mirrored, uniformly scaled rotation for the correction only.
    return ((p-start)*mat3(arm))*(uSpan*uSpan);
  }
`;

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {noise,smooth} from './landscape.ts';
import {furGeometry} from './squirrel-coat.ts';
import {TAIL_BIND} from './squirrel-rig.ts';

const JOINTS=TAIL_BIND.joints,LENGTH=TAIL_BIND.length,SEGMENT=LENGTH/JOINTS;
/** Cumulative pitch of every joint (negative lifts the tail) in the poses that the motion blends between. */
const CURVES={
  rest:[-.70,-1.12,-1.42,-1.56,-1.46,-1.02,-.30,.50,1.05],
  run:[-.16,-.26,-.28,-.20,-.08,.04,.12,.16,.16],
  climb:[-.02,-.08,-.12,-.12,-.06,.02,.10,.16,.20],
  glide:[-.10,-.17,-.15,-.06,.04,.13,.19,.22,.22],
} as const;

const mahogany=new T.Color('#5a2c17'),chestnut=new T.Color('#86471f'),caramel=new T.Color('#bd7433'),pale=new T.Color('#c98a4c');
const radiusAt=(t:number):number=>(.118+.185*Math.pow(Math.sin(Math.min(1,t*1.02)*Math.PI*.78),1.3))*Math.sqrt(Math.max(0,1-smooth(.80,1,t)*.985));
/** Soft-edged caramel rings over a chestnut plume that is paler underneath. */
function plumeColor(t:number,under:number,out:T.Color):T.Color {
  const ring=Math.max(...[.30,.49,.68].map((centre,i)=>1-smooth(.030,.062-i*.003,Math.abs(t-centre))));
  out.copy(chestnut).lerp(mahogany,smooth(.10,.32,t)*.72);
  return out.lerp(pale,under*.42).lerp(caramel,ring*.86).lerp(mahogany,smooth(.84,.97,t)*.45);
}

/** `phase` counts bounds, or rounds of walking steps for `stroll`; `turn` is the yaw rate and `push` the fore-aft acceleration, which the plume answers late. */
export interface TailPose {rest:number;run:number;stroll:number;climb:number;spread:number;phase:number;bank:number;turn:number;push:number;}

/** A jointed plume on its own skeleton: S-shaped at rest, streaming with follow-through in motion. */
export function createTail(furMaterial:T.Material){
  const group=new T.Group();group.name='Tail articulation';group.position.set(...TAIL_BIND.root);
  const rings=44,segments=20,positions:number[]=[],joints:number[]=[],weights:number[]=[],coat:number[]=[],indices:number[]=[],color=new T.Color();
  for(let i=0;i<=rings;i++){
    const t=i/rings,radius=radiusAt(t)+.0015,along=Math.max(0,Math.min(JOINTS-1,t*JOINTS-.5)),first=Math.min(JOINTS-2,Math.floor(along)),blend=smooth(0,1,along-first);
    for(let j=0;j<=segments;j++){
      const angle=j/segments*Math.PI*2,y=Math.sin(angle);positions.push(Math.cos(angle)*radius,y*radius*.92,t*LENGTH);
      joints.push(first,first+1,0,0);weights.push(1-blend,blend,0,0);
      plumeColor(t,smooth(.1,.9,-y),color).convertLinearToSRGB();coat.push(color.r*255,color.g*255,color.b*255,128);
      if(i<rings&&j<segments){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,a+1,b,b,a+1,b+1);}
    }
  }
  const geometry=new T.BufferGeometry();geometry.name='tail';geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geometry.setAttribute('_coat',new T.BufferAttribute(new Uint8Array(coat),4,true));geometry.setIndex(indices);geometry.computeVertexNormals();
  const colors=new Float32Array(positions.length);for(let i=0;i<coat.length/4;i++)color.setRGB(coat[i*4]!/255,coat[i*4+1]!/255,coat[i*4+2]!/255).convertSRGBToLinear().multiplyScalar(.72).toArray(colors,i*3);
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const bones=Array.from({length:JOINTS},(_,i)=>{const bone=new T.Bone();bone.name=`tail_${i}`;bone.position.z=i?SEGMENT:0;return bone;});
  bones.forEach((bone,i)=>{if(i)bones[i-1]!.add(bone);});group.add(bones[0]!);group.updateMatrixWorld(true);
  const offset=group.matrixWorld.clone(),skeleton=new T.Skeleton(bones);
  const skin=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));skin.name='Tail skin';
  const groom=new T.SkinnedMesh(furGeometry(geometry,{count:27000,seed:7741,length:[.100,.215],width:[.0016,.0032],lift:.42,shape(hair,rng){
    const t=hair.point.z/LENGTH,under=smooth(.1,.9,-hair.normal.y);
    // Colour by follicle, slightly scattered, so the rings break up like real banded guard hair.
    plumeColor(t+(rng()-.5)*.042+(noise(hair.point.x*14,hair.point.z*9)-.5)*.045,under,hair.color).multiplyScalar(.84+rng()*.32);
    hair.length=smooth(-.10,.14,t)*(.72+.40*smooth(.10,.55,t));
    hair.flow.set((noise(t*13,hair.normal.x*2+4)-.5)*.8+(rng()-.5)*.35,(noise(t*11+7,hair.normal.y*2)-.5)*.7+(rng()-.5)*.3,1);
  }}),furMaterial);groom.name='Tail groom';
  for(const mesh of [skin,groom]){mesh.bind(skeleton,offset);mesh.frustumCulled=false;mesh.receiveShadow=true;group.add(mesh);}
  skin.castShadow=true;
  let last=Number.NaN,trailBank=0,trailLift=0,trailRest=0,sway=0,swayRate=0,toss=0,tossRate=0;
  return {group,skeleton,update(time:number,pose:TailPose){
    const {run,stroll,climb,spread,phase,bank,turn,push}=pose,dt=time-last;last=time;
    // The plume answers a turn late, and catches up. Time jumps settle it at once.
    const live=dt>=0&&dt<.25,settle=live?1-Math.exp(-dt*3.2):1;trailRest+=(pose.rest-trailRest)*(live?1-Math.exp(-dt*7):1);const rest=trailRest,lift=rest*.6+spread*.3;trailBank+=(bank-trailBank)*settle;trailLift+=(lift-trailLift)*settle;
    const lag=bank-trailBank,heave=(lift-trailLift)*.35;
    // Two loose springs: the plume swings wide of a turn, streams back on a start and flips up over a stop.
    if(live)for(let left=dt;left>1e-6;left-=.016){
      const h=Math.min(left,.016);swayRate+=((T.MathUtils.clamp(-turn*.105,-.75,.75)-sway)*70-swayRate*7.5)*h;sway+=swayRate*h;
      tossRate+=((T.MathUtils.clamp(push,-1,1)*.30-toss)*62-tossRate*6.5)*h;toss+=tossRate*h;
    }else sway=swayRate=toss=tossRate=0;
    let before=0;
    bones.forEach((bone,i)=>{
      const k=(i+1)/JOINTS,glide=spread*(1-climb),free=Math.max(0,1-Math.max(rest,glide));
      const curve=CURVES.rest[i]!*rest*(1-glide)+CURVES.glide[i]!*glide+free*T.MathUtils.lerp(CURVES.run[i]!,CURVES.climb[i]!,climb);
      const breath=Math.sin(time*1.25-i*.42)*.030*(1-run)*(1-climb*.7),ripple=Math.sin(time*5.6-i*.72)*.050*glide,bounce=Math.sin(phase*Math.PI*2-.9-i*.55)*.128*run;
      const pitch=curve+(breath+ripple+bounce)*k+heave*k+toss*(.25+k*.75);
      bone.rotation.x=pitch-before;before=pitch;
      // At rest the plume leans aside, so the bag and the ears stay visible from behind.
      const lean=rest*(.16+.04*Math.sin(time*.37))*(i<6?1:-.4)*(1-glide);
      bone.rotation.y=lean*.55+(Math.sin(time*.9-i*.38)*.030*(1-run)*(1-climb*.8)+Math.sin(time*3.4-i*.62)*.032*glide+Math.sin(phase*Math.PI-i*.5)*.030*run+Math.sin(phase*Math.PI*2-.8-i*.42)*.085*stroll+lag*.16+sway*.17)*k+sway*.045;
    });
  }};
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {smooth} from './landscape.ts';
import {BOUND_STRIDE,GLIDER_SCALE,HOP_STRIDE,SOLE,START_PHASE,boundPose,footPhase,launchPose,walkPose,type FootPhase,type LeapPose} from './glider-pose.ts';
import {GLIDE_BIND,HEAD_PIVOT,HIPS_BONE,LIMB_BIND,LOCOMOTION_BONES,SPINE,TAIL_BIND,type LimbBind} from './squirrel-rig.ts';
import {bodyFlow,createCoatMaterial,createFurMaterial,furGeometry} from './squirrel-coat.ts';
import {createSquirrelEyes} from './squirrel-eyes.ts';
import {addSquirrelWhiskers} from './squirrel-whiskers.ts';
import {createGear,gearClearance} from './squirrel-gear.ts';
import {createPatagium} from './squirrel-patagium.ts';
import {createTail} from './squirrel-tail.ts';

/** A quick flick that decays, at irregular moments that differ between the ears. */
function twitchAt(time:number,ear:number):number {
  const period=2.9+ear*1.3,cell=Math.floor(time/period),random=Math.sin((cell+ear*7.3)*91.7)*43758.5453,start=(random-Math.floor(random))*(period-.6),local=time-cell*period-start;
  return local<0||local>.55?0:Math.sin(local*34)*Math.exp(-local*8.5);
}

/** What the body feels beyond its gait. Everything defaults to standing still. */
export interface GliderMotion {
  /** Speeding up (+) or braking (-), -1..1. */
  push:number;
  /** Roll into a turn, then the rate and the remaining angle of that turn (radians, left positive). */
  lean:number;turn:number;aim:number;
  /** Reared up against the air before touchdown, and the sink of the legs right after it. */
  flare:number;sink:number;
  /** How firmly the hind and fore pairs follow the ground given by `groundAt`. */
  hind:number;front:number;
  /** How far the arms and the legs are still held out, as a share of `spread`: a pair can fold before the membrane does. */
  arms:number;legs:number;
  /** The air under the membrane: pushes the outstretched paws up (+) or lets them sink (-). */
  buoy:number;
  /** Tips the face forward (radians) when the whole body stands on end, so the eyes stay on the next hold. */
  nod:number;
  /** World distance of one hop; 0 keeps the usual one. */
  stride:number;
  /** 0 walks with one foot after the other, 1 bounds with both feet of a pair together. */
  bounding:number;
  /** A leap between two holds. Without it, `launch` drives the great leap. */
  leap:LeapPose|null;
  /** Puts a paw on a surface that is not a height field, such as bark, `lift` above it. Takes the place of `groundAt`. */
  hold:((point:T.Vector3,lift:number)=>void)|null;
}
export const STILL:Readonly<GliderMotion>={push:0,lean:0,turn:0,aim:0,flare:0,sink:0,hind:1,front:1,arms:1,legs:1,buoy:0,nod:0,stride:0,bounding:1,leap:null,hold:null};
const REST=launchPose(0);

/** The skin and fur share a skeleton, so the shoulder/hip remains one continuous surface in every pose. */
export function createGlider(source:T.Group){
  const group=new T.Group(),body=source;group.add(body);
  let skin:T.SkinnedMesh|undefined;source.traverse(object=>{if(object instanceof T.SkinnedMesh)skin=object;});
  if(!skin)throw new Error('The squirrel skin could not be prepared.');
  const squirrelSkin=skin,skeleton=squirrelSkin.skeleton,surface=squirrelSkin.geometry,furMaterial=createFurMaterial(),coat=createCoatMaterial(squirrelSkin.material);
  for(const material of Array.isArray(squirrelSkin.material)?squirrelSkin.material:[squirrelSkin.material])material.dispose();
  squirrelSkin.material=coat;squirrelSkin.castShadow=true;squirrelSkin.receiveShadow=true;squirrelSkin.frustumCulled=false;
  // The face is seen closest and has the shortest hair, so it takes a denser share of the follicles.
  const fur=new T.SkinnedMesh(furGeometry(surface,{count:46000,seed:9182,length:[.040,.068],width:[.0015,.0027],lift:.34,density:p=>1+2.2*smooth(.40,.55,p.y)*smooth(-.50,-.72,p.z),shape(hair,rng){bodyFlow(hair,rng);hair.length*=gearClearance(hair.point);}}),furMaterial);
  fur.name='Body groom';fur.bind(skeleton,squirrelSkin.bindMatrix);fur.frustumCulled=false;fur.receiveShadow=true;body.add(fur);
  const torso=skeleton.bones[0]!,hips=skeleton.bones[HIPS_BONE]!,head=skeleton.bones[1]!,ears=[skeleton.bones[LOCOMOTION_BONES]!,skeleton.bones[LOCOMOTION_BONES+1]!],jaw=skeleton.bones[LOCOMOTION_BONES+2]!;
  const face=new T.Group();face.position.set(-HEAD_PIVOT[0],-HEAD_PIVOT[1],-HEAD_PIVOT[2]);head.add(face);
  const eyes=createSquirrelEyes(face);addSquirrelWhiskers(face,surface);
  const gear=createGear(surface);torso.add(gear.group);

  interface Segment {direction:T.Vector3;rest:T.Quaternion;length:number;}
  const segment=(a:readonly number[],b:readonly number[]):Segment=>{const direction=new T.Vector3(b[0]!-a[0]!,b[1]!-a[1]!,b[2]!-a[2]!),length=direction.length();direction.divideScalar(length);return {direction,length,rest:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction)};};
  interface Limb extends LimbBind {rootPosition:T.Vector3;jointPosition:T.Vector3;footPosition:T.Vector3;upperRest:Segment;lowerRest:Segment;pole:T.Vector3;planted:boolean;step:number;plant:T.Vector3;carry:T.Vector3;shown:T.Vector3;lift:number;phase:FootPhase;}
  const limbs:Limb[]=LIMB_BIND.map(bind=>{
    const root=new T.Vector3(...bind.root),joint=new T.Vector3(...bind.joint),foot=new T.Vector3(...bind.foot),line=foot.clone().sub(root).normalize(),pole=joint.clone().sub(root);pole.addScaledVector(line,-pole.dot(line)).normalize();
    return {...bind,rootPosition:root,jointPosition:joint,footPosition:foot,upperRest:segment(bind.root,bind.joint),lowerRest:segment(bind.joint,bind.foot),pole,planted:false,step:1,plant:new T.Vector3(),carry:new T.Vector3(),shown:new T.Vector3(),lift:0,phase:{stroke:0,release:0,swing:0}};
  });
  const wings:Array<{patch:ReturnType<typeof createPatagium>;front:Limb;hind:Limb}>=[];
  for(const sign of [-1,1]){
    const patch=createPatagium(sign),front=limbs.find(l=>l.sign===sign&&l.front)!,hind=limbs.find(l=>l.sign===sign&&!l.front)!;
    body.add(patch.group);wings.push({patch,front,hind});
  }
  const tail=createTail(furMaterial);body.add(tail.group);
  const delta=new T.Vector3(),contact=new T.Vector3(),open=new T.Vector3(),inverse=new T.Matrix4(),spine=new T.Vector3(),bend=new T.Vector3(),mix=T.MathUtils.lerp;
  let lastTime=Number.NaN,lastPhase=0,locked=false;const lastPlace=new T.Vector3();
  /** Move a rest-pose point with the chest or the hips, which turn about the middle of the back. */
  function follow(out:T.Vector3,x:number,y:number,z:number,turn:T.Quaternion,shift:number):T.Vector3{out.set(x,y-SPINE[1],z-SPINE[2]).applyQuaternion(turn).add(spine);out.z+=shift;return out;}
  /** Two-bone reach: elbows fold back and knees fold forward, exactly as they do in the rest pose. */
  function solve(leg:Limb,out:T.Vector3):T.Vector3{
    const {rootPosition:root,footPosition:foot,upperRest,lowerRest,pole}=leg;delta.copy(foot).sub(root);
    const distance=Math.max(.05,delta.length()),stretch=Math.max(1,distance/((upperRest.length+lowerRest.length)*.995)),a=upperRest.length*stretch,b=lowerRest.length*stretch;
    delta.divideScalar(distance);const along=T.MathUtils.clamp((a*a-b*b+distance*distance)/(2*distance),-a,a);
    bend.copy(pole).addScaledVector(delta,-pole.dot(delta)).normalize();return out.copy(root).addScaledVector(delta,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  }
  // Swing each segment straight from its rest direction, so a raised limb never rolls its pale inner side up.
  function poseBone(index:number,a:T.Vector3,b:T.Vector3,rest:Segment,plump:number){const bone=skeleton.bones[index]!;delta.copy(b).sub(a);const distance=delta.length();bone.position.copy(a);bone.quaternion.setFromUnitVectors(rest.direction,delta.divideScalar(distance)).multiply(rest.rest);bone.scale.set(plump,distance/rest.length,plump);}
  return {group,dispose(){skeleton.dispose();tail.skeleton.dispose();},update(time:number,spread:number,bank:number,gait=0,climb=0,travel=0,ground=0,launch=0,tailLift=0,walking=false,groundAt?:(x:number,z:number)=>number,motion:Readonly<GliderMotion>=STILL){
    const dt=time-lastTime,steady=dt>=0&&dt<.25;lastTime=time;
    const {push,flare,buoy}=motion,leaping=motion.leap!==null||launch>0,leap=motion.leap??(launch>0?launchPose(launch):REST),sink=motion.sink+leap.sink,folded=1-spread,stride=motion.stride||(walking?HOP_STRIDE:BOUND_STRIDE),bold=walking?1+Math.max(0,stride/HOP_STRIDE-1)*.62:1,phase=travel/stride+(walking?0:START_PHASE);
    // One rhythm for everything: walking hops, running bounds, and shorter surges up the bark.
    const pace=gait*folded*(walking?1:smooth(0,.24,travel)),bound=boundPose(phase),step=walkPose(phase),bounds=pace*motion.bounding,walks=pace*(1-motion.bounding);
    const rise=bound.height*bounds*bold*(1-climb*.72)-walks*.022-leap.crouch*.155-sink*.17-Math.max(0,push)*.022,pitch=bound.pitch*bounds*(1-climb*.55)+step.pitch*walks-push*.085*folded;
    const flex=bound.flex*bounds*bold*(1-climb*.25)+leap.crouch*.66-leap.shove*.34+sink*.34;
    const chest=pitch-flex*.40,rump=pitch+flex*.52+Math.max(0,-push)*.10*folded,shift=flex*.055-leap.shove*.035;
    spine.set(step.sway*walks,SPINE[1]+rise+flex*.060,SPINE[2]-Math.max(0,push)*.045*folded);
    // Lift the forward-facing chest as the wings open; rear right up to brake.
    const glide=smooth(.05,1,spread)*(1-climb)*(1-ground);
    body.rotation.set(.24*glide*(1-flare*.5)+.66*flare+leap.pitch,0,bank+motion.lean);
    torso.scale.set(1+climb*.025-leap.shove*.05,1-leap.shove*.05+Math.sin(time*2.2)*.005+Math.max(0,flex)*.05,1-climb*.085-Math.max(0,flex)*.05+Math.max(0,-flex)*.09+leap.shove*.13);
    hips.scale.set(1-leap.shove*.05,1-leap.shove*.05,1+leap.shove*.10);
    torso.rotation.set(chest,step.chestYaw*walks,step.chestRoll*walks);hips.rotation.set(rump,step.hipYaw*walks,step.hipRoll*walks);
    // Bones turn about their own origin, so the chest is placed where its scaled turn leaves the back joined.
    follow(torso.position,0,SPINE[1]*(1-torso.scale.y),SPINE[2]*(1-torso.scale.z),torso.quaternion,shift);follow(hips.position,SPINE[0],SPINE[1],SPINE[2],hips.quaternion,-shift);
    // The head rides on the chest but keeps its own level gaze; in the air it stretches forward against the raised chest.
    follow(head.position,HEAD_PIVOT[0],HEAD_PIVOT[1],HEAD_PIVOT[2],torso.quaternion,shift);head.position.y+=-climb*.050-glide*.045-leap.crouch*.03;head.position.z+=climb*.065-glide*.050-leap.shove*.05;
    const look=Math.sin(time*.82)*(.075*folded+.035)*(1-pace*.7),aim=T.MathUtils.clamp(motion.aim*.55,-.55,.55);
    head.rotation.set(-climb*.34-motion.nod+chest*.30-glide*.24-flare*.44-leap.pitch*.55+leap.crouch*.10+Math.sin(time*1.1)*.012,look+aim-bank*.23,-bank*.32-motion.lean*.6+Math.sin(time*.61+1)*.030*folded*(1-climb)*(1-pace));
    const happy=glide;
    eyes.update(time,happy,look);jaw.rotation.x=-.10*happy-.012*Math.sin(time*2.2)*(1-happy);
    const flop=-(bound.pitch*bounds+step.pitch*walks)*.55+sink*.22+leap.shove*.25;
    ears.forEach((ear,i)=>{const sign=i?1:-1,twitch=twitchAt(time,i);ear.rotation.set(glide*.34+climb*.10+(bounds+walks*.3)*.12+flop+twitch*.16+Math.sin(time*13+i*2)*.018*spread,sign*.05*glide,sign*(-glide*.16+twitch*.13));});

    const moving=!steady||Math.abs(phase-lastPhase)>1e-6;lastPhase=phase;
    // Carried off to another place (home again, a new start): forget every foothold instead of stretching back to it.
    const fresh=!locked||!steady||group.position.distanceToSquared(lastPlace)>2.25;lastPlace.copy(group.position);locked=groundAt!==undefined||motion.hold!==null;
    if(locked){group.updateMatrixWorld(true);inverse.copy(body.matrixWorld).invert();}
    let stepping=0;for(const leg of limbs)if(leg.step<1)stepping++;
    for(const leg of limbs){
      const {sign,front,rootPosition:root,jointPosition:joint,footPosition:foot}=leg,wide=front?GLIDE_BIND.front:GLIDE_BIND.hind,cycle=footPhase(phase,front,sign,motion.bounding,leg.phase),release=cycle.release*mix(.72,1,motion.bounding)*pace;
      // Left and right never move as one: a slight lead on one side takes the machine out of opening and folding.
      const own=spread*(front?motion.arms:motion.legs),out=T.MathUtils.clamp(own+sign*.07*own*(1-own)*4,0,1),pair=front?leap.fore:leap.hind;
      const ry=mix(leg.root[1],wide.root[1],out);
      follow(root,sign*mix(Math.abs(leg.root[0]),wide.root[0],out),ry,mix(leg.root[2],wide.root[2],out),front?torso.quaternion:hips.quaternion,front?shift:-shift);root.z+=climb*(front?.025:-.04);
      // Folded target: planted feet hold the ground plane, lifted ones tuck up with the body.
      foot.set(leg.foot[0],leg.foot[1]+release*((front?.12:.10)+Math.max(0,root.y-ry)),leg.foot[2]+(cycle.stroke*stride/GLIDER_SCALE-(front?.02:.07))*pace);
      // Drive: the forepaws reach far ahead and the hind legs trail far behind, all four flung wide, one long line from nose to toes.
      if(pair.reach>0)foot.lerp(open.set(sign*(front?.42:.46),front?.17:-.07,front?-1.19:1.32),pair.reach);
      // Before the next hold: the arms stretch down for it and the hind feet swing in under the belly.
      if(pair.catch>0)foot.lerp(open.set(sign*(front?.25:.33),front?-.40:-.45,front?-.90:.16),pair.catch);
      // Opening and folding follow an arc: the arms sweep round ahead of the chest, the legs round under the belly.
      const lerpOpen=out*out,lerpVia=2*out*(1-out),caught=leap.load*.24+buoy*(front?1:.8);
      let lifted=release,firm=0;
      if(locked){
        contact.copy(foot).applyMatrix4(body.matrixWorld);let height=Math.max(0,foot.y-leg.foot[1])*GLIDER_SCALE;
        const held=leaping?pair.held:cycle.release===0;
        if(fresh){leg.planted=held||!moving;leg.step=1;leg.lift=0;leg.carry.set(0,0,0);leg.plant.copy(contact);leg.shown.copy(contact);}
        if(moving||leaping){
          // Travelling: a paw that lands stays on its spot until its next lift, whatever the body does.
          if(leg.step<1){leg.step=1;leg.planted=false;leg.carry.copy(leg.shown).sub(contact);}
          if(held){if(!leg.planted){leg.planted=true;leg.plant.copy(leg.shown);}contact.copy(leg.plant);height=0;}
          else{
            if(leg.planted){leg.planted=false;leg.carry.copy(leg.plant).sub(contact);}
            contact.addScaledVector(leg.carry,1-smooth(0,.85,leaping?pair.air/.22:cycle.swing));
          }
          leg.lift=height;
        }else{
          // Standing: bring stray paws home with small steps, never more than two at a time.
          if(!leg.planted&&leg.step>=1){leg.step=0;leg.carry.copy(leg.shown).sub(contact);stepping++;}
          else if(leg.planted&&stepping<2&&leg.plant.distanceTo(contact)>.07){leg.planted=false;leg.step=0;leg.lift=0;leg.carry.copy(leg.plant).sub(contact);stepping++;}
          if(leg.planted){contact.copy(leg.plant);height=0;}
          else{
            leg.step=Math.min(1,leg.step+dt/.19);const left=1-smooth(0,1,leg.step);contact.addScaledVector(leg.carry,left);
            height=Math.max(leg.lift*left,Math.sin(leg.step*Math.PI)*Math.min(.16,.05+Math.hypot(leg.carry.x,leg.carry.z)*.30));
            if(leg.step>=1){leg.planted=true;leg.plant.copy(contact);height=0;}
          }
        }
        leg.shown.copy(contact);firm=(front?motion.front:motion.hind)*(leaping?pair.contact:1);
        const free=foot.y;open.copy(foot);
        if(motion.hold)motion.hold(contact,height);else contact.y=groundAt!(contact.x,contact.z)+SOLE+height;
        foot.copy(contact).applyMatrix4(inverse);if(motion.hold)foot.lerpVectors(open,foot,firm);else foot.y=mix(free,foot.y,firm);
        lifted=mix(release,Math.min(1,height/.22),firm);
      }
      if(out>0){
        // Rearing up swings the hind feet under the body to meet the ground first; the arms keep the brake open.
        const airy=1-firm,wo=lerpOpen*airy,wv=lerpVia*airy;foot.multiplyScalar(1-wo-wv);
        foot.addScaledVector(open.set(sign*mix(wide.foot[0],front?.98:.68,flare),wide.foot[1]+(front?.16:-.47)*flare+caught,wide.foot[2]+(front?-.10:-.42)*flare),wo);
        foot.addScaledVector(open.set(sign*(front?.66:.56),front?.05:-.42,front?-1.02:.24),wv);
      }
      solve(leg,joint);
      if(out>0)joint.lerp(open.set(sign*mix(wide.joint[0],front?.58:.50,flare),wide.joint[1]+(front?.06:-.16)*flare+caught*.5,wide.joint[2]+(front?-.05:-.12)*flare),lerpOpen*(1-firm*.7));
      // Outstretched limbs keep the plump cross-section they have when the animal stands.
      const plump=1+out*(front?.26:.16);poseBone(leg.upper,root,joint,leg.upperRest,plump);poseBone(leg.lower,joint,foot,leg.lowerRest,plump);
      // Pads stay flat on the ground, droop while the paw is carried and point back at the end of a push.
      const paw=skeleton.bones[leg.paw]!;paw.position.copy(foot);paw.scale.setScalar(1+out*.16);
      paw.rotation.set(lifted*(front?-.45:.60)*(1-pair.reach)+pair.reach*(1-out)*(front?-.25:1.05)-body.rotation.x*firm,-sign*Math.PI*(front?.48:.40)*out,0);
    }
    for(const {patch,front,hind} of wings)patch.update(time,spread,front.footPosition,hind.footPosition,front.jointPosition,hind.jointPosition,front.rootPosition.z,hind.rootPosition.z,front.rootPosition.y-mix(front.root[1],GLIDE_BIND.front.root[1],spread*motion.arms),hind.rootPosition.y-mix(hind.root[1],GLIDE_BIND.hind.root[1],spread*motion.legs));
    gear.update(time,{spread,climb,run:bounds,walk:walking?gait*.4:0,bounce:bound.height,pitch:bound.pitch,bank:bank+motion.lean},head);
    const rest=ground*(1-gait*(walking?mix(.60,.86,motion.bounding):.55))*folded;
    tail.update(time,{rest,run:bounds*(1-climb),stroll:walks,climb,spread:spread*(1-ground),phase,bank:bank+motion.lean*.6,turn:motion.turn,push:push-sink*.8});
    follow(tail.group.position,TAIL_BIND.root[0],TAIL_BIND.root[1],TAIL_BIND.root[2]-climb*.05,hips.quaternion,-shift);
    tail.group.rotation.set(rump*.45+Math.sin(time*1.15)*.033-climb*.045-tailLift*mix(1.70,.55,rest)-ground*.07+bound.tail*bounds*(1-climb*.6)+step.tail*walks+leap.crouch*.05-leap.shove*.10-flare*.98-leap.pitch*.5,Math.sin(time*1.8)*.045*(1-walks)-bank*.23+step.hipYaw*.4*walks,bank*.36);
  }};
}

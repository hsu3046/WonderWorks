// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { count, joints } from './joints.ts'
import { headDetails, raceKit, type SkinMaps } from './kit.ts'
import { clamp, mix, smooth } from './swell.ts'
import type { Ride } from './ride.ts'

type Joint = keyof typeof joints
const V = T.Vector3, Q = T.Quaternion
const names = Object.keys(joints) as Joint[]
const rest = Object.fromEntries(names.map(n => [n, new V(...joints[n])])) as Record<Joint,T.Vector3>
const Y = new V(0,1,0), Z = new V(0,0,1)
function orientation(direction: T.Vector3, pole: T.Vector3) {
  const y = direction.clone().normalize()
  const x = new V().crossVectors(y,pole).normalize()
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))
}
function offset(name: Joint, parent: Joint) {
  return rest[name].clone().sub(rest[parent])
}

function bodyGeometry(data: ArrayBuffer) {
  const positions = new Int16Array(data,0,3*count)
  const skinIds = new Uint8Array(data,6*count,4*count)
  const weights = new Uint8Array(data,10*count,4*count)
  const normals = new Int16Array(data,14*count,3*count)
  const uv = new Uint16Array(data,20*count,2*count)
  const tris = new Uint16Array(data,24*count)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(positions,x=>x*.0001),3))
  geo.setAttribute('skinIndex', new T.Uint8BufferAttribute(skinIds,4))
  geo.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights,4,true))
  geo.setIndex(new T.BufferAttribute(tris,1))
  geo.setAttribute('normal', new T.BufferAttribute(normals,3,true))
  geo.setAttribute('uv', new T.BufferAttribute(uv,2,true))
  return geo
}

export function athlete(source: ArrayBuffer | T.BufferGeometry, skin:SkinMaps, bib?:number) {
  const geo=source instanceof T.BufferGeometry?source:bodyGeometry(source)
  const mesh = new T.SkinnedMesh(geo,raceKit(skin,bib))
  mesh.frustumCulled = false
  const bones = Object.fromEntries(names.map(n => {
    const bone = new T.Bone()
    bone.name = n
    bone.position.copy(rest[n])
    mesh.add(bone)
    return [n,bone]
  })) as Record<Joint,T.Bone>
  mesh.bind(new T.Skeleton(names.map(n=>bones[n])))
  bones.head.add(headDetails(bib===undefined?520:128))
  const cuff = new T.Mesh(new T.CylinderGeometry(.052,.046,.054,24),new T.MeshStandardMaterial({color:0x0b161b}))
  cuff.position.set(0,.052,0)
  bones.foot_l.add(cuff)
  function carry(n: Joint, parent: Joint, orientation?: T.Quaternion) {
    const child = bones[n], base = bones[parent]
    child.position.copy(rest[n]).sub(rest[parent]).applyQuaternion(base.quaternion).add(base.position)
    child.quaternion.copy(orientation ?? base.quaternion)
  }

  // Solve in the deck's frame. The pole vector sets which way the elbow or
  // knee bends; the feet keep their own rotations even on a steep rail.
  function chain(root: Joint, joint: Joint, end: Joint, leg: boolean) {
    const ab = offset(joint,root), bc = offset(end,joint)
    const l1 = ab.length(), l2 = bc.length()
    const original = offset(end,root).normalize()
    const pole = leg ? Z : ab.clone().addScaledVector(original,-ab.dot(original)).normalize()
    const upper = orientation(ab,pole).invert(), lower = orientation(bc,pole).invert()
    const a=bones[root], b=bones[joint], c=bones[end]
    return (goal: T.Vector3, guide: T.Vector3) => {
      const axis = goal.clone().sub(a.position)
      const length = clamp(axis.length(),Math.abs(l2-l1)+.001,l1+l2-.003)
      axis.normalize()
      const along = (l1*l1 - l2*l2 + length*length)/(2*length)
      guide.addScaledVector(axis,-axis.dot(guide)).normalize()
      b.position.copy(a.position).addScaledVector(axis,along)
        .addScaledVector(guide,Math.sqrt(Math.max(0,l1*l1-along*along)))
      c.position.copy(a.position).addScaledVector(axis,length)
      a.quaternion.copy(orientation(b.position.clone().sub(a.position),guide)).multiply(upper)
      b.quaternion.copy(orientation(c.position.clone().sub(b.position),guide)).multiply(lower)
      if(!leg)c.quaternion.copy(b.quaternion)
    }
  }
  const leftLeg=chain('thigh_l','calf_l','foot_l',true), rightLeg=chain('thigh_r','calf_r','foot_r',true)
  const leftArm=chain('upperarm_l','lowerarm_l','hand_l',false), rightArm=chain('upperarm_r','lowerarm_r','hand_r',false)
  const rotate = (yaw: number, bend: number, tilt: number) => new Q().setFromEuler(new T.Euler(bend,yaw,tilt,'YXZ'))
  const rearFoot=new V(.075,.127,.446), frontFoot=new V(.063,.12,-.284)
  const reachLimit=offset('calf_l','thigh_l').length()+offset('foot_l','calf_l').length()-.005
  const joint=new V()
  function placeHip(thigh:Joint,foot:T.Vector3){
    const hip=bones.pelvis
    joint.copy(rest[thigh]).sub(rest.pelvis).applyQuaternion(hip.quaternion).add(hip.position).sub(foot)
    const rise=Math.sqrt(Math.max(0,reachLimit**2-joint.x**2-joint.z**2))
    hip.position.y-=Math.max(0,joint.y-rise)
  }
  function pose(b: Ride) {
    const a = b.time
    const fall=b.wipe?1.64-b.wipe:0
    const tumble=smooth(.015,.61,fall)*smooth(1.63,1.12,fall)
    const recover=smooth(.89,1.31,fall)*smooth(1.62,1.36,fall)
    const {stretch,reach:tail,flip}=b.move
    const tuck=Math.sin(flip*.5)
    const air = smooth(.04,.67,b.hop), carve = clamp(b.lean*(1+.33*b.carve),-1.22,1.22)
    const grip=Math.max(air*b.crouch,tuck)*(1-tail)*(1-stretch)
    const pulse = b.pump*Math.sin(b.stroke), tension = Math.abs(carve)
    const impact=.26*b.splash+.089*Math.max(0,b.load-1)+Math.min(.18,b.plunge*3.6)
    const low=clamp(.37+.09*Math.sin(a*3.42)+.21*tension+.26*pulse+.69*b.crouch+.54*air+impact+.52*recover+.24*b.carve+.35*(tuck+tail))
    const bend = mix(.235,.94,low)+.28*tail+.235*grip
    const unbank = (-b.roll * .69 - .29*carve)*(1-tail)*(1-grip)
    const stance = new Q().setFromAxisAngle(Z,unbank)
    const hip = bones.pelvis
    const height = .81-.328*low
    const weight = .018 + .137*low + .126*carve
    const center = clamp((weight + Math.sin(b.roll)*height) / Math.cos(b.roll),-.35,.194)
    hip.position.set(center-.14*tail,height-.072*tuck,.111+.03*Math.sin(2*a)-.074*b.crouch+.199*tail)
    hip.quaternion.copy(stance).multiply(rotate(-1.965+.15*carve,.09+.21*low,-.046))
    // Keep the stance reachable on a banked rail before leaving the pads.
    placeHip('thigh_l',rearFoot)
    placeHip('thigh_r',frontFoot)
    // Load the heels and roll the back shoulder toward the rail. Merely
    // reaching with the arm would leave the wrist above the tail pad.
    hip.position.lerp(new V(.047,.372,.074),grip)
    hip.quaternion.slerp(rotate(-1.92,.52,-.21),grip)
    hip.position.lerp(new V(-.04,.376,.324),tail)
    hip.quaternion.slerp(rotate(-1.69,.54,-.2),tail)
    if(stretch){
      hip.position.lerp(new V(0,.441,.623),stretch)
      hip.quaternion.slerp(rotate(-Math.PI,1.52,0),stretch)
    }
    const torso=mix(mix(-2.19-.384*carve+.107*Math.sin(2.41*a)-.216*low,-1.94,grip),-.73,tail)
    const dip=.46*tail+.27*grip
    carry('spine_01','pelvis',stance.clone().multiply(rotate(torso+.095,bend*.52,.055-dip*.47)))
    carry('spine_02','spine_01',stance.clone().multiply(rotate(torso,bend*.78,.078-dip*.68)))
    carry('spine_03','spine_02',stance.clone().multiply(rotate(torso-.16,bend,.097+.09*carve-dip)))
    carry('neck_01','spine_03',stance.clone().multiply(rotate(-2.78+.22*carve,bend*.35,.08*carve)))
    carry('head','neck_01',stance.clone().multiply(rotate(-3.03+.26*carve+.088*Math.sin(a*2),.115+.076*low-.39*b.pitch,-.08)))
    if(stretch){
      // Superman transfers the load to the hands. Rebuild the spine
      // from the hips so that both shoulders travel with it.
      const extend=(name:Joint,parent:Joint,bend:number)=>{
        carry(name,parent,bones[name].quaternion.slerp(rotate(-Math.PI,bend,0),stretch))
      }
      extend('spine_01','pelvis',1.51)
      extend('spine_02','spine_01',1.46)
      extend('spine_03','spine_02',1.37)
      extend('neck_01','spine_03',.92)
      extend('head','neck_01',.65)
    }
    carry('thigh_l','pelvis')
    carry('thigh_r','pelvis')
    const kick=tumble*(1-recover)
    const rearTarget=rearFoot.clone().addScaledVector(new V(-.16,.18+.12*Math.sin(8*fall),.248),kick)
    const leadTarget=frontFoot.clone().addScaledVector(new V(.19,.217+.083*Math.cos(9*fall),.16),kick)
    rearTarget.lerp(new V(-.24,.87,1.39),stretch)
    leadTarget.lerp(new V(.21,.65,1.49),stretch)
    leftLeg(rearTarget,new V(-.82,-.045,-1.02).lerp(new V(-.21,-1,-.22),stretch))
    rightLeg(leadTarget,new V(-.49,0,-.96).lerp(new V(.16,-1,-.2),stretch))
    bones.foot_l.quaternion.setFromAxisAngle(Y,-1.623)
    bones.foot_r.quaternion.setFromAxisAngle(Y,-2.305)
    if(stretch){
      bones.foot_l.quaternion.slerp(rotate(-2.94,2.49,0),stretch)
      bones.foot_r.quaternion.slerp(rotate(-3.31,2.63,0),stretch)
    }
    cuff.position.subVectors(bones.calf_l.position,bones.foot_l.position).multiplyScalar(.119).applyQuaternion(bones.foot_l.quaternion.clone().invert())
    cuff.quaternion.setFromUnitVectors(Y,cuff.position.clone().normalize())
    carry('clavicle_l','spine_03')
    carry('clavicle_r','spine_03')
    carry('upperarm_l','clavicle_l')
    carry('upperarm_r','clavicle_r')
    const reach = .072*Math.sin(3.4*a)+.031*Math.sin(1.3*a)
    const rear = bones.upperarm_l.position.clone().add(new V(-.326+.144*low,-.245+.201*carve-.323*low+reach,.219+.158*carve))
    const front = bones.upperarm_r.position.clone().add(new V(.344+.17*carve-.14*low,-.205+.14*carve-.224*low-reach,-.342+.084*low))
    rear.lerp(new V(-.236,.098,.194),grip)
    front.lerp(new V(.053,.493,-.68),air*.68)
    rear.lerp(new V(-.207,.111,.717),tail)
    front.lerp(new V(.43,.714,-.55),tail)
    front.lerp(new V(.214,.085,-.17),tuck)
    rear.lerp(new V(-.237,.086,.214),stretch)
    front.lerp(new V(.245,.086,.015),stretch)
    // Lead with one hand on entry. The swimmer then reaches back for
    // the rail and compresses into a crouch during the arcade recovery.
    const catchWater=smooth(.035,.37,fall)*smooth(1.24,.71,fall)
    rear.lerp(bones.upperarm_l.position.clone().add(new V(-.32,.18,-.42)),catchWater)
    front.lerp(bones.upperarm_r.position.clone().add(new V(.36,.025,-.52)),catchWater)
    rear.lerp(new V(-.228,.073,.16),recover)
    front.lerp(new V(.213,.078,-.23),recover)
    leftArm(rear,new V(.47,.42,.91))
    rightArm(front,new V(.89,.39,.42))
    bones.hand_l.quaternion.multiply(new Q().setFromAxisAngle(Z,-.18))
    bones.hand_r.quaternion.multiply(new Q().setFromAxisAngle(Z,.34))
    const dive=smooth(.1,.72,fall)*smooth(1.61,1,fall)
    mesh.position.set(tumble*(.63+center-.33*recover),-.62*dive-.12*tumble,-.67*tumble+.32*recover)
    mesh.rotation.set(-1.25*tumble+.38*recover,.42*tumble-.35*recover,-.54*tumble+.23*recover)
  }
  return {mesh,pose,bones}
}

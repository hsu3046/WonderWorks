// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
export type Coordinate=readonly [number,number,number];
export interface LimbBind {name:string;sign:number;front:boolean;root:Coordinate;joint:Coordinate;foot:Coordinate;upper:number;lower:number;paw:number;}
/** Base of the neck, where the back meets the ruff: the whole head turns about this point. */
export const HEAD_PIVOT:Coordinate=[0,.40,-.50];
/** Offline skin weights and runtime bones use exactly the same rest pose and ordering. */
export const LIMB_BIND:ReadonlyArray<LimbBind>=[-1,1].flatMap((sign,side)=>[true,false].map((front,leg)=>{
  const first=2+(side*2+leg)*3;
  return {name:`${sign<0?'left':'right'}_${front?'front':'hind'}`,sign,front,
    root:[sign*(front?.215:.25),front?.15:.10,front?-.46:.43] as Coordinate,
    joint:[sign*(front?.225:.35),front?-.16:-.17,front?-.33:.23] as Coordinate,
    foot:[sign*(front?.20:.31),-.466,front?-.44:.55] as Coordinate,
    upper:first,lower:first+1,paw:first+2};
}));
/** Facial life rides on the head bone, after the fourteen bones that carry the locomotion. */
export const FACE_BIND:ReadonlyArray<{name:string;pivot:Coordinate}>=[
  {name:'left_ear',pivot:[-.235,1.02,-.55]},{name:'right_ear',pivot:[.235,1.02,-.55]},{name:'jaw',pivot:[0,.585,-.86]},
];
export const LOCOMOTION_BONES=14;
/** The back bends here: the chest is the first bone, the hips are the last one. */
export const SPINE:Coordinate=[0,.20,.03];
export const HIPS_BONE=LOCOMOTION_BONES+FACE_BIND.length;
export const SQUIRREL_BONES=HIPS_BONE+1;
/** Fitted to the sculpted eyeballs (x is mirrored). */
export const EYE_BIND={centre:[.181,.825,-.883] as Coordinate,radius:.129};
/** Wrist, elbow, ankle and knee targets with the membrane fully open. */
export const GLIDE_BIND={
  front:{root:[.25,.16,-.46],joint:[.60,.09,-.59],foot:[1.02,.03,-.72]},
  hind:{root:[.27,.10,.42],joint:[.65,.05,.33],foot:[.95,-.01,.72]},
} as const satisfies Record<string,Record<string,Coordinate>>;
/** The tail leaves the rump here, along +Z in its own bind pose. */
export const TAIL_BIND={root:[0,.16,.55] as Coordinate,length:1.95,joints:9};

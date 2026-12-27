// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Collider, RigidBody, World, TempContactManifold } from '@dimforge/rapier3d-compat';
import type { Doll } from './machine.ts';

interface Layer {
  skin:Collider;
  radius:number;
  travel:number;
  half:number;
  force:number;
  depth:number;
}

// Rapier 0.12 small-steps PGS reports the impulse for the final solver substep.
// Dividing by a full frame would make a resting 100 g mass read 0.14 N at 7 iterations.
export function forceFactor(world:World){
  return world.numSolverIterations/world.timestep;
}

function compression(contact:TempContactManifold,factor:number){
  let impulse=0;
  for(let i=0;i<contact.numContacts();i++)impulse+=contact.contactImpulse(i);
  return Math.max(0,impulse*factor);
}

// Each round collision shape has a compressible layer under the outer cloth.
// Resistance rises with compression. The changing contact patch in turn affects
// the torque and the purchase the scoop has on the doll.
export class Batting {
  readonly reaction={x:0,y:0,z:0};
  private pockets=new Map<number,Layer>();
  private loaded=new Set<Layer>();
  constructor(dolls:Doll[]){
    for(const {body,scale} of dolls)for(let i=0;i<body.numColliders();i++){
      const skin=body.collider(i),radius=skin.roundRadius();
      const travel=Math.min(.0054*scale,radius*.265);
      this.pockets.set(skin.handle,{skin,radius,travel,half:2.15*scale**2,force:0,depth:0});
    }
  }
  advance(world:World,parts:RigidBody[]){
    const factor=forceFactor(world),dt=world.timestep;
    const r=this.reaction;
    r.x=r.y=r.z=0;
    let upward=0;
    for(const body of parts)for(let i=0;i<body.numColliders();i++){
      const pad=body.collider(i);
      world.contactPairsWith(pad,other=>{
        const layer=this.pockets.get(other.handle);
        if(!layer&&other.parent())return;
        world.contactPair(pad,other,(contact,flipped)=>{
          const force=compression(contact,factor);
          // Only the vertical reaction from the floor or a prize trips the descent switch.
          const n=contact.normal(),oriented=flipped?force:-force;
          r.x+=n.x*oriented;r.y+=n.y*oriented;r.z+=n.z*oriented;
          upward+=Math.max(0,n.y*oriented);
          if(layer&&force>0){
            layer.force+=force;
            this.loaded.add(layer);
          }
        });
      });
    }
    // Contact callbacks borrow the world. Change radii only after all impulses are read.
    for(const layer of this.loaded){
      const {skin,travel,radius,force,half}=layer;
      const target=travel*force/(force+half);
      const tau=target>layer.depth?.068:.145;
      layer.depth+=(target-layer.depth)*(1-Math.exp(-dt/tau));
      if(force===0&&layer.depth<.000025){
        layer.depth=0;
        this.loaded.delete(layer);
      }
      skin.setRoundRadius(radius-layer.depth);
      layer.force=0;
    }
    return upward;
  }
}

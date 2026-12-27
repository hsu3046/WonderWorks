// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { clamp, type Doll, type Machine } from './machine.ts';
import { forceFactor } from './padding.ts';
import { prizes,type Kind } from './prizes.ts';

// A doll carries a small volumetric field in its sewing coordinates. Its cover, embroidery,
// shadow and fur sample the same displacement, so an eye cannot float off a compressed cheek.
const W=9,H=12,D=9,cell=.024, nodes=W*H*D, neutral=128, quant=.00025;
export const warp = /* glsl */`
  uniform highp sampler3D uStuffing;
  vec4 loft(vec3 p) {
    vec3 uvw=(p/.024+4.5)/vec3(9.,12.,9.);
    vec4 value=texture(uStuffing,uvw);
    return vec4((value.xyz*255.-128.)*.00025, value.w);
  }
`;
export class Stuffing {
  // The four main contact patches under the scoops. Their normals point into the
  // filling. The contact planes are in design metres, independent of toy scale.
  readonly seats=Array.from({length:4},()=>new T.Vector4(0,0,0,0));
  readonly normals=Array.from({length:4},()=>new T.Vector3());
  readonly support=new T.Vector3();
  supported=0;
  private loads=new Float32Array(4);
  readonly image=new Uint8Array(nodes*4);
  readonly texture=new T.Data3DTexture(this.image,W,H,D);
  private target=new Float32Array(nodes*4);
  private value=new Float32Array(nodes*4);
  private speed=new Float32Array(nodes*4);
  private load=new Float32Array(nodes);
  // Contacts cover small patches. A node stays on the work list while
  // loaded, and after release until its spring and shading have recovered.
  private indices=new Uint16Array(nodes);
  private marked=new Uint8Array(nodes);
  private count=0;
  private lastSleep=-1;
  private ready=false;
  private point=new T.Vector3();
  private inward=new T.Vector3();
  private inverse=new T.Quaternion();
  private normal=new T.Vector3();

  constructor() {
    const map=this.texture;
    map.magFilter=map.minFilter=T.LinearFilter;
    map.unpackAlignment=1;map.generateMipmaps=false;
    for(let i=0;i<nodes*4;i+=4){
      this.image[i]=this.image[i+1]=this.image[i+2]=neutral;
    }
    map.needsUpdate=true;
  }

  private clear(){
    this.target.fill(0);this.load.fill(0);
  }

  // The contact displaces filling outwards in the tangent plane. Closely spaced contact
  // points share one patch of cloth instead of applying their full deflections on top of each other.
  private dent(p:T.Vector3,n:T.Vector3,radius:number,amount:number,dark:number){
    const x=p.x/cell+4,y=p.y/cell+4,z=p.z/cell+4,r=radius/cell,inv=1/(r*r);
    const nx=n.x,ny=n.y,nz=n.z;
    const xmin=Math.max(0,Math.ceil(x-r)),xmax=Math.min(W-1,Math.floor(x+r));
    const ymin=Math.max(0,Math.ceil(y-r)),ymax=Math.min(H-1,Math.floor(y+r));
    const zmin=Math.max(0,Math.ceil(z-r)),zmax=Math.min(D-1,Math.floor(z+r));
    const a=this.target;
    for(let k=zmin;k<=zmax;k++)for(let j=ymin;j<=ymax;j++)for(let i=xmin;i<=xmax;i++){
      const u=i-x,v=j-y,w=k-z;
      const dist=(u*u+v*v+w*w)*inv;
      if(dist>=1)continue;
      const weight=(1-dist)**2;
      const along=nx*u+ny*v+nz*w;
      const node=i+W*(j+k*H),idx=4*node;
      if(!this.marked[node]){
        this.indices[this.count++]=node;
        this.marked[node]=1;
      }
      const force=weight*amount;
      const side=1.05/r;
      a[idx]+=force*(nx+side*(u-along*nx));
      a[idx+1]+=force*(ny+side*(v-along*ny));
      a[idx+2]+=force*(nz+side*(w-along*nz));
      a[idx+3]=Math.max(a[idx+3],dark*weight);
      this.load[node]+=weight;
    }
  }

  private solve(elapsed:number,snap=false){
    const goal=this.target,u=this.value,v=this.speed,out=this.image;
    const dt=clamp(elapsed,0,.065);
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
    let keep=0,changed=false;
    for(let slot=0;slot<this.count;slot++){
      const node=this.indices[slot],i=4*node;
      const mix=1/Math.max(1,this.load[node]*.83);
      let active=this.load[node]>0;
      // The foam yields quickly when pushed and takes longer to recover when the load leaves.
      const compress=goal[i+3]>u[i+3];
      const stiffness=compress?1160:272, drag=compress?46:22;
      for(let j=i;j<i+3;j++){
        const t=clamp(goal[j]*mix,-.027,.027);
        let x=u[j],s=v[j];
        if(snap){x=t;s=0;}
        else if(t!==0||Math.abs(x)>.00002||Math.abs(s)>.0004){
          for(let k=0;k<steps;k++){
            s+=((t-x)*stiffness-drag*s)*h;
            x+=s*h;
          }
        }else{x=s=0;}
        u[j]=x;v[j]=s;
        if(x||s)active=true;
        const byte=clamp(Math.round(neutral+x/quant),0,255);
        if(out[j]!==byte){out[j]=byte;changed=true;}
      }
      const t=goal[i+3];
      u[i+3]=snap?t:u[i+3]+(t-u[i+3])*Math.min(1,dt*22);
      const shade=Math.round(255*u[i+3]);
      if(out[i+3]!==shade){out[i+3]=shade;changed=true;}
      if(active||u[i+3]>1e-8)this.indices[keep++]=node;
      else {this.marked[node]=0;u[i+3]=0;}
    }
    this.count=keep;
    if(changed)this.texture.needsUpdate=true;
  }

  fit(doll:Doll,machine:Machine,elapsed:number) {
    const {body,scale,kind}=doll;
    if(!body.isSleeping())this.lastSleep=-1;
    else if(this.lastSleep<0)this.lastSleep=machine.time;
    else if(this.ready&&machine.time-this.lastSleep>.46)return;
    this.clear();
    const factor=forceFactor(machine.world);
    this.loads.fill(0);
    for(const seat of this.seats)seat.w=0;
    this.support.set(0,0,0);this.supported=0;
    const parts=prizes[kind].parts;
    this.inverse.copy(body.rotation()).invert();
    const fingers=machine.fingers;
    for(let i=0;i<body.numColliders();i++){
      const part=parts[i],c=body.collider(i);
      machine.world.contactPairsWith(c,other=>{
        const owner=other.parent();
        const steel=owner&&(owner.handle===machine.head.handle||
          owner.handle===fingers[0].body.handle||owner.handle===fingers[1].body.handle);
        machine.world.contactPair(c,other,(manifold,flipped)=>{
          const count=manifold.numContacts();
          if(!count)return;
          this.point.set(0,0,0);
          let total=0,impulse=0,penetration=0;
          for(let index=0;index<count;index++){
            if(manifold.contactDist(index)>.0015)continue;
            const cp=flipped?manifold.localContactPoint2(index):manifold.localContactPoint1(index);
            if(!cp)continue;
            this.point.add(cp);total++;
            impulse+=manifold.contactImpulse(index);
            penetration+=manifold.contactDist(index);
          }
          if(!total)return;
          // All part axes match the sewing pattern. Rapier reports points relative to the part.
          this.point.multiplyScalar(1/(total*scale));
          this.point.x+=part[0]*.001;this.point.y+=part[1]*.001;this.point.z+=part[2]*.001;
          this.inward.copy(manifold.normal()).applyQuaternion(this.inverse).multiplyScalar(flipped?1:-1);
          const force=Math.max(0,impulse*factor);
          const load=clamp(force/(.42+doll.mass*12),0,2.4);
          // The solver contact is on the compressed core. Project the point to the
          // actual support surface, including the small allowed overlap of the solver.
          this.point.addScaledVector(this.inward,-penetration/(scale*total));
          const radius=i===0?.066:i===1?.054:.039;
          const shell=i===0?.006:i===1?.0045:.0035;
          const depth=steel?shell+.0022*load:owner?.004+.0019*load:.004+.0016*load;
          if(steel){
            let slot=0;
            for(let j=1;j<4;j++)if(this.loads[j]<this.loads[slot])slot=j;
            if(force>this.loads[slot]){
              this.loads[slot]=force;
              this.seats[slot].set(this.point.x,this.point.y,this.point.z,i<2?.027:.019);
              this.normals[slot].copy(this.inward);
            }
            if(owner.handle!==machine.head.handle){
              this.support.addScaledVector(this.point,force);
              this.supported+=force;
            }
          }
          this.dent(this.point,this.inward,radius,depth,steel?.42:owner?.29:.36);
        });
      });
    }
    if(this.supported>0)this.support.multiplyScalar(1/this.supported);
    this.solve(elapsed,!this.ready);
    this.ready=true;
  }

  // An isolated specimen in the collection can also be compressed between two hands.
  squeeze(pressed:boolean,dt:number,time:number,kind:Kind) {
    this.clear();
    if(pressed){
      const depth=.020*(.85+.15*Math.min(1,time*2));
      if(kind==='seal'){
        // Cradle the long pillow between a palm and two fingers.
        for(const s of [-1,1])for(const x of [-.042,.025]){
          this.dent(this.point.set(x,.048*s,0),this.normal.set(0,-s,0),.081,depth*.86,.125);
        }
      }else for(const s of [-1,1]){
        const y=kind==='chick'?0:.02;
        this.dent(this.point.set(.062*s,y,.009),this.normal.set(-s,0,0),.078,depth,.13);
        if(kind!=='chick')this.dent(this.point.set(.046*s,-.034,.01),this.normal.set(-s,0,0),.073,depth*.67,.10);
      }
    }
    this.solve(dt);
  }
  // Press in local sewing space. A thumb pushes a small area into the surrounding
  // batting. Releasing it leaves the current field and its spring velocity intact.
  touch(point:T.Vector3,inward:T.Vector3,pressure:number,dt:number) {
    this.clear();
    if(pressure>0) {
      const force=clamp(pressure,0,1);
      this.dent(point,inward,.047+.012*force,.017*force,.43*force);
    }
    this.solve(dt);
  }
  reset(){
    this.clear();this.solve(0,true);
  }
}

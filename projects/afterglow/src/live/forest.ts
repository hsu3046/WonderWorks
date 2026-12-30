// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {circuit, covered, groundAt, meadow, onBridge, roadAt, upland, outlook, bridge, marina, interval, maxOffset} from './lake.ts';
import {center, ground, lap, nativeCenter} from './route.ts';

export type V = [number,number,number];
const up: V = [0,1,0];
const add = (a:V,b:V):V => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul = (a:V,k:number):V => [a[0]*k,a[1]*k,a[2]*k];
const sub = (a:V,b:V) => add(a,mul(b,-1));
const norm = (v:V) => mul(v,1/Math.max(1e-8,Math.hypot(...v)));
const cross = (a:V,b:V):V => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dir = (a:number):V => [Math.cos(a),0,Math.sin(a)];
const point = (x:number,z:number):V => [center(z)+x,ground(x,z),z];
const tau = Math.PI*2;
export const earth=0, asphalt=1, bark=2, pine=3, leaf=4, grass=5, stone=6, steel=7, litter=8, amber=9, lake=10;
export const vertexFloats=13;

export class Mesh {
  vertices: number[] = [];
  indices: number[] = [];
  readonly fine:boolean;
  constructor(fine=false) {this.fine=fine;}
  vertex(p:V,n:V,kind:number,tint:number,u:number,v:number,far=p) {
    this.vertices.push(...p,kind,...n,tint,u,v,...far);
  }
  quad(a:V,b:V,c:V,d:V,kind:number,tint=1,u=0,v=0,s=1,t=1,normals?:V[],far?:V[]) {
    const i=this.vertices.length/vertexFloats;
    const normal=cross(sub(d,a),sub(b,a));
    const n=norm(normal[0]||normal[1]||normal[2]?normal:cross(sub(d,b),sub(c,b)));
    this.vertex(a,normals?.[0]??n,kind,tint,u,v,far?.[0]);
    this.vertex(b,normals?.[1]??n,kind,tint,s,v,far?.[1]);
    this.vertex(c,normals?.[2]??n,kind,tint,s,t,far?.[2]);
    this.vertex(d,normals?.[3]??n,kind,tint,u,t,far?.[3]);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  spray(a:V,b:V,w:V,kind:number,tint:number,farScale=this.fine?0:1) {
    const far=mul(w,farScale);
    this.quad(sub(a,w),add(a,w),add(b,w),sub(b,w),kind,tint,0,0,1,1,undefined,
      [sub(a,far),add(a,far),add(b,far),sub(b,far)]);
  }
  tube(a:V,b:V,r:number,s:number,sides:number,tint:number,kind=bark) {
    const axis=norm(sub(b,a));
    const u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:up)), v=cross(axis,u);
    const radial=(i:number) => add(mul(u,Math.cos(tau*i/sides)),mul(v,Math.sin(tau*i/sides)));
    for(let i=0;i<sides;i++){
      const x=radial(i),y=radial(i+1);
      this.quad(add(a,mul(x,r)),add(a,mul(y,r)),add(b,mul(y,s)),add(b,mul(x,s)),
        kind,tint,i/sides,0,(i+1)/sides,1,[x,y,y,x],this.fine?[a,a,b,b]:undefined);
    }
  }
}
export type Batch = {
  vertices: Float32Array; indices: Uint32Array; instances: Float32Array;
  fine: boolean; far: number; radius: number; casts: boolean;
  tree?: TreeBounds;
  stations?:Float32Array;
  section?:readonly [number,number];
};
type TreeBounds={reach:number;height:number};

// A cylinder around the root encloses every rotation and both width extremes.
// Interpolated foliage stays inside the same cylinder during the transition.
function treeBounds(vertices:Float32Array):TreeBounds{
  let reach=0,height=0;
  for(let i=0;i<vertices.length;i+=vertexFloats){
    for(const offset of [i,i+10]){
      reach=Math.max(reach,Math.hypot(vertices[offset],vertices[offset+2]));
      height=Math.max(height,Math.abs(vertices[offset+1]));
    }
  }
  return {reach,height};
}

// Test only the two side planes. Include camera roll, pitch and subpixel
// jitter so that a canopy is retained even when only its tips are on screen.
export function treeVisibility(cam:number[]){
  const slope=cam[16]+Math.abs(cam[18]);
  const radial=Math.hypot(1,slope);
  const vertical=Math.abs(cam[5])+slope*Math.abs(cam[13]);
  return (bounds:TreeBounds,instances:Float32Array,index:number)=>{
    const i=index*8;
    const x=instances[i]-cam[0],y=instances[i+1]-cam[1],z=instances[i+2]-cam[2];
    const depth=x*cam[12]+y*cam[13]+z*cam[14];
    const side=x*cam[4]+y*cam[5]+z*cam[6];
    const extent=instances[i+3]*(bounds.reach*radial+bounds.height*vertical);
    return Math.abs(side)<=depth*slope+extent+.01;
  };
}
export const detailDistance=(compact:boolean)=>compact?66:96;
export const maskBytes=512*512*2;
// Down to 8×8. At 2×2 the averaged needles fall entirely below the alpha test.
export const maskMipLevels=7;

export function forest(trees:Float32Array,compact=false,lakeside=false) {
  let seed=171;
  const random=(a=0,b=1) => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  };
  const batches:Batch[]=[];
  const instance=(p:V,size:number,tint=1,angle=random(0,tau)) =>
    [...p,size,Math.cos(angle),Math.sin(angle),tint,0];
  const identity=[instance([0,0,0],1,1,0)];
  function batch(mesh:Mesh,items:number[][],far:number,{casts=true,radius=0,transitionEnd=0,tree=false}={}) {
    // Ghost copies at both ends let the main and rear views see across
    // the same boundary. Preserve the same rotations, species and sizes.
    if(!lakeside&&Number.isFinite(far)){
      const copies:number[][]=[];
      for(const item of items){
        const z=item[2];
        if(z<0||z>=lap)continue;
        copies.push(item);
        if(z<276)copies.push([...item.slice(0,2),z+lap,...item.slice(3)]);
        if(z>=lap-120)copies.push([...item.slice(0,2),z-lap,...item.slice(3)]);
      }
      items=copies;
    }
    if(!items.length)return;
    let stations:Float32Array|undefined;
    if(lakeside){
      // Keep distance along the road separate from the 3D position. This
      // lets both cameras cross the northbound seam with one set of trees.
      items.sort((a,b)=>a[8]-b[8]);
      stations=Float32Array.from(items,item=>item[8]);
      items=items.map(item=>item.slice(0,8));
    }else items.sort((a,b)=>a[2]-b[2]);
    const instances=new Float32Array(items.flat());
    // Carry the same taper distance into the loop copies.
    if(transitionEnd)for(let i=7;i<instances.length;i+=8)instances[i]=1/transitionEnd;
    const vertices=new Float32Array(mesh.vertices);
    batches.push({vertices,indices:new Uint32Array(mesh.indices),instances,
      fine:mesh.fine,far,radius,stations,casts:casts&&(!lakeside||!mesh.fine),tree:tree?treeBounds(vertices):undefined});
  }

  if(!lakeside){
    const water=new Mesh();
    water.quad([-1300,-3,-1000],[65,-3,-1000],[65,-3,2100],[-1300,-3,2100],lake);
    batch(water,identity,Infinity,{casts:false});
    const road=new Mesh();
    const widths=[0,3.85,4.2,4.6,5,5.5,6,6.5,7.25,8,9,10,11,12,14,16,19,22,26,32,42,54,66];
    for(let z=-120;z<900;z+=.75){
      for(const side of [-1,1]) for(let i=1;i<widths.length;i++){
        const x=side*widths[i-1],y=side*widths[i];
        const a=point(x,z),b=point(y,z),c=point(y,z+.75),d=point(x,z+.75);
        const n=mul(norm(cross(sub(d,a),sub(b,a))),side);
        road.quad(a,b,c,d,i===1?asphalt:earth,1,x,z,y,z+.75,[n,n,n,n]);
      }
    }
    for(const [start,end] of [[-72,-12],[32,101],[262,366],[423,508],[552,lap-12],[lap+32,lap+101],[lap+262,900]]){
      for(let z=start;z<end;z++){
        const a=point(-4.37,z),b=point(-4.37,z+1);
        if(z%4===0){
          road.tube(add(a,[0,-.18,0]),add(a,[0,.74,0]),.089,.089,6,.53,steel);
          road.quad(add(a,[0,.55,0]),add(a,[.115,.55,0]),add(a,[.115,.63,0]),add(a,[0,.63,0]),amber);
        }
        const edge=(j:number):V=>[.103+.039*Math.cos(j*Math.PI/2),.49+.286*j/8,0];
        for(let j=0;j<8;j++){
          const u=edge(j),v=edge(j+1);
          road.quad(add(a,u),add(a,v),add(b,v),add(b,u),steel);
        }
      }
    }
    batch(road,identity,Infinity);
  }

  // Keep one trunk and the outer sprays of every branch at all distances.
  // Fine twigs taper to their centre lines before their batch is culled.
  const transition=detailDistance(compact);
  const groups=Array.from({length:12},()=>[] as number[][]);
  if(lakeside){
    for(let s=0;s<circuit;s+=.72){
      const p=roadAt(s);
      const field=meadow(s),ridge=upland(s),open=outlook(s);
      const grove=interval(s,410,675)+interval(s,2700,2890);
      const shore=interval(s,22,66,18)+interval(s,390,440)+interval(s,525,649)+
        interval(s,1280,1430)+interval(s,2220,2320)+interval(s,2680,2860);
      for(const side of [-1,1]){
        if(Math.abs(s-bridge)<76||covered(s)&&side<0)continue;
        const density=side>0?1-.84*field:Math.max(shore,ridge);
        for(let j=0;j<(side>0||ridge>.3?2:1);j++){
          if(random()>density*(.54+.2*Math.sin(p.x*.12+p.z*.16)))continue;
          const extent=side>0?39:ridge>0?27:9.2;
          const x=side*random(5.85+(covered(s)?2:field*10),Math.min(extent,maxOffset(p,side)));
          const root=groundAt(p,x,s);
          if(root[1]<-2.65||side<0&&(open>.44||Math.abs(s-marina)<66))continue;
          const gold=random()<.18+.68*grove+.32*field;
          const height=random(8,21)*(gold?.82:1);
          groups[(gold?6:0)+Math.floor(random(0,6))].push(
            [...instance(add(root,[0,-.4,0]),height,random(.76,1.23)),s]);
        }
      }
    }
  }else for(let i=0;i<trees.length;i+=4){
    const height=trees[i+3], deciduous=height<0;
    const z=trees[i+2],offset=trees[i]-nativeCenter(z);
    groups[(deciduous?6:0)+Math.floor(random(0,6))].push(
      instance([center(z)+offset,ground(offset,z)-.4,z],Math.abs(height),random(.76,1.23)));
  }
  groups.forEach((items,index)=>{
    const gold=index>=6;
    const crown=gold?random(.27,.52):random(.28,.67);
    const lean=mul(dir(random(0,tau)),random(.025,.095));
    const trunk=(u:number)=>add(mul(up,u),mul(lean,u*(1.55-u)));
    const r=random(.007,.013);
    const branches=new Mesh(true), detail=new Mesh(true), canopy=new Mesh();
    for(let j=0;j<5;j++){
      const f=j*.2;
      canopy.tube(trunk(f),trunk(f+.2),r*(j===0?1.55:1-f),r*(.8-f),9,gold?1.22:.74);
    }
    for(let j=0;j<13;j++){
      const a=trunk(random(.09,crown));
      branches.tube(a,add(a,add(mul(dir(j*2.4),random(.01,.04)),mul(up,random(-.015,.015)))),.0013,0,3,.48);
    }
    const count=gold?37:73;
    for(let j=0;j<count;j++){
      const f=(j+random())/count,a=trunk(crown+(1-crown)*f);
      const d=dir(j*2.39996+random(-.33,.33)),w=cross(d,up);
      const size=(gold?.24:.175)*random(.48,1.3)*Math.sqrt(1.04-f);
      const bend=add(a,mul(add(mul(d,.54),mul(up,gold?.46:random(-.27,.13))),size));
      const tip=add(bend,mul(add(mul(d,.49),mul(up,gold?.51:random(-.04,.31))),size));
      branches.tube(a,bend,.0016,.0007,3,.55);
      branches.tube(bend,tip,.0007,0,3,.5);
      if(gold){
        for(let k=0;k<11;k++){
          const p=add(bend,mul(sub(tip,bend),random()));
          const q=add(p,mul(add(mul(dir(random(0,tau)),random(.15,.68)),mul(up,random(-.21,.47))),size));
          const axis=dir(random(0,tau)),across=cross(axis,up),radius=random(.029,.062);
          const hue=random(.57,1.55);
          branches.spray(p,q,mul(across,.001),bark,.5);
          canopy.spray(q,add(q,mul(add(up,mul(axis,.64)),radius)),mul(across,radius*.86),leaf,hue,1.35);
          detail.spray(q,add(q,mul(across,radius)),mul(add(axis,up),radius*.56),leaf,hue);
        }
      }else{
        const tint=random(.43,1.1);
        canopy.spray(a,tip,mul(w,size*.24),pine,tint,1.32);
        canopy.spray(a,tip,mul(up,size*.15),pine,tint,1.32);
        for(let k=0;k<6;k++){
          const base=add(a,mul(sub(bend,a),Math.floor(k/2)*.43));
          const end=add(base,mul(add(add(mul(d,random(.29,.59)),mul(w,(k%2?1:-1)*random(.21,.54))),mul(up,random(-.36,.13))),size));
          const spread=mul(add(mul(w,.1),mul(up,random(.045,.128))),size);
          const tone=tint*random(.7,1.3);
          if(k>=4)canopy.spray(base,end,spread,pine,tone,1.15);
          else detail.spray(base,end,spread,pine,tone);
        }
      }
    }
    const tree={radius:12,transitionEnd:transition,tree:true};
    batch(canopy,items,231,tree);
    batch(detail,items,transition,tree);
    // Subpixel bark twigs can taper sooner than the leaves they support.
    batch(branches,items,transition/2,{...tree,transitionEnd:transition/2});
  });

  const boulders=Array.from({length:6},()=>[] as number[][]);
  const tufts:number[][]=[],bushes:number[][]=[],fall:number[][]=[];
  if(lakeside){
    for(let s=0;s<circuit;s+=.87){
      if(onBridge(s)||covered(s))continue;
      const p=roadAt(s),field=meadow(s);
      for(const side of [-1,1]){
        const plant=(x:number,size:number,tint:number,base=0)=>{
          const pos=groundAt(p,side*x,s);
          return [...instance(add(pos,[0,base,0]),size,tint),s];
        };
        for(let i=0;i<2;i++){
          const r=side>0&&!i?random(.52,2.31)*(1-.92*field):random(.055,.54);
          boulders[Math.floor(random(0,6))].push(plant(random(4.32+r*1.69,side>0?12:9),r,random(.46,1.29),-r*.15));
        }
        for(let i=0;i<10;i++){
          const x=random(4.03,9+field*7);
          tufts.push(plant(x,random(.26,.62)*Math.min(1,x-3.7),random(.38,1.2),-.065));
        }
        bushes.push(plant(random(4.95,10),random(.31,1.29),random(.24,.9)));
        fall.push(plant(random(3.45,3.9),1,1));
      }
    }
  }else for(let z=-110;z<850;z++){
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const r=side>0&&i===0?random(.52,2.31):random(.055,.54);
        const x=side*random(4.2+r*1.69,side>0?12:9);
        const p=point(x,z+random());
        boulders[Math.floor(random(0,6))].push(instance(add(p,[0,-r*.15,0]),r,random(.46,1.29)));
      }
      for(let i=0;i<14;i++){
        const x=random(4,9);
        tufts.push(instance(add(point(x*side,z+random()),[0,-.065,0]),random(.25,.59)*Math.min(1,x-3.7),random(.38,1.2)));
      }
      bushes.push(instance(point(side*random(4.9,10),z+random()),random(.31,1.29),random(.24,.9)));
      fall.push(instance(point(side*random(3.45,3.9),z+.5),1));
    }
  }
  for(const items of boulders){
    const mesh=new Mesh();
    const ring:V[][]=[];
    // Intersect a weathered outcrop with tilted fracture planes. The fanned
    // cap closes the crown even when the driver looks down at smaller stones.
    const sides=14,levels=7;
    const height=random(.69,1.21),width=random(.84,1.16),lean=random(-.29,.29);
    const plane=random(.54,.86),tilt=random(-.55,.55);
    const shape=Array.from({length:sides},()=>random(.83,1.13));
    for(let i=0;i<levels;i++){
      const a=-.76+i*.35;
      ring.push(shape.map((r,j):V=>{
        const radius=Math.cos(a)*r*random(.91,1.09);
        const [x,,z]=mul(dir(j*tau/sides+.08*i),radius);
        const y=Math.min(Math.sin(a),plane+tilt*z+.19*x)+random(-.036,.036);
        return [width*x+lean*y,height*y,Math.min(z,.77-.21*x)];
      }));
    }
    for(let i=0;i<levels-1;i++)for(let j=0;j<sides;j++){
      const k=(j+1)%sides;
      const a=ring[i][j],b=ring[i+1][j],c=ring[i+1][k],d=ring[i][k];
      const n=norm(cross(sub(c,a),sub(d,b)));
      mesh.quad(a,b,c,d,stone,1,0,0,1,1,[a,b,c,d].map(q=>norm(add(q,mul(n,1.14)))));
    }
    const top=mesh.vertices.length/vertexFloats;
    mesh.vertex([lean*plane,height*plane,0],up,stone,1,0,0);
    for(const p of ring[levels-1])mesh.vertex(p,up,stone,1,0,0);
    for(let j=0;j<sides;j++){
      mesh.indices.push(top,top+1+j,top+1+(j+1)%sides);
    }
    batch(mesh,items,144,{radius:5});
  }
  const blades=new Mesh(),bush=new Mesh(),leaves=new Mesh();
  for(let j=0;j<43;j++){
    const d=dir(random(0,tau)),p=mul(d,random(0,.81)),w=mul(cross(up,d),random(.012,.055));
    const i=blades.vertices.length/vertexFloats,tone=random(.34,1.24);
    blades.vertex(sub(p,w),up,grass,tone,0,0);
    blades.vertex(add(p,w),up,grass,tone,1,0);
    blades.vertex(add(p,add(mul(up,random(.29,1)),mul(d,random(.1,.68)))),up,grass,tone,.5,1);
    blades.indices.push(i,i+1,i+2);
    if(j<14){
      bush.spray([0,0,0],add(mul(d,random(.26,.8)),mul(up,random(.35,1))),mul(cross(d,up),.33),leaf,random(.54,1.25),0);
      const q=add(mul(d,random(.1,.46)),[0,.016,0]);
      leaves.spray(q,add(q,mul(d,.066)),mul(cross(d,up),.026),litter,random(.34,1.18));
    }
  }
  batch(blades,tufts,39,{casts:false});
  batch(bush,bushes,87,{transitionEnd:87,casts:!lakeside});
  batch(leaves,fall,32,{casts:false});
  return batches;
}

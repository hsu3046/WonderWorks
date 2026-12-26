// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
// Low, old boughs double as a habitat. The top of each perch passes through the
// corresponding foot sockets in habitat.ts. Bring a cut end out beyond the claws.
import {Batch,V,offset,polar,spline} from './model';
import {ground,mix,random,TAU,verge,type Random} from './land';
import {shelters,sideTwig,upperTwig,type Eyrie,wildlifeSpace} from './habitat';
import type {Sprays} from './sprays';
import type {Rime} from './rime';

const foliage=(sprays:Sprays,rng:Random,p:V,a:number,d:number,dy:number)=>{
  const tip=offset(p,a,d,dy),side=polar(a+Math.PI/2,d*.74,d*rng(-.19,.19));
  sprays.add(p,tip,side,d*.17,d*.54,.85,rng(.67,1),rng(),Math.round(rng()));
  for(let j=0;j<8;j++){
    const t=(j+.4)/8,stem=p.clone().lerp(tip,t);
    stem.y+=d*.68*t*(1-t);
    const f=a+(j%2?1:-1)*(.68+rng(-.22,.33)),l=d*(1-.57*t)*rng(.24,.58);
    sprays.add(stem,offset(stem,f,l,-l*rng(.24,1.22)),polar(f+Math.PI/2,l*.76,l*rng(-.4,.4)),l*.11,l*.27,.84,rng(.42,.97),rng(),j%2);
  }
};
function fork(wood:Batch,sprays:Sprays,rime:Rime,rng:Random,{trunk,p,radius:r,s}:Eyrie){
  const start=trunk.clone();
  start.y=p.y+.47;
  const pivot=p.clone();pivot.y-=r*.92;
  const path=spline([start,start.clone().lerp(pivot,.32).add(new V(0,-.39,-.23)),
    pivot.clone().add(new V(s*.65,-.062,.012)),pivot,
    pivot.clone().add(new V(-s*.37,.008,.031)),
    pivot.clone().add(new V(-s*.66,.099,-.028)),pivot.clone().add(new V(-s*.92,.21,-.29))],24);
  wood.tube(path,(t,a)=>r*(1.92-1.6*t+.06*Math.sin(a*6))*(1-.9*t**8),[1,1,0],14,1,.81);
  // A ridge of snow breaks round each perch. Keep its crest below the talons.
  for(let i=1;i<23;i++){
    const t=i/24,scale=r*(1.92-1.6*t)*(1-.9*t**8);
    const u=path[i].clone().add(new V(0,scale*.94,0));
    if(Math.hypot(u.x-p.x,u.z-p.z)<.27)continue;
    wood.ellipsoid(u,new V(scale*1.38,scale*.49,scale*.72),[1,1,1],9,6);
  }
  const twig=sideTwig({trunk,p,radius:r,s});
  const stem=twig.clone().add(new V(0,-.034,0));
  wood.branch(spline([path[7],path[7].clone().add(new V(.116*s,.04,.32)),stem,
    stem.clone().add(new V(-.29*s,.018,.023)),stem.clone().add(new V(-.52*s,.19,-.16))],14),
    .064,.011,[.92,1,0],7);
  const upper=upperTwig({trunk,p,radius:r,s}).add(new V(0,-.037,0));
  wood.branch(spline([path[5],upper.clone().add(new V(s*.38,-.074,-.085)),upper,
    upper.clone().add(new V(-s*.36,.029,-.02)),upper.clone().add(new V(-s*.72,-.004,-.13)),
    upper.clone().add(new V(-s*.96,.12,-.26))],11),
    .079,.009,[.96,1,0],7);
  for(const i of [6,9,20]){
    const v=path[i],a=rng(2.7,3.49)*s;
    const tip=offset(v,a,rng(.37,.81),rng(.09,.53));
    wood.branch([v,v.clone().lerp(tip,.5).add(new V(.02,-.07,0)),tip],.047,.009,[1,1,0],7);
    wood.branch([tip,offset(tip,a+.8,.13,.127)],.012,.001,[1,1,0]);
    if(i<15)foliage(sprays,rng,tip,a,.73,-.28);
  }
  for(const i of [6,13,18])rime.tuft(path[i],rng(.28,.5),i===6);
  foliage(sprays,rng,path[23],s*3.09,.59,-.29);
}
// [x,z,height,base radius]. The trunks eclipse successively smaller wedges of the crown
// while approaching the river. Gaps between trunks remain open at head height.
export const veil=[
  [26.38,214.35,61,1.61],[20.42,221.1,58,1.43],[16.29,214.28,47,1.32],
  [20.14,200.33,55,1.24],[15.97,194.7,46,1.49],[12.56,188.2,43,.98],
  [11.91,210.5,51,1.44],[7.95,205.91,42,.85],[4.36,194.2,32,.71],
  [22.34,228.66,55,1.6],[33.18,226.12,53,1.18],[34.48,207,67,1.86],
  [31.44,196.14,63,1.71],[26.6,189.94,49,1.37],[21.89,181.9,43,.92],
] as const;
export function nursery(wood:Batch,sprays:Sprays,rime:Rime){
  const rng=random(20351);
  const plant=(x:number,z:number,h:number,r:number)=>{
    const y=ground(x,z),a=rng(0,TAU);
    const stem=(t:number)=>new V(x+r*.54*Math.sin(t*9+a)*t,y-1+h*t,z+r*1.4*Math.sin(t*5)*t);
    wood.tube(Array.from({length:24},(_,k)=>stem(k/23)),(t,b)=>
      r*(1+.058*Math.sin(9*b+t*14)+.08*Math.cos(5*b-t*17))*(.79*(1-t)+.64*Math.exp(-31*t)+.013),
      [1.03,.91,0],r>.8?21:13,Math.ceil(r*2.27),.32);
    for(let j=0;j<7;j++){
      const az=a+TAU*(j+rng(-.3,.3))/7,d=r*rng(2.4,4.8);
      const first=new V(x,y,z);
      const end=offset(first,az,d);
      end.y=ground(end.x,end.z)-.19;
      const elbow=offset(first,az-.22,d*.53);
      elbow.y=ground(elbow.x,elbow.z)+.14;
      const roots=spline([stem(1.99*r/h),offset(first,az,r*.97,.2*r),elbow,end],10);
      for(const p of roots)if(verge(p.x,p.z)<1.81||wildlifeSpace(p.x,p.z,.28))p.y=Math.min(ground(p.x,p.z)-.47*r,p.y);
      wood.tube(roots,t=>r*(.38-.36*t),[.98,1,0],8,1,.45);
    }
    for(let tier=0;tier<15;tier++){
      const f=(tier+.2)/15,t=mix(.17,.99,f),az=a+tier*2.4;
      const length=(h*.078+.86)*(1-f)**.72+.21;
      for(let j=0;j<5;j++){
        const angle=az+j*1.26+rng(-.15,.15);
        const p=stem(t+rng(-.01,.02)),l=length*rng(.73,1.29),dy=l*rng(-.49,.11);
        if(tier<4&&p.y+dy-1.26<y+3&&verge(offset(p,angle,l).x,offset(p,angle,l).z)<2.6)continue;
        if(tier<6)wood.branch([p,offset(p,angle,l*.52,l*.18+dy*.52),offset(p,angle,l,dy)],r*.12,.024,[.98,.91,0],6);
        foliage(sprays,rng,p,angle,l,dy);
      }
    }
  };
  for(const [x,z,h,r] of veil)plant(x,z,h,r);
  for(const [i,perch] of shelters.entries()){
    const {trunk:p}=perch;
    const h=[53,35,21,28,25,17,29,32,14,14][i];
    plant(p.x,p.z,h,h*.019);
    fork(wood,sprays,rime,rng,perch);
  }
}

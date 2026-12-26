// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {type Scene} from 'three';
import {random,TAU,crown,ground,TOP} from './land';
import {V,offset,polar,type Uniforms} from './model';
import {glacier, Glow,honey,mint,pearl} from './weather';
import type {Grove} from './forest';

export function congregation(scene:Scene,uniforms:Uniforms,grove:Grove){
  const rng=random(518);
  const light=new Glow();
  // Fireflies prefer the hanging ends of the branchlets, leaving the trunk nearly dark.
  for(const limb of grove.layers.flat()){
    const {a,anchor:p,size}=limb;
    const palette=rng()>.86?glacier:rng()>.67?pearl:honey;
    for(let n=0;n<12;n++){
      const q=offset(p,a+rng(-1.9,1.9),size*rng(-.1,.18),rng(-2.1,1.2));
      light.add(q,rng(1.4,5.5),n%3?palette:honey,rng(2.3,9.3),rng(.08,.61));
    }
    light.add(p,rng(6,14),palette,rng(2.6,5.3),.08);
  }
  // Broken arcs between neighbouring roosts. The swarms drift in depth and never form wire.
  for(let j=0;j<53;j++){
    const a=j*TAU/7;
    const y=19+j*2.46;
    const gap=rng(.65,1.34);
    const r=crown(y);
    const count=Math.ceil(r*gap*1.74);
    const dip=rng(1,5), hue=rng()<.85?honey:pearl;
    for(let n=0;n<count;n++){
      const t=n/count, theta=a+gap*t;
      const he=y+t*2.46-dip*Math.sin(t*Math.PI)+rng(-.96,.96);
      const p=polar(theta,crown(he)*1.02+Math.sin(t*3.14)*1.2+rng(-1.35,1.37),he);
      light.add(p,rng(1.3,4.9),hue,rng(2.,8.8),rng(.09,.6));
    }
  }
  for(let j=0;j<930;j++){
    const a=rng(0,TAU), y=rng(12,149);
    const p=polar(a,crown(y)+rng(-.5,13),y);
    light.add(p,rng(1.2,4.4),j%9===0?glacier:pearl,rng(1.2,5.3),rng(.37,2.1));
  }
  for(let j=0;j<470;j++){
    const z=rng(1,190), x=rng(-36,36);
    const y=Math.max(.5,ground(x,z))+rng(1,11);
    light.add(new V(x,y,z),rng(.34,1.9),j%5===0?mint:honey,rng(1.5,4),rng(.24,1.3));
  }
  // Snow reflects the life inside the crown. Pools of sap draw fireflies towards
  // the sheltered forks. Broken strand lengths and free drift keep them organic.
  for(const [i,points] of grove.inside.entries()){
    for(let j=0;j<5;j++){
      const a=points[j],b=points[j+1];
      const count=Math.ceil(a.distanceTo(b)*rng(1.5,3.3)),size=.48+.010*a.y;
      const dip=rng(.31,2.16);
      const palette=(i+j*3)%8===1?glacier:(i+j)%3?pearl:honey;
      for(let k=0;k<count;k++){
        const f=k/count;
        const p=a.clone().lerp(b,f);
        p.y-=.31+dip*Math.sin(f*Math.PI)+rng(-.27,.38);
        const q=offset(p,rng(0,TAU),rng(.05,.58));
        light.add(q,size*rng(.81,3.6),palette,rng(2.76,7.5),rng(.04,.36));
      }
    }
  }
  for(let i=0;i<492;i++){
    const s=rng(),y=9+137*s,a=s*23.4+(i%2===0?0:Math.PI)+rng(-.7,.7);
    const r=rng(3.5,7.6)*(1-.65*s);
    const p=offset(new V(1.8*(1-s),y,13-11.45*s),a,r);
    light.add(p,rng(.52,2.24)*(.72+s),i%6===0?glacier:pearl,rng(1.68,5.65),rng(.23,.95));
  }
  // Short groups of warm insects settle around the new forks over the
  // walker. Leave gaps between them so the immense depth remains legible.
  const flock=random(16031);
  for(const [i,points] of grove.eaves.entries()){
    for(let j=0;j<5;j++){
      if(flock()<.28)continue;
      const seed=points[j].clone().lerp(points[j+1],flock());
      const large=seed.y>46;
      const hue=(i*3+j)%6===1?glacier:j%2===0?pearl:honey;
      const n=flock(5,17);
      for(let k=0;k<n;k++){
        const p=offset(seed,flock(0,TAU),flock(.11,1.73),flock(-2.61,-.074));
        light.add(p,flock(.45,large?3.75:1.94),hue,flock(2,7.8),flock(.09,.64));
      }
    }
  }
  const heart=new V(0,TOP,0);
  light.add(heart,37,pearl,7.4,-1);
  light.add(heart,66,honey,1.65,-1);
  light.build(scene,uniforms,'The midwinter gathering');
  return light.count;
}

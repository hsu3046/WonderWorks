// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import type {Contact,Kind} from './objects.ts';

// The local volume is independent of the ephemeris. Rendering and the swept
// collision test both use these same km positions and the same compressed pace.
// A turn, sideways slide or reversal never re-seeds the view.
export type Flyby=Contact&{
  flyby:true, point:V, variant:number, phase:number, tumble:number, rank:number,
  opacity:number, tint:number, drift?:V
};
const cellSize=.137, radius=cellSize*4, half=4;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
function ease(a:number,b:number,x:number){
  const t=clamp((x-a)/(b-a));return t*t*(3-2*t);
}
const variants:Kind[]=['sat','stage','panel','foil','debris','debris','debris','sat','sat','panel'];
const names=['통신위성','상단 로켓','태양 전지판','단열재','덮개 파편','장비 파편','결합 링','통신위성','소형 위성','손상된 패널'];
const sizes=[.0095,.006,.003,.0009,.0018,.0015,.0027,.0074,.0017,.0025];

function seedCell(x:number,y:number,z:number){
  // Add before mixing. An XOR of signed axis products aliases quadrants
  // such as (-x,-y,z) and (x,y,z), which duplicates entire rock groups.
  let h=(Math.imul(x,73856093)+Math.imul(y,19349663)+Math.imul(z,83492791)+0x5f3156c1)|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return (h^(h>>>16))>>>0;
}
function populate(x:number,y:number,z:number):Flyby[]{
  const seed=seedCell(x,y,z);
  let state=seed;
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const make=(variant:number,point:V,r:number,rank:number,n:number):Flyby=>{
    const rock=variant<0;
    return {
      kind:rock?'rock':variants[variant],id:-10000-seed*8-n,flyby:true,
      name:(rock?(r>.013?'소행성 조각':'암석 파편'):names[variant])+' '+((seed%900)+100+n),
      r,point,p:new V(),rank,opacity:0,variant,phase:random()*6.28,
      drift:rock?undefined:new V(Math.cos(seed),Math.sin(seed*4),Math.sin(seed)).multiplyScalar(.0054),
      tumble:(random()-.5)*(rock?.23:.7),tint:random()
    };
  };
  const loc=()=>new V(x+.05+.9*random(),y+.05+.9*random(),z+.05+.9*random()).multiplyScalar(cellSize);
  const rank=random(),point=loc(),shape=-(1+Math.floor(random()*11));
  const r=.0007+random()**3*(random()<.1?.036:.018);
  const items=[make(shape,point,r,rank,0)];
  // Larger parent fragments can be accompanied by a loose trail of chips.
  if(r>.011&&random()>.39){
    const axis=new V(random()-.5,random()-.5,random()-.5).normalize();
    const count=1+Math.floor(random()*4);
    for(let j=1;j<=count;j++){
      const p=point.clone().addScaledVector(axis,r*(1.4+j*.72));
      p.add(new V(random()-.5,random()-.5,random()-.5).multiplyScalar(r*1.75));
      items.push(make(-1-Math.floor(random()*11),p,r*(.045+random()*.15),rank,j));
    }
  }
  const u=random();
  const model=u<.035?0:u<.085?1:u<.15?7:u<.21?8:[2,3,4,5,6,9][Math.floor(random()*6)];
  items.push(make(model,loc(),sizes[model]*(.7+random()*.6),random(),6));
  return items;
}

// Keep slow inspection at 1:1. Compress high speeds and accelerated simulation
// time in the illustrative volume only. Interplanetary navigation stays in km/s.
export function apparentSpeed(speed:number,scale:number){
  if(speed<=.022)return speed;
  return .022+.017*Math.log1p((speed-.022)/.017)+.017*Math.log(Math.max(1,scale));
}
export function environment(solarAU:number,heightAU:number,altitude:number){
  const belt=ease(1.9,2.28,solarAU)*(1-ease(3.12,3.57,solarAU))*(1-ease(.12,.42,Math.abs(heightAU)));
  const orbit=(1-ease(1750,43000,altitude))*(.56+.44*(1-ease(1300,4200,altitude)));
  return {belt,orbit};
}

export class Passage {
  enabled=true;
  drill?:Flyby;
  center=new V();
  flow=new V();
  visible:Flyby[]=[];
  seconds=0;
  intensity=0;
  strength=0;
  belt=0;
  orbit=0;
  private distance=0;
  private cells=new Map<string,Flyby[]>();
  private lastKey='';
  private delta=new V();
  private clearVolume(){
    this.center.setScalar(0);this.flow.setScalar(0);
    this.distance=this.seconds=this.intensity=this.strength=0;
    this.cells.clear();this.lastKey='';this.visible.length=0;
  }
  reset(){this.clearVolume();this.belt=this.orbit=0;this.drill=undefined}
  training(eye:V,forward:V,right:V,up:V){
    this.reset();
    // An inertially drifting panel, timed to cross a ship at 18 m/s in five
    // seconds. It keeps its course even when the pilot brakes or turns.
    const point=forward.clone().multiplyScalar(.281).addScaledVector(right,.083).addScaledVector(up,.017);
    const drift=forward.clone().multiplyScalar(-.0385).addScaledVector(right,-.0166).addScaledVector(up,-.0034);
    const panel:Flyby={id:-9998,name:'훈련용 패널',kind:'panel',r:.0058,variant:9,
      point,p:point.clone().add(eye),drift,flyby:true,tumble:.32,rank:0,opacity:1,tint:.8,phase:1.7};
    this.drill=panel;this.visible.push(panel);
    return panel;
  }
  relative(c:Flyby,time:number,out:V){
    out.subVectors(c.point,this.center);
    // Confine ambient drift to the cell neighbourhood. A practice fragment
    // instead follows its stated constant relative velocity until it passes.
    if(c.drift)out.addScaledVector(c.drift,c===this.drill?time:4*Math.sin(time/4+c.phase));
    return out;
  }
  private gather(){
    const {x,y,z}=this.center;
    const ix=Math.floor(x/cellSize),iy=Math.floor(y/cellSize),iz=Math.floor(z/cellSize);
    const key=ix+','+iy+','+iz;
    if(key===this.lastKey)return;
    this.lastKey=key;
    const cells=new Map<string,Flyby[]>();
    for(let a=ix-half;a<=ix+half;a++)for(let b=iy-half;b<=iy+half;b++)for(let c=iz-half;c<=iz+half;c++){
      const id=a+','+b+','+c;
      cells.set(id,this.cells.get(id)??populate(a,b,c));
    }
    this.cells=cells;
  }
  advance(dt:number,eye:V,direction:V,speed:number,scale:number,region:ReturnType<typeof environment>,
    available:boolean,selected?:Contact,inspecting=false){
    if(!this.enabled&&!this.drill){if(this.distance||this.strength)this.reset();return}
    if(dt>0){
      const pace=inspecting?speed*scale:apparentSpeed(speed,scale);
      this.flow.copy(direction).multiplyScalar(pace);
      this.center.addScaledVector(this.flow,dt);
      this.seconds+=dt;this.distance+=pace*dt;
      const w=this.seconds===dt?1:1-Math.exp(-dt*5);
      this.orbit+=(region.orbit-this.orbit)*w;
      this.belt+=(region.belt-this.belt)*w;
      // Fade the lens and dust with the debris field before atmospheric
      // flight, instead of snapping the field of view at the clear cutoff.
      const power=available?clamp(Math.sqrt(pace/.42)):0;
      this.intensity+=(power-this.intensity)*(1-Math.exp(-dt*4.2));
      const visibility=available?ease(.009,.115,this.distance):0;
      this.strength+=(visibility-this.strength)*(1-Math.exp(-dt*(available?7:4)));
      if(!available&&this.strength<.001){this.strength=0;this.distance=0}
    }
    this.visible.length=0;
    if(this.drill){
      const c=this.drill;
      this.relative(c,this.seconds,this.delta);
      c.p.copy(eye).add(this.delta);
      if(this.seconds<8){this.visible.push(c);return}
      this.reset();return;
    }
    if(this.strength<.001&&!selected?.flyby)return;
    this.gather();
    for(const sector of this.cells.values()){
      for(const c of sector){
        const held=c===selected;
        this.relative(c,this.seconds,this.delta);
        const d2=this.delta.lengthSq();
        if(d2>radius*radius)continue;
        const rock=c.kind==='rock';
        const d=Math.sqrt(d2);
        const fade=1-ease(.335,radius,d);
        const channel=rock?1-this.orbit:this.orbit;
        const density=rock?.43+.46*this.belt:.49;
        const weight=channel*(1-ease(density-.12,density+.05,c.rank));
        // Keep a picked object available through a change of region and braking.
        c.opacity=held?1:this.strength*fade*weight;
        if(c.opacity<.02||d<.00001)continue;
        c.p.copy(eye).add(this.delta);
        this.visible.push(c);
      }
    }
  }
}

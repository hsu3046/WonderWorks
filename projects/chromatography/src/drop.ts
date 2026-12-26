// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {random} from './brush.ts';
import type {Dab,StrokeMark} from './engine.ts';
import type {Formula} from './mix.ts';

// Travel and inertial spreading use real seconds. Only evaporation runs
// on the review clock. The landing point is fixed at the instant of release.
export const flight=.3125;
export const fallHeight=112;
const fronts=[.26,.57,.76,.89,.965,1];
const interval=1/32;
export class Drop {
  readonly mark:StrokeMark;
  readonly ink:Formula;
  readonly start:number;
  private readonly stages:Dab[][];
  private index=0;
  get landed(){return this.index>0}
  get complete(){return this.index===fronts.length}
  constructor(mark:StrokeMark,ink:Formula,time:number){
    this.mark=mark;this.ink=ink;this.start=time;
    const [x,y,r,,dye,water,,,,,seed,,dilute]=mark;
    const rnd=random(Math.round(85971*seed));
    const satellites:Dab[][]=fronts.map(()=>[]);
    let lost=0;
    // The smallest drops stay intact. Larger ones throw a few unequal,
    // tapering flecks beyond the rim, directed by the impact, not the drag.
    const count=Math.floor((.65+1.2*rnd())*r/13);
    for(let i=0;i<count;i++){
      const angle=rnd()*Math.PI*2,travel=1.07+.46*rnd();
      const size=Math.max(.85,r*(.017+.055*rnd()**2)),long=1.06+.72*rnd();
      const a=x+r*travel*Math.cos(angle),b=y+r*travel*Math.sin(angle);
      if(a<0||a>=1200||b<0||b>=900)continue;
      const portion=.42+.39*rnd();
      lost+=portion*long*size*size/(r*r);
      satellites[3+Math.floor(rnd()*3)].push(
        [a,b,size,angle,dye*portion,water*portion,long,2,0,0,seed+2*i,6,dilute]);
    }
    const retained=Math.max(.87,1-lost);
    // Successive annuli integrate to one footprint. Saving the landed
    // marks makes a replay deterministic, without replaying a flying cursor.
    this.stages=fronts.map((outer,i)=>{
      const landing:StrokeMark=[...mark];
      landing[4]*=retained;landing[5]*=retained;
      const inner=i===0?0:fronts[i-1];
      return [[...landing,inner,outer],...satellites[i]];
    });
  }
  // Undo can snapshot the outcome of an earlier click while it is still
  // airborne. Reading this list must never advance the live fall.
  remaining():Dab[]{return this.stages.slice(this.index).flat();}
  take(now:number):Dab[]{
    const out:Dab[]=[];
    while(!this.complete&&now-this.start>=flight+this.index*interval){
      out.push(...this.stages[this.index++]);
    }
    return out;
  }
}

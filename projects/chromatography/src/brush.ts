// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import type {Dab,StrokeMark} from './engine.ts';
import type {Formula} from './mix.ts';

export type Tool='nib'|'brush'|'drop'|'water';
export const tools:Tool[]=['nib','brush','drop','water'];
export const nibs=['EF','F','M','B','Flex'] as const;
export const nibNames=['Extra fine','Fine','Medium','Broad','Flexible'] as const;
export type Point={x:number;y:number;p:number;t:number;tiltX?:number;tiltY?:number};
export type Setup={tool:Tool;size:number;flow:number;dilute:number;nib:number};
export function random(seed:number){
  let s=seed>>>0;
  return ()=>{
    s=(Math.imul(s,1664525)+1013904223)>>>0;
    return s/4294967296;
  };
}
export const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
// A single width scale spans the five nib marks. Between marks the two
// adjacent contact shapes blend, so crossing a label never jumps in size.
const radii=[1.36,2.1,3.45,5.65,6.1];
const feeds=[.72,.87,1,1.12,1.27];
function between(values:readonly number[],at:number){
  const i=Math.floor(at);
  return i===at?values[i]:values[i]+(values[i+1]-values[i])*(at-i);
}
export const penStep=.25;
export const nibStop=(grade:number)=>10+20*grade;
export function penAt(value:number){
  const nib=clamp((value-10)/20,0,4);
  // Preserve every reference nib at its nominal width. From B to Flex
  // the tines open under load more than the neutral tip widens. Reserve
  // the ends beyond the five marks for very fine and oversized strokes.
  const size=value<10?5+4.3*value:48+Math.max(0,value-90)*8.2;
  return {nib,size};
}
export function tip({tool,nib,size}:Setup){
  return tool==='nib'?between(radii,nib)*(.52+size/100):size;
}
// Old drafts stored an independent width multiplier and grade. Keep
// the selected grade and find the nearest available tip within its band.
export function legacyPenPosition(grade:number,multiplier:number){
  const radius=radii[grade]*(.52+multiplier/100);
  let closest=nibStop(grade),error=Infinity;
  for(let n=grade*20;n<=(grade===4?100:grade*20+20-penStep);n+=penStep){
    const {nib,size}=penAt(n);
    const delta=Math.abs(between(radii,nib)*(.52+size/100)-radius);
    if(delta<error){closest=n;error=delta}
  }
  return closest;
}
// Interpolate irregularly loaded patches of the brush, in distance travelled.
// A fresh stroke gets its own profile even for consecutive pointer IDs.
function charge(t:number,seed:number){
  const at=(k:number)=>{
    let n=Math.imul(k^seed,0x7feb352d);
    n=Math.imul(n^(n>>>16),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296-.5;
  };
  const i=Math.floor(t),f=t-i;
  return at(i)+(at(i+1)-at(i))*f*f*(3-2*f);
}
// A pointed nib has an elliptical contact patch. Its narrow axis is
// usually close to the downstroke. A broad tip is flatter, while a flex
// nib also opens its tines under load. These are fitted drawing parameters.
const nibsByShape=[
  // aspect, speed response, pull response, pressure response
  [.93,.12,.051,.35], [.88,.18,.086,.42], [.79,.24,.13,.55],
  [.65,.28,.17,.65], [.69,.37,.48,1.52]
] as const;
class NibContact {
  private pull=0;
  private tilt=0;
  private axisX=1;
  private axisY=0;
  private readonly seed:number;
  private readonly response:readonly number[];
  private readonly flexion:number;
  private readonly base:number;
  spacing:number;
  constructor(setup:Setup,phase:number){
    const low=Math.floor(setup.nib),high=Math.ceil(setup.nib);
    this.response=nibsByShape[low].map((v,k)=>v+(nibsByShape[high][k]-v)*(setup.nib-low));
    this.flexion=clamp(setup.nib-3);this.base=tip(setup);
    this.seed=Math.floor(phase*2749);
    this.spacing=.18*this.base;
  }
  sample(pt:Point,dx:number,dy:number,ds:number,travel:number,speed:number){
    const [flat,velocity,flex,pressure]=this.response;
    const nominal=1.94+.16*charge(travel/103,this.seed);
    const tx=pt.tiltX??0,ty=pt.tiltY??0;
    const lean=clamp((Math.hypot(tx,ty)-5)/50);
    // Interpolate the direction of the footprint modulo a half-turn so
    // crossing the pen's vertical axis cannot snap the tines around.
    const delta=2*(Math.atan2(ty,tx)-nominal);
    const relax=ds?1-Math.exp(-ds/(1.3+this.base*.76)):1;
    this.axisX+=(1-lean+lean*Math.cos(delta)-this.axisX)*relax;
    this.axisY+=(lean*Math.sin(delta)-this.axisY)*relax;
    this.tilt+=(lean-this.tilt)*relax;
    const angle=nominal+.5*Math.atan2(this.axisY,this.axisX);
    const axial=dx*Math.cos(angle)+dy*Math.sin(angle);
    // Pressure from a stylus takes precedence over the inferred hand load.
    // Smooth changes over distance so coalesced events give the same shape.
    const pull=ds?dx*Math.cos(nominal)+dy*Math.sin(nominal):0;
    const gain=pull>this.pull?.82:1.34;
    this.pull+=(pull-this.pull)*(ds?1-Math.exp(-gain*ds/(1.18+.63*this.base)):1);
    const pen=pt.tiltX!==undefined;
    const effort=clamp(pt.p,.035,1)-.5;
    const tines=clamp(this.pull*(pen?.36:1)*flex+pressure*effort,-.76,.82);
    const pace=clamp(1.38*(.56-speed)/(.53+speed),-.88,.96);
    // Tines have finite travel. Keep some of the counter of a letter
    // open even when a downstroke is both slow and heavily pressed.
    const load=tines+velocity*pace*(pen?.55:1);
    const opening=clamp(1+load/(1+.72*Math.max(0,load)),.24,1.61);
    const flatness=1-flat+.126*this.tilt+.19*tines*this.flexion;
    const aspect=clamp(1-flatness*Math.hypot(this.axisX,this.axisY),.44,1);
    const grain=1+.108*charge(travel/34,this.seed+13)+.038*charge(travel/12,this.seed+37);
    const touch=1-(pen?.11:.29)*Math.exp(-travel/(2.1+1.28*this.base));
    const radius=Math.max(.84,this.base*opening*touch*grain*(1+.19*(1-aspect)));
    // Normalise dose by the chord along the path, not the width across
    // it. Turns stay continuous without a dark line down the thin strokes.
    const chord=radius/Math.sqrt(1+axial*axial*(1/(aspect*aspect)-1));
    this.spacing=Math.min(.21*this.base,.34*radius*aspect);
    return {angle,aspect,radius,chord};
  }
}

// Arc length sets the number and dose of marks. Pen events are not ink volume.
// Holds are clocked separately, so a stationary nib leaves a small pool.
export class Stroke {
  private readonly setup:Setup;
  private readonly ink:Formula;
  private readonly rnd;
  private phase:number;
  private anchor?:Point;
  private last?:Point;
  private speed=.45;
  private readonly nib?:NibContact;
  private distance=0;
  private held=0;
  private lastRelease=0;
  get dropper(){return this.setup.tool==='drop';}
  private feedPoint?:{x:number;y:number};
  private pickup?:{x:number;y:number;load:number};
  readonly mouse:boolean;
  private travelled=0;
  private scale=1;
  private direction=[1,0];
  constructor(settings:Setup,ink:Formula,seed:number,mouse=false) {
    this.mouse=mouse;
    this.setup={...settings};this.ink=ink;
    this.rnd=random(Math.imul(seed,0x9e3779b1));this.phase=50*this.rnd();
    if(settings.tool==='nib')this.nib=new NibContact(settings,this.phase);
  }
  private size(p:number,speed=this.speed){
    const radius=tip(this.setup)*(.715+.57*clamp(p,.035,1));
    return Math.max(.92,radius*(1.+.047*(.5-speed)));
  }
  private dot(out:Dab[],pt:Point,span:number,still:boolean,bloom=1){
    const {tool,nib,flow,dilute}=this.setup;
    // A stationary feed has no residual velocity from the incoming sweep.
    const speed=still&&this.mouse&&bloom>1?0:this.speed;
    const [dx,dy]=this.direction;
    const contact=this.nib?.sample(pt,dx,dy,still?0:span,this.travelled,speed);
    const r=(contact?.radius??this.size(pt.p,speed))*bloom;
    if(contact&&!still)span/=(1.82+.028*nib)*contact.chord;
    const wet=tool==='water', pen=tool==='nib', drop=tool==='drop';
    const strength=this.ink.flow*flow/100*(.72+pt.p*.56);
    const pace=clamp(1.125-.25*speed,.62,1.16);
    // A slit meters ink more evenly than a tuft. Keep the nib's response
    // to pressure and direction while smoothing the supply through a turn.
    const feed=strength*(pen?between(feeds,nib)*(1+.48*(pace-1)):pace);
    const seed=Math.floor(this.phase*4141);
    const wiggle=1+(pen?.14:.32)*charge(this.travelled/97,seed)+(pen?.06:.14)*charge(this.travelled/27,seed+1);
    const dilution=wet?1:dilute/100;
    const dye=span*feed*(1-dilution)*wiggle;
    // The slider controls both soluble concentration and the extra carrier.
    // The excess is traced separately so that a very pale ink can still be neat.
    const vehicle=Math.pow(feed,.63)*(pen?.34:.95);
    const water=span*(wet?1.84:vehicle+(pen?.50:1.6)*dilution*(.72+.28*vehicle));
    const pool=tool==='brush'&&still&&bloom>1;
    const shape=pen?0:drop?2:wet?3:pool?5:1;
    const aspect=contact?.aspect??(wet||drop?1:.79);
    const angle=contact?.angle??Math.atan2(dy,dx);
    const motion=still||pen||drop?0:(wet?1.45:.82)*clamp(.42+this.speed*.5,.2,1.35);
    const mark:StrokeMark=
      [pt.x,pt.y,r,angle,dye,water,aspect,shape,dx*motion,dy*motion,this.phase,Math.max(5,r*.78),dilution];
    if(pool){
      const load=this.pickup?.load??0;
      this.pickup={x:this.pickup?.x??pt.x,y:this.pickup?.y??pt.y,load:Math.min(1,load+.75*span)};
    }else if(this.pickup){
      const tuft=this.pickup,travelX=pt.x-tuft.x,travelY=pt.y-tuft.y;
      const travel=Math.hypot(travelX,travelY);
      if(travel>=Math.max(2.25,r*.22)){
        const grip=.85*Math.sqrt(tuft.load);
        tuft.x=pt.x;tuft.y=pt.y;
        tuft.load*=Math.exp(-travel/(1.45*r));
        if(tuft.load<.055)this.pickup=undefined;
        if(travel<=r*1.25&&grip>.18){
          out.push([...mark,grip,travelX,travelY]);return;
        }
      }
    }
    out.push(mark);
  }
  move(pt:Point):Dab[]{
    const out:Dab[]=[];
    const prev=this.last;
    const tool=this.setup.tool, drop=tool==='drop';
    if(!prev||!this.anchor){
      this.last=this.anchor=pt;
      if(this.mouse)this.feedPoint=pt;
      this.dot(out,pt,drop?1.06:tool==='water'?1:tool==='brush'?.44:.62,true);
      return out;
    }
    // The dropper aims continuously. Moving the tip does not release ink.
    if(drop){this.last=pt;return out;}
    const dx=pt.x-prev.x,dy=pt.y-prev.y;
    const ds=Math.hypot(dx,dy);
    // Ignore sub-pixel button jitter before computing direction and speed.
    // Leave the previous point in place so deliberate slow motion adds up.
    if(ds<(this.mouse?.45:.001))return out;
    const speed=ds/Math.max(.5,pt.t-prev.t);
    if(!this.nib)this.speed+=Math.min(.62,ds/(this.size(pt.p)+.2))*(clamp(speed,0,2.8)-this.speed);
    this.last=pt;
    if(!this.mouse)this.held=0;
    const steps=tool==='brush'?.105:.15;
    let part=0;
    while(part<ds){
      const begin=this.anchor;
      const r=this.size(begin.p);
      const spacing=Math.max(.45,(this.nib?.spacing??steps*r)*this.scale);
      if(ds-part+this.distance<spacing){this.distance+=ds-part;break;}
      part+=Math.max(.0001,spacing-this.distance);
      this.distance=0;
      this.travelled+=spacing;
      const f=clamp(part/ds);
      const z:Point={x:prev.x+dx*f,y:prev.y+dy*f,p:prev.p+(pt.p-prev.p)*f,t:prev.t+(pt.t-prev.t)*f};
      if(this.nib){
        const inertia=1-Math.exp(-spacing/(5.5+1.7*r));
        if(pt.t>prev.t)this.speed+=inertia*(clamp(speed,0,2.8)-this.speed);
        if(pt.tiltX!==undefined){
          z.tiltX=pt.tiltX+(1-f)*((prev.tiltX??pt.tiltX)-pt.tiltX);
          z.tiltY=(pt.tiltY??0)+(1-f)*((prev.tiltY??0)-(pt.tiltY??0));
        }
      }
      this.direction=[dx/ds,dy/ds];
      this.scale=.87+this.rnd()*.26;
      this.dot(out,z,this.nib?spacing:spacing/(1.49*r),false);
      this.anchor=z;
    }
    return out;
  }
  hold(seconds:number):Dab[]{
    const out:Dab[]=[];
    if(!this.last||seconds<=0)return out;
    if(this.dropper){
      // A held bulb refills between releases. Its clock uses real time,
      // independent of drying speed and pointer sample density.
      this.lastRelease+=seconds;
      if(this.lastRelease<.68)return out;
      this.lastRelease-=.68;
      this.phase=50*this.rnd();
      this.dot(out,this.last,1.06,true);
      return out;
    }
    if(this.mouse&&this.feedPoint){
      // Meter the time spent inside the same patch of paper. A small dead zone
      // ignores button tremor. Fast travel clears the head of ink at the tip.
      const dx=this.last.x-this.feedPoint.x,dy=this.last.y-this.feedPoint.y;
      const r=tip(this.setup),distance=Math.hypot(dx,dy);
      const travel=Math.max(0,distance-clamp(.05*r,1.35,2.5));
      if(travel>0){
        this.feedPoint={x:this.feedPoint.x+dx*travel/distance,y:this.feedPoint.y+dy*travel/distance};
        this.held*=Math.exp(-travel/Math.max(10,r*.63));
      }
      // Integrate a gradually opening, finite feed. A stationary mark gets
      // the same dose at different tick rates, independent of pointer events.
      const a=Math.max(0,this.held-.09);
      this.held=Math.min(9,this.held+seconds);
      const b=Math.max(0,this.held-.09);
      if(b<=a)return out;
      const dose=(t:number)=>2.35*(1-Math.exp(-t/2.35))-.135*(1-Math.exp(-t/.135));
      const pen=this.setup.tool==='nib',water=this.setup.tool==='water';
      const span=(dose(b)-dose(a))*(pen?1.12:water?.85:1.82);
      const bloom=1+(pen?.21:water?.24:.17)*(1-Math.exp(-b/1.4));
      this.dot(out,this.last,span,true,bloom);
      return out;
    }
    if(this.held>=1.8)return out;
    const duration=seconds*Math.exp(-this.held*1.86);
    this.held+=seconds;
    this.dot(out,this.last,duration*(this.setup.tool==='nib'?.63:.82),true);
    return out;
  }
}

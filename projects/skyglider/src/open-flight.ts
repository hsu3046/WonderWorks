// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Flight away from the tour: rising from the grass on a warm gust, and coming down wherever the visitor steers.
import {CLEARINGS,clamp,mesas,smooth,terrainHeight} from './landscape.ts';
import {planLanding,spreadOf,type LandingPlan,type LandingSite,type Obstacle,type Point} from './landing.ts';
import {inStream} from './streams.ts';
import {SEA} from './water-layout.ts';
import {beats,type Beat} from './departure.ts';
import {CROUCH_TIME,LAUNCH_TIME,launchPose,type LeapPose} from './glider-pose.ts';

/** `yaw` 0 looks along -z and grows to the left; `turn` is its speed. `climb` is negative on the way down. */
export interface OpenFlight {yaw:number;turn:number;speed:number;climb:number;}
export interface Wish {turn:number;climb:number;speed:number;}
export const CRUISE=12.4;
/** A held key turns the squirrel round this fast (radians a second), and the autopilot no faster. */
const TURN=.95,PILOT=.80;
/** On the way down: the usual sink, and the sink with the forward or the back key held. */
const SINK=5,SHALLOW=2.6,STEEP=8.6;
const LIFT=8.6;
/** Room kept above the ground, so that every tree and house passes below. */
export const TREETOPS=24;

/** Everything eases towards what is wished for: no key starts or stops anything at once. */
export function advanceOpen(state:OpenFlight,position:Point,wish:Wish,dt:number):void{
  if(dt<=0)return;
  state.turn+=(wish.turn-state.turn)*(1-Math.exp(-dt*3.2));state.climb+=(wish.climb-state.climb)*(1-Math.exp(-dt*2.4));state.speed+=(wish.speed-state.speed)*(1-Math.exp(-dt*1.3));
  state.yaw+=state.turn*dt;position.x-=Math.sin(state.yaw)*state.speed*dt;position.z-=Math.cos(state.yaw)*state.speed*dt;position.y+=state.climb*dt;
}
const wrap=(angle:number):number=>Math.atan2(Math.sin(angle),Math.cos(angle));
const ground=(x:number,z:number):number=>Math.max(SEA.level,terrainHeight(x,z));

/** Taller than any treetop: the oak with its crown, and the castle. They are flown around while below `top`. */
const TALL=[{x:-10,z:66,radius:27,top:116},{x:85,z:-405,radius:38,top:172}] as const;
/** The valley ends here; beyond it the flight is turned back. */
const VALLEY={x:-5,z:-215,radius:330};

/** The heading towards a point, led round whatever is too tall to pass over. */
function bearing(position:Point,x:number,z:number):number{
  let way=Math.atan2(position.x-x,position.z-z);const far=Math.hypot(position.x-x,position.z-z);
  for(const tall of TALL){
    if(position.y>tall.top)continue;
    const dx=tall.x-position.x,dz=tall.z-position.z,distance=Math.hypot(dx,dz);if(distance>far+tall.radius)continue;
    const centre=Math.atan2(-dx,-dz),off=wrap(way-centre),half=distance>tall.radius?Math.asin(tall.radius/distance):Math.PI*.5+.5*(1-distance/tall.radius);
    if(Math.abs(off)<half)way=centre+(off<0?-half:half);
  }
  return way;
}
export const turnTowards=(state:OpenFlight,position:Point,x:number,z:number):number=>clamp(wrap(bearing(position,x,z)-state.yaw)*1.5,-PILOT,PILOT);
/** Keys may point anywhere; the oak, the castle and the edge of the valley still turn the flight aside. */
function steered(state:OpenFlight,position:Point,right:number):number{
  let turn=-right*TURN;
  for(const tall of TALL){
    if(position.y>tall.top)continue;const dx=tall.x-position.x,dz=tall.z-position.z,distance=Math.hypot(dx,dz),off=wrap(state.yaw-Math.atan2(-dx,-dz)),near=1-smooth(tall.radius,tall.radius+26,distance);
    if(near>0&&Math.abs(off)<Math.PI*.5)turn=turn*(1-near)+(off<0?-1:1)*1.5*near;
  }
  const out=Math.hypot(position.x-VALLEY.x,position.z-VALLEY.z);if(out>VALLEY.radius)turn+=(turnTowards(state,position,VALLEY.x,VALLEY.z)*1.4-turn)*smooth(VALLEY.radius,VALLEY.radius+30,out);
  return turn;
}
/** The climb needed now to pass over the ground ahead with `room` to spare. */
function overGround(state:OpenFlight,position:Point,room:number):number{
  let climb=-Infinity;const x=-Math.sin(state.yaw)*state.speed,z=-Math.cos(state.yaw)*state.speed;
  for(let s=.6;s<=6;s+=.6)climb=Math.max(climb,(ground(position.x+x*s,position.z+z*s)+room-position.y)/s);
  return climb;
}
export const heightAbove=(position:Point):number=>position.y-ground(position.x,position.z);

/** Coming down with a key held: a wide, sinking turn that levels out above the treetops. */
export function wishDown(state:OpenFlight,position:Point,right:number,up:number):Wish{
  const sink=up>0?-SHALLOW:up<0?-STEEP:-SINK;
  return {turn:steered(state,position,right),climb:clamp(Math.max(sink,overGround(state,position,TREETOPS)),-STEEP,LIFT),speed:CRUISE};
}
/** Rising: nearly straight up between the trees, then on towards the tour. `since` counts from the leap. */
export function wishUp(state:OpenFlight,position:Point,right:number,up:number,since:number,goal:Point):Wish{
  const height=heightAbove(position),clear=smooth(12,20,height),steer=right?steered(state,position,right):turnTowards(state,position,goal.x,goal.z);
  // The leap tips over before the opened membrane catches the gust.
  if(since<.55)return {turn:0,climb:1.4,speed:4.6};
  const level=clamp((goal.y-position.y)*.55,-4,LIFT),ask=up?Math.sign(up)*(up>0?LIFT:SINK):level;
  return {turn:steer*clear,climb:clamp(Math.max(height<TREETOPS?LIFT:ask,overGround(state,position,TREETOPS)),-SINK,LIFT+1),speed:4.6+(CRUISE-4.6)*smooth(8,22,height)};
}

/** The leap from the grass is the one from the high bough, but here a warm gust fills the membrane before the arc falls. */
export const SPRING_TIME=CROUCH_TIME+.15,OPENED=CROUCH_TIME+1;
const UP:readonly Beat[]=[[0,0,0],[CROUCH_TIME,-.12,0],[SPRING_TIME,.40,7.6]],ALONG:readonly Beat[]=[[0,0,0],[CROUCH_TIME,0,0],[SPRING_TIME,.46,6]];
export const SPRUNG={speed:6,climb:7.6} as const;
export interface Spring {up:number;along:number;launch:number;spread:number;ground:number;tailLift:number;leap:LeapPose|null;}
export function springFrom(time:number):Spring{
  const launch=time<LAUNCH_TIME?clamp(time/LAUNCH_TIME,0,1):0,leap=launch>0?launchPose(launch):null,u=clamp((time-CROUCH_TIME-.5)/(OPENED-CROUCH_TIME-.5),0,1);
  return {up:beats(UP,time),along:beats(ALONG,time),launch,leap,spread:1-(1-u*u*(3-2*u))**1.5,ground:1-smooth(CROUCH_TIME,CROUCH_TIME+.25,time),tailLift:(leap?.crouch??0)*.34};
}

/** How far a path has gone into the leaves, summed over the trees it passes. */
function brushed(x:number,y:number,z:number,trees:readonly Tree[],room:number):number{
  let deep=0;for(const t of trees){const high=(y-t.base)/(t.height+1);if(high<1)deep+=Math.max(0,t.reach*(1-Math.max(0,high))+room-Math.hypot(x-t.x,z-t.z));}return deep;
}
interface Tree {x:number;z:number;reach:number;height:number;base:number;}
const treesAround=(x:number,z:number,within:number,obstacles:readonly Obstacle[]):Tree[]=>obstacles.filter(o=>Math.hypot(o.x-x,o.z-z)<within).map(o=>({x:o.x,z:o.z,...spreadOf(o,99),base:terrainHeight(o.x,o.z)}));
/** The way to leap from the grass: ahead if the sky is open there, or else the nearest way that is. */
export function openWay(position:Point,facing:number,obstacles:readonly Obstacle[]):number{
  const trees=treesAround(position.x,position.z,45,obstacles),goal={x:0,y:1e3,z:0};let best=facing,score=Infinity;
  for(let k=0;k<24;k++){
    const yaw=facing+(k%2?1:-1)*Math.ceil(k/2)*Math.PI/12,flight={yaw,turn:0,speed:6,climb:7.6},p={...position,y:position.y+.5};let cost=Math.abs(wrap(yaw-facing))*1.1;
    for(let t=0;t<4&&cost<score;t+=.1){advanceOpen(flight,p,{...wishUp(flight,p,0,0,t,goal),turn:0},.1);cost+=brushed(p.x,p.y,p.z,trees,1.5)*.8+Math.max(0,terrainHeight(p.x,p.z)+1.2-p.y)*3;}
    if(cost<score){score=cost;best=yaw;}
  }
  return best;
}

/** What each island is called, in the order of `mesas`. */
const ISLANDS=['The oak hill','The fern hill','The eastern grove','The waterfall glade','The castle heights','The far western heights','The far eastern heights','The western cliffs'] as const;
/** Every gap between the trees where a landing fits: level, dry (a small stream runs under the bridge), and open to the sky. The named clearings are always among them. */
export function findLandings(obstacles:readonly Obstacle[]):LandingSite[]{
  const STEP=4,GAP=4,LEVEL=.22,sites:LandingSite[]=CLEARINGS.map(c=>({...c}));
  mesas.forEach((m,i)=>{
    const trees=treesAround(m.x,m.z,m.r+24,obstacles),found:Array<LandingSite&{gap:number}>=[];
    for(let x=m.x-m.r;x<=m.x+m.r;x+=STEP)for(let z=m.z-m.r;z<=m.z+m.r;z+=STEP){
      if(Math.hypot(x-m.x,z-m.z)>m.r)continue;const y=terrainHeight(x,z);if(y<14||Math.abs(x+136)<8&&z>-112&&z<-58||inStream(x,z,5))continue;
      let steep=0;for(let a=0;a<8&&steep<LEVEL;a++)steep=Math.max(steep,Math.abs(terrainHeight(x+Math.cos(a*Math.PI/4)*4,z+Math.sin(a*Math.PI/4)*4)-y)/4);
      if(steep>=LEVEL)continue;
      let gap=20;for(const t of trees){gap=Math.min(gap,Math.hypot(t.x-x,t.z-z)-t.reach);if(gap<GAP)break;}
      if(gap>=GAP)found.push({x,y,z,name:ISLANDS[i]!,gap});
    }
    found.sort((a,b)=>b.gap-a.gap);
    for(const {gap:_,...site} of found)if(sites.every(s=>Math.hypot(s.x-site.x,s.z-site.z)>8))sites.push(site);
  });
  return sites;
}
/** Land on the gap nearest to where the squirrel is heading. Of the closest few, the first with an open approach wins. */
export function landNearest(position:Point,velocity:Point,obstacles:readonly Obstacle[],sites:readonly LandingSite[]):LandingPlan{
  const speed=Math.hypot(velocity.x,velocity.z)||1,ahead=clamp(heightAbove(position)*1.2,34,60),x=position.x+velocity.x/speed*ahead,z=position.z+velocity.z/speed*ahead;
  const nearest=sites.filter(s=>s.y+6<position.y).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,6);
  let best:LandingPlan|null=null;
  for(const site of nearest){const plan=planLanding(position,velocity,speed>1?speed:CRUISE,obstacles,[site]);if(!best||plan.crowded<best.crowded)best=plan;if(plan.crowded<.5)break;}
  return best??planLanding(position,velocity,speed>1?speed:CRUISE,obstacles,sites);
}

/** The tour at even steps, with the direction it takes there. */
export interface TourPoint extends Point {t:number;yaw:number;}
/** Where to join the tour: near, ahead, reachable without a steep climb, and along its own direction. */
export function joinAt(position:Point,yaw:number,tour:readonly TourPoint[]):TourPoint{
  let best=tour[0]!,score=Infinity;
  for(const p of tour){
    if(p.t<.03||p.t>.88)continue;const d=Math.hypot(p.x-position.x,p.z-position.z),way=Math.atan2(position.x-p.x,position.z-p.z);
    const cost=d+30*wrap(p.yaw-way)**2+9*Math.abs(wrap(way-yaw))+Math.max(0,(p.y-position.y)*1.3+18-d)*2;
    if(cost<score){score=cost;best=p;}
  }
  return best;
}
/** Beside the tour and going its way: the guided glide can take over from here, starting from this offset. */
export interface Joined {t:number;side:number;height:number;veer:number;}
export function joined(position:Point,state:OpenFlight,tour:readonly TourPoint[]):Joined|null{
  let i=-1,distance=20;
  tour.forEach((p,k)=>{if(p.t<.02||p.t>.9)return;const d=Math.hypot(p.x-position.x,p.z-position.z);if(d<distance&&Math.abs(p.y-position.y)<16){distance=d;i=k;}});
  if(i<0)return null;const p=tour[i]!,q=tour[i+1]!,veer=wrap(state.yaw-p.yaw);if(Math.abs(veer)>.75)return null;
  const dx=position.x-p.x,dz=position.z-p.z,side=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw),on=(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))/Math.hypot(q.x-p.x,q.z-p.z);
  // Before its first point or after its last one the tour is not abreast yet.
  return Math.abs(side)<14&&Math.abs(on)<1.5?{t:p.t+on*(q.t-p.t),side,height:position.y-p.y-on*(q.y-p.y),veer}:null;
}

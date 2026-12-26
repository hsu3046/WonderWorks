// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {HIND_LANDING} from './glider-pose.ts';
import {CLEARINGS,CLIMB_TRUNK,clamp,smooth,terrainHeight} from './landscape.ts';

export interface Point {x:number;y:number;z:number;}
/** Positions are stored at equal steps of time; `touchdown` is the second at which the hind feet meet the grass. */
export interface LandingPlan {start:Point;end:Point;path:Float64Array;duration:number;touchdown:number;name:string;/** How far the way in brushes the leaves on its sides; 0 is clear. */crowded:number;}
export interface LandingSite extends Point {name:string;}
export const FOOT_HEIGHT=.72;
/** A standing body rides this much above its sole height, so pads rest on the turf instead of in it. */
export const STAND=.035;
/** Horizontal speed on joining from the tour, and at the instant of touchdown. */
export const TOUR_SPEED=12.4;
const TOUCH_SPEED=4.7;
/** After touchdown two shrinking hops and a last squat use up the remaining speed. */
const HOPS=2,RUN_TIME=1.10,SQUAT=.20,RUN_SLOWING=.5;
const RUN_LENGTH=TOUCH_SPEED*(RUN_TIME*(1-RUN_SLOWING*.5)+(1-RUN_SLOWING)*SQUAT*.5);
const NODES=300,SAMPLES=480;
/** Level flight above the grass begins this far from the resting point, and the canopy margin applies beyond it. */
const FLARE_FROM=10.5;

/** Solid things around a clearing, by the radius that stops a walker. A tree also says how far its leaves reach and how high they stand. */
export interface Obstacle {x:number;z:number;radius:number;reach?:number;height?:number;}
/** Firs (thin trunks) and round crowns spread far wider and taller than their trunks; stones and huts are about as tall as wide. No tree stands within 17 m of a clearing. */
export const spreadOf=(o:Obstacle,toEnd:number):{reach:number;height:number}=>o.reach!==undefined&&o.height!==undefined?{reach:o.reach,height:o.height}:toEnd<17?{reach:o.radius+.4,height:o.radius*2.2}:o.radius<.6?{reach:o.radius*11.4,height:o.radius*32}:o.radius<1?{reach:2.8+o.radius*3.5,height:6.5+o.radius*8.3}:o.x===CLIMB_TRUNK.a[0]&&o.z===CLIMB_TRUNK.a[2]?{reach:o.radius+2,height:1e4}:{reach:o.radius+.4,height:o.radius*2.2};
/** Usual height of the glide above the grass, by the distance left to the resting point. */
const glideHeight=(toEnd:number):number=>1.2+22*smooth(8,28,toEnd);
/** The viewer trails the squirrel by about this much, and so passes every tree lower down the slope. */
const TRAIL=9.5;
/** A flyable ground plan: ahead, a wide turn, straight, a second turn, and a straight run in over the grass. */
interface Route {x:number;z:number;/** Heading (radians from +x towards +z), turn directions and radius. */angle:number;first:number;second:number;radius:number;turn:number;straight:number;turnBack:number;length:number;}
const LEAD_IN=6,RUN_IN=10,FULL=Math.PI*2,turned=(angle:number):number=>((angle%FULL)+FULL)%FULL;
/** The one way to join two headings with turns to the given sides, or null where the circles lie too close for it. */
function planRoute(x:number,z:number,angle:number,endX:number,endZ:number,arrive:number,first:number,second:number,radius:number):Route|null{
  const px=x+Math.cos(angle)*LEAD_IN,pz=z+Math.sin(angle)*LEAD_IN,qx=endX-Math.cos(arrive)*RUN_IN,qz=endZ-Math.sin(arrive)*RUN_IN;
  const dx=qx-second*radius*Math.sin(arrive)-px+first*radius*Math.sin(angle),dz=qz+second*radius*Math.cos(arrive)-pz-first*radius*Math.cos(angle),d=Math.hypot(dx,dz);
  let straight=d,way=Math.atan2(dz,dx);
  if(first!==second){if(d<radius*2)return null;straight=Math.sqrt(d*d-4*radius*radius);way+=first*Math.atan2(2*radius,straight);}
  const turn=turned(first*(way-angle)),turnBack=turned(second*(arrive-way));
  return {x,z,angle,first,second,radius,turn,straight,turnBack,length:LEAD_IN+RUN_IN+straight+radius*(turn+turnBack)};
}
function routePoint(r:Route,s:number,out:{x:number;z:number}):void{
  let x=r.x,z=r.z,angle=r.angle,left=s;
  const ahead=(most:number):void=>{const d=Math.min(left,most);x+=Math.cos(angle)*d;z+=Math.sin(angle)*d;left-=d;};
  const round=(side:number,sweep:number):void=>{const a=Math.min(left/r.radius,sweep),next=angle+side*a;x+=side*r.radius*(Math.sin(next)-Math.sin(angle));z-=side*r.radius*(Math.cos(next)-Math.cos(angle));angle=next;left-=a*r.radius;};
  ahead(LEAD_IN);round(r.first,r.turn);ahead(r.straight);round(r.second,r.turnBack);ahead(Infinity);out.x=x;out.z=z;
}
/** Terrain and canopy envelope: full margin on the way, none inside the reserved clearing. */
const floorAt=(x:number,z:number,fromStart:number,toEnd:number):number=>terrainHeight(x,z)+FOOT_HEIGHT+22*smooth(8,28,toEnd)*smooth(0,28,fromStart);

/** Pick the gentlest way down that leaves along the present heading, never turns sharply and passes between the trees. */
function chooseRoute(start:Point,end:Point,hx:number,hz:number,obstacles:readonly Obstacle[]):{route:Route;crowded:number}{
  const distance=Math.hypot(end.x-start.x,end.z-start.z)||1,drop=start.y-end.y,wanted=Math.max(48,drop*1.35),angle=Math.atan2(hz,hx),direct=Math.atan2(end.z-start.z,end.x-start.x);
  // Low on the approach the squirrel, and the viewer trailing behind it, both need a gap between the trees.
  const crowns=obstacles.filter(o=>Math.hypot(o.x-end.x,o.z-end.z)<46).map(o=>({x:o.x,z:o.z,...spreadOf(o,Math.hypot(o.x-end.x,o.z-end.z))}));
  const routes:Array<{route:Route;value:number}>=[],p={x:0,z:0};
  for(const radius of [15,24,38])for(let k=0;k<24;k++)for(const first of [1,-1])for(const second of [1,-1]){
    const route=planRoute(start.x,start.z,angle,end.x,end.z,direct+k*Math.PI/12,first,second,radius);if(!route)continue;
    const value=(38/radius-1)*9+(route.turn+route.turnBack)*7+Math.max(0,wanted-route.length)*1.1+Math.max(0,route.length-Math.max(150,distance*1.25))*.5+route.length*.10;
    routes.push({route,value});
  }
  // Cheapest first: the trees and the terrain are the slow part, so only a route that could still win is held against them.
  routes.sort((a,b)=>a.value-b.value);let best=routes[0]!.route,score=Infinity,brushed=0;
  for(const {route,value} of routes){
    if(value>=score)break;
    const points=Math.max(36,Math.ceil(route.length/3.2)),step=route.length/points;let crowded=0,climb=0;
    for(let i=1;i<=points&&value+crowded*6<score;i++){
      routePoint(route,i*step,p);const toEnd=Math.hypot(p.x-end.x,p.z-end.z);if(toEnd>=40)continue;
      const low=Math.min(glideHeight(toEnd),glideHeight(Math.max(0,toEnd-TRAIL))+3);
      for(const crown of crowns)if(low<crown.height+1)crowded+=Math.max(0,crown.reach*(1-low/(crown.height+1))+1.8-Math.hypot(p.x-crown.x,p.z-crown.z))*step;
    }
    for(let i=1;i<=36&&value+crowded*6+climb*2.2<score;i++){
      routePoint(route,route.length*i/36,p);climb=Math.max(climb,floorAt(p.x,p.z,Math.hypot(p.x-start.x,p.z-start.z),Math.hypot(p.x-end.x,p.z-end.z))-start.y);
    }
    const total=value+crowded*6+climb*2.2;if(total<score){score=total;best=route;brushed=crowded;}
  }
  return {route:best,crowded:brushed};
}

/** Weighted mean over `window` units to each side; the window may change along the way without leaving a trace of the spacing. */
function blend(values:Float64Array,i:number,window:number,ds:number):number{
  let sum=values[i]!,total=1;const reach=Math.min(i,values.length-1-i,Math.ceil(window/ds)-1);
  for(let k=1;k<=reach;k++){const w=.5+.5*Math.cos(k*ds/window*Math.PI);sum+=(values[i-k]!+values[i+k]!)*w;total+=2*w;}
  return sum/total;
}

/**
 * Plan once from the actual steered position: switching modes never snaps back onto the tour.
 * The squirrel keeps its flying speed, glides down over whatever is in the way, and only brakes just above the grass.
 */
export function planLanding(start:Point,heading:Point,speed=TOUR_SPEED,obstacles:readonly Obstacle[]=[],sites:readonly LandingSite[]=CLEARINGS):LandingPlan {
  const below=sites.filter(site=>site.y+FOOT_HEIGHT<start.y-1);
  const site=(below.length?below:sites).reduce((best,item)=>Math.hypot(start.x-item.x,start.z-item.z)<Math.hypot(start.x-best.x,start.z-best.z)?item:best);
  const end={x:site.x,y:site.y+FOOT_HEIGHT+STAND,z:site.z},level=Math.hypot(heading.x,heading.z)||1,hx=heading.x/level,hz=heading.z/level,{route,crowded}=chooseRoute(start,end,hx,hz,obstacles);

  // Even spacing along the ground plan, with every turn eased in and out.
  const length=route.length,ds=length/NODES,xs=new Float64Array(NODES+1),zs=new Float64Array(NODES+1),floor=new Float64Array(NODES+1),spot={x:0,z:0},rawX=new Float64Array(NODES+1),rawZ=new Float64Array(NODES+1);
  for(let i=0;i<=NODES;i++){routePoint(route,i*ds,spot);rawX[i]=spot.x;rawZ[i]=spot.z;}
  for(let i=0;i<=NODES;i++){
    const window=Math.min(9,i*ds,length-i*ds);xs[i]=blend(rawX,i,window,ds);zs[i]=blend(rawZ,i,window,ds);
    const toEnd=Math.hypot(xs[i]!-end.x,zs[i]!-end.z);
    floor[i]=floorAt(xs[i]!,zs[i]!,Math.hypot(xs[i]!-start.x,zs[i]!-start.z),toEnd)+STAND;
    // Over a hollow beside the clearing the glide keeps level instead of dipping in and climbing out again.
    if(toEnd<22)floor[i]=Math.max(floor[i]!,end.y);
  }
  xs[0]=start.x;zs[0]=start.z;xs[NODES]=end.x;zs[NODES]=end.z;

  // The glide is a taut string over that envelope, from here to the level float above the clearing.
  const run=length-RUN_LENGTH,join=Math.max(1,Math.min(NODES-1,Math.round((length-FLARE_FROM)/ds))),ys=new Float64Array(NODES+1);
  const float=(s:number):number=>{const left=length-s;return .17*smooth(RUN_LENGTH-1.4,RUN_LENGTH,left)+1.25*smooth(RUN_LENGTH-.2,FLARE_FROM,left);};
  for(let i=join;i<=NODES;i++)ys[i]=floor[i]!+float(i*ds);
  ys[0]=start.y;const hull=[0],high=(i:number):number=>i===0?start.y:i===join?ys[join]!:floor[i]!;
  for(let i=1;i<=join;i++){
    while(hull.length>1){const b=hull[hull.length-1]!,a=hull[hull.length-2]!;if((high(b)-high(a))*(i-a)<=(high(i)-high(a))*(b-a))hull.pop();else break;}
    hull.push(i);
  }
  for(let k=1;k<hull.length;k++){const a=hull[k-1]!,b=hull[k]!;for(let i=a+1;i<=b;i++)ys[i]=high(a)+(high(b)-high(a))*(i-a)/(b-a);}
  // Round the corners, leave with the present sink rate, and stay clear of the ground itself.
  const raw=Float64Array.from(ys);
  for(let i=1;i<NODES;i++){
    const s=i*ds;ys[i]=blend(raw,i,Math.min(20,s,Math.max(0,(length-s-RUN_LENGTH)*.62)),ds);
  }
  const slope=clamp(heading.y/level,-.6,.6),kink=slope-(ys[1]!-ys[0]!)/ds,settle=Math.min(30,length*.34);
  for(let i=1;i*ds<settle;i++){const s=i*ds;ys[i]=Math.max(ys[i]!+kink*s*(1-s/settle)**2,terrainHeight(xs[i]!,zs[i]!)+Math.min(3.5,start.y-terrainHeight(start.x,start.z)));}
  // Both guards above cut corners into the curve. Blend it once more, then raise it by a rounded hill wherever the ground needs it.
  const bump=new Float64Array(NODES+1),near=(i:number):number=>Math.min(10,i*ds,Math.max(0,(length-i*ds-RUN_LENGTH)*.62));
  raw.set(ys);for(let i=1;i<NODES;i++)ys[i]=blend(raw,i,near(i),ds);
  for(let i=1;i<NODES;i++){
    const need=terrainHeight(xs[i]!,zs[i]!)+FOOT_HEIGHT+STAND-ys[i]!;if(need<=0)continue;
    for(let k=Math.max(0,i-Math.ceil(10/ds));k<=Math.min(NODES,i+Math.ceil(10/ds));k++)bump[k]=Math.max(bump[k]!,need);
  }
  raw.set(bump);for(let i=1;i<NODES;i++)ys[i]=Math.max(ys[i]!+blend(raw,i,near(i),ds),terrainHeight(xs[i]!,zs[i]!)+FOOT_HEIGHT+STAND);

  // Speed through the air: join at tour speed, cruise, then bleed it off over the last strides before touchdown.
  // Measured along the slope, so a steep stretch takes its time and the pull-out at its foot stays gentle.
  const steep=new Float64Array(NODES+1),first=Math.hypot(1,slope);for(let i=1;i<=NODES;i++){const s=(i-.5)*ds,share=1-smooth(run-5,run-1,s);steep[i]=Math.hypot(1,(ys[i]!-ys[i-1]!)/ds*share);}
  const pace=(s:number,cruise:number):number=>{const v=speed*first+(cruise-speed*first)*smooth(0,30,s);return TOUCH_SPEED+(v-TOUCH_SPEED)*smooth(-3,17,run-s);};
  const clock=new Float64Array(NODES+1),time=(cruise:number):number=>{clock[0]=0;for(let i=1;i<=NODES;i++){const a=(i-1)*ds,b=Math.min(run,i*ds);clock[i]=clock[i-1]!+(b>a?(b-a)*steep[i]!/pace((a+b)*.5,cruise):0);}return clock[NODES]!;};
  let along=0;for(let i=1;i<=NODES;i++)along+=ds*steep[i]!;
  const target=clamp(along/11.6+Math.max(0,start.y-end.y)/30,5,17)-RUN_TIME-SQUAT;let low=6,high2=26;
  for(let i=0;i<24;i++){const middle=(low+high2)*.5;if(time(middle)>target)low=middle;else high2=middle;}
  // From very high up even the fastest glide takes longer than the target. It gets that time, or the end of the path would be cut off.
  const flightTime=time(high2),touchdown=flightTime,duration=Math.max(5,flightTime+RUN_TIME+SQUAT),path=new Float64Array((SAMPLES+1)*3);
  const travelled=(t:number):number=>{
    if(t<touchdown){let k=0;while(k<NODES-1&&clock[k+1]!<=t)k++;const span=clock[k+1]!-clock[k]!,from=k*ds;return from+(span>0?(t-clock[k]!)/span:0)*(Math.min(run,from+ds)-from);}
    const u=Math.min(RUN_TIME,t-touchdown),rest=clamp(t-touchdown-RUN_TIME,0,SQUAT);
    return run+TOUCH_SPEED*(u-RUN_SLOWING*u*u/(2*RUN_TIME)+(1-RUN_SLOWING)*(rest-rest*rest/(2*SQUAT)));
  };
  const at=(values:Float64Array,s:number):number=>{const f=clamp(s/ds,0,NODES),i=Math.min(NODES-1,Math.floor(f)),u=f-i,b=values[i]!,c=values[i+1]!,a=i?values[i-1]!:2*b-c,d=values[Math.min(NODES,i+2)]!;return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));};
  for(let i=0;i<=SAMPLES;i++){const s=travelled(duration*i/SAMPLES);path[i*3]=at(xs,s);path[i*3+1]=at(ys,s);path[i*3+2]=at(zs,s);}
  path.set([start.x,start.y,start.z],0);path.set([end.x,end.y,end.z],SAMPLES*3);
  return {start:{...start},end,path,duration,touchdown,name:site.name,crowded};
}

/** Caller-owned output keeps the animation path allocation-free. Progress is clamped at both ends. */
export function landingPosition(plan:LandingPlan,progress:number,out:Point):Point {
  const f=clamp(progress,0,1)*SAMPLES,i=Math.min(SAMPLES-1,Math.floor(f)),u=f-i,p=plan.path;
  const at=(axis:number):number=>{const b=p[i*3+axis]!,c=p[(i+1)*3+axis]!,a=i?p[(i-1)*3+axis]!:2*b-c,d=p[Math.min(SAMPLES,i+2)*3+axis]!;return u===0?b:u===1?c:b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));};
  out.x=at(0);out.y=at(1);out.z=at(2);return out;
}

export interface LandingPose {spread:number;arms:number;legs:number;ground:number;flare:number;sink:number;push:number;phase:number;gait:number;hind:number;front:number;/** Close enough for the feet to feel for the grass. */near:boolean;}
/** The body follows the time left to the grass, not a share of the whole descent: glide, rear up, touch, sink, hop, stand. */
export function landingPose(plan:LandingPlan,elapsed:number):LandingPose {
  // Hops count distance, not time, so a foot on the grass never has to stretch after the body.
  const t=elapsed-plan.touchdown,u=clamp(t/RUN_TIME,0,1),hops=(u-RUN_SLOWING*u*u*.5)/(1-RUN_SLOWING*.5),stopped=clamp((t-RUN_TIME)/SQUAT,0,1);
  return {
    // The legs swing under first, the arms sweep round ahead of the chest and down, and the membrane goes slack last.
    spread:1-smooth(-.10,.52,t),arms:1-smooth(-.40,.36,t),legs:1-smooth(-.52,-.03,t),ground:smooth(-.02,.46,t),
    flare:smooth(-1.15,-.28,t)*(1-smooth(-.04,.42,t)),sink:smooth(-.02,.11,t)*(1-smooth(.11,.36,t)),
    push:-.75*smooth(0,.10,t)*(1-smooth(.18,.5,t))-.8*smooth(RUN_TIME-.05,RUN_TIME+.05,t),
    // From the landing of the hind feet, through the hops, to the next moment when all four feet stand.
    phase:HIND_LANDING+.012+(HOPS+.033)*hops,gait:smooth(.04,.26,t)*(1-.75*stopped),
    hind:smooth(-.14,-.01,t),front:smooth(.16,.36,t),near:t>-.16,
  };
}

/** Lowest height at which a trailing view clears the trees and boulders beside the approach; -Infinity where there is nothing to clear. */
export function overTrees(plan:LandingPlan,x:number,z:number,obstacles:readonly Obstacle[]):number {
  let height=-Infinity;
  for(const o of obstacles){
    const away=Math.hypot(x-o.x,z-o.z);if(away>11||o.radius>2.6)continue;
    const tree=spreadOf(o,Math.hypot(o.x-plan.end.x,o.z-plan.end.z)),near=away/(tree.reach+3);
    if(near<1&&tree.height<40)height=Math.max(height,terrainHeight(o.x,o.z)+(tree.height+1.4)*(1-near*near));
  }
  return height;
}

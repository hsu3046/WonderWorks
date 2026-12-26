// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {PerspectiveCamera,Vector3 as V} from 'three';
import {lookout,sights} from './lookout.ts';
import {distanceAt,Walk,onFoot} from './trail.ts';
import {clamp,mix,smooth,TOP} from './land.ts';

export const stops=['개울가','뿌리','나무 장식','꼭대기 별','숲 위'] as const;
export type Pose={eye:V;subject:V;wide:number;aperture:number;focus:number};
function pose(eye:V,subject:V,wide=54,aperture=0,focus=20):Pose {
  return {eye,subject,wide,aperture,focus};
}

export function frame(place:number,feature:V,t:number,aspect:number) {
  const narrow=1-smooth(.48,1.05,aspect);
  const slim=clamp((.47-aspect)*2.46);
  const a=Math.sin(t*.157),b=Math.sin(t*.245),c=Math.sin(t*.105);
  switch(place) {
    case 1:return pose(new V(1.8+.79*a,3.25+b*.15,52.4+.49*c),
      new V(-.92,8.35+.24*b,27.5),49+16*narrow,.19,23);
    case 2:return pose(feature.clone().add(new V(2.4+1.1*a,-.63+b*.29,9.72+.48*c+narrow*2.3)),
      feature.clone().add(new V(.12*a,-.54+.06*c,0)),54+9*narrow+slim*17,.81,10.85+narrow*2.3);
    case 3:return pose(new V(2.1+4.1*a,151.1+.72*b,30+1.3*c+narrow*6),
      new V(0,TOP-2.1+.74*c,0),51+6*narrow,.24,33+narrow*6);
    case 4:return pose(new V(-96+12*a,162+6*b,160+6*c),new V(0,87+2*b,0),58+narrow*14+slim*18,.06,142);
    default:return pose(new V(1.25*a,6.7+.21*b,201+1.74*c),new V(0,58.1+.86*b,0),54+narrow*11+slim*19,0,194);
  }
}
export function bridge(from:Pose,to:Pose,u:number):Pose{
  const k=smooth(0,1,u);
  const full=from.eye.distanceTo(to.eye);
  const lift=Math.sin(Math.PI*k)*smooth(1,10,full);
  const eye=from.eye.clone().lerp(to.eye,k);
  const subject=from.subject.clone().lerp(to.subject,k);
  // Pull away from the lowest, longest bough before climbing past it. While descending, keep
  // the flight over open water and below the arch of the trees round the starting point.
  const climb=Math.abs(to.eye.y-from.eye.y);
  const summit=smooth(28,103,climb);
  const near=1-smooth(70,135,Math.max(to.eye.z,from.eye.z));
  eye.z+=lift*(near*(3+summit*24)+8*summit);
  eye.x+=lift*4.2*summit;
  eye.y+=lift*(1.42+Math.min(7,climb*.051))*smooth(15,69,full);
  if(Math.max(from.eye.z,to.eye.z)>180&&Math.min(from.eye.x,to.eye.x)<-32){
    eye.x*=mix(1,smooth(33,120,eye.y),smooth(0,.6,lift));
  }
  const aperture=mix(from.aperture,to.aperture,k)*(1-lift);
  return pose(eye,subject,mix(from.wide,to.wide,k),aperture,mix(from.focus,to.focus,k));
}
// The optional flight loops above the walk. The two filmed cuts live in cinema.ts.
const itinerary=[[0,6],[13,19],[24,32],[43,50],[59,66],[77,80]] as const;
export const duration=80;
export function journey(t:number,feature:V,aspect:number){
  const stopsAt=itinerary,span=duration;
  const elapsed=((t%span)+span)%span;
  const phase=elapsed*Math.PI*2/span;
  // Periodic sway and pullback are continuous across the loop, including their velocity.
  const sceneTime=Math.sin(phase)*10;
  let i=0;
  while(i+1<stopsAt.length&&elapsed>=stopsAt[i+1][0])i++;
  const place=i%stops.length, next=(i+1)%stops.length;
  const from=frame(place,feature,sceneTime,aspect);
  if(elapsed<=stopsAt[i][1]||i===stopsAt.length-1)return {pose:from,place};
  const u=(elapsed-stopsAt[i][1])/(stopsAt[i+1][0]-stopsAt[i][1]);
  return {pose:bridge(from,frame(next,feature,sceneTime,aspect),u),place:u<.5?place:next};
}

export class View {
  readonly camera=new PerspectiveCamera(54,1,.11,1650);
  readonly walk=new Walk();
  walking=true;
  sight=-1;
  place=0;
  private current:Pose;
  private start?:Pose;
  private manual?:Pose;
  private route?:number;
  private began=0;
  private period=0;
  private yaw=0;
  private pitch=0;
  private zoom=1;
  private readonly arrows=new Set<string>();
  private freeLook=false;
  checkingTracks=false;
  private wasWalking=false;
  private returnLook?:{yaw:number;pitch:number;zoom:number};
  private desired={yaw:0,pitch:0,zoom:1};
  readonly feature:V;
  constructor(feature:V){
    this.feature=feature;
    this.current=onFoot(0,1);
    this.camera.rotation.order='YXZ';
    this.camera.layers.enable(1);
  }
  get touring(){return this.route!==undefined}
  get moving(){return !!this.start||Math.abs(this.desired.yaw-this.yaw)+Math.abs(this.desired.pitch-this.pitch)+Math.abs(this.desired.zoom-this.zoom)>.0001}
  get focus(){return [this.current.focus,this.current.aperture] as const}
  size(aspect:number){this.camera.aspect=aspect}
  observe(i:number){
    const index=(i+sights.length)%sights.length;
    this.enter(distanceAt(sights[index].z));
    this.sight=index;
  }
  enter(distance=this.walk.distance,play=false){
    this.sight=-1;this.walking=true;
    this.route=undefined;this.manual=undefined;this.start=undefined;
    this.walk.seek(distance);
    if(play)this.walk.resume();
    this.clear();
  }
  glanceBack(){
    if(!this.walking||this.sight>=0)return;
    const walk=this.walk,aim=lookAngles(this.current);
    if(this.checkingTracks){
      const last=this.returnLook;
      this.checkingTracks=false;
      this.freeLook=!!last;
      if(this.wasWalking&&!walk.moving&&!walk.end)walk.resume();
      // Restore a manual heading in world space even on the other side of a hairpin.
      const yaw=last?last.yaw-aim.yaw:0,change=this.yaw-yaw;
      this.yaw=yaw+Math.atan2(Math.sin(change),Math.cos(change));
      this.desired={yaw,pitch:last?last.pitch-aim.pitch:0,zoom:last?.zoom??1};
      return;
    }
    this.returnLook=this.freeLook||this.desired.zoom!==1?{
      yaw:aim.yaw+this.desired.yaw,pitch:aim.pitch+this.desired.pitch,zoom:this.desired.zoom,
    }:undefined;
    const back=lookAngles(footprints(this.current,walk,this.camera.aspect));
    const change=back.yaw-aim.yaw-this.yaw;
    this.wasWalking=walk.auto;
    walk.takeOver();this.arrows.clear();
    this.checkingTracks=true;this.freeLook=true;
    this.desired={yaw:this.yaw+Math.atan2(Math.sin(change),Math.cos(change)),
      pitch:back.pitch-aim.pitch,zoom:1};
  }
  resume(){
    this.checkingTracks=false;
    if(!this.walking||this.sight>=0)this.enter();
    this.arrows.clear();this.freeLook=false;
    this.walk.resume();
    // Take the shorter path home after a full turn at the foot of the tree.
    this.yaw=Math.atan2(Math.sin(this.yaw),Math.cos(this.yaw));
    this.desired={yaw:0,pitch:0,zoom:1};
  }
  go(place:number,t:number,instant=false){
    this.arrows.clear();this.freeLook=false;
    // Crossing from the footpath to a high lookout would cut straight through the limbs.
    this.sight=-1;
    if(this.walking){instant=true;this.walk.halt();this.walking=false}
    const target=frame(place,this.feature,t,this.camera.aspect);
    this.place=place;
    this.start=instant?undefined:this.current;
    this.began=t;
    this.period=clamp(this.current.eye.distanceTo(target.eye)*.021,1.23,4.15);
    this.route=undefined;this.manual=undefined;
    this.desired={yaw:0,pitch:0,zoom:1};
    if(instant)this.clear();
  }
  clear(){
    this.checkingTracks=false;
    this.arrows.clear();this.freeLook=false;this.walk.face();
    this.yaw=this.pitch=0;this.zoom=1;
    this.desired={yaw:0,pitch:0,zoom:1};
  }
  run(t:number){
    if(this.touring){this.stay();return}
    this.go(0,t);
    this.route=t;
    if(this.current.eye.distanceTo(frame(0,this.feature,0,this.camera.aspect).eye)<3)this.start=undefined;
  }
  private stay() {
    if(this.touring||this.start)this.manual=this.current;
    this.start=undefined;this.route=undefined;
  }
  releaseKeys(){this.arrows.clear();this.walk.release()}
  arrow(key:string,down:boolean,step=false){
    if(!down){this.arrows.delete(key);return}
    if(this.arrows.has(key))return;
    if(!step)this.arrows.add(key);
    // A short tap still registers, even between frames. Holding two arrows
    // uses the simulation clock below and never depends on OS key repeat.
    this.turn(key==='ArrowLeft'?.049:key==='ArrowRight'?-.049:0,
      key==='ArrowUp'?.037:key==='ArrowDown'?-.037:0);
  }
  turn(x:number,y:number){
    if(this.walking){
      this.walk.takeOver();
      this.freeLook=this.sight<0;
      if(this.freeLook)this.walk.face(-this.camera.rotation.y);
      this.desired.yaw+=x;
      const d=this.current.subject.clone().sub(this.current.eye);
      const base=Math.atan2(d.y,Math.hypot(d.x,d.z));
      this.desired.pitch=clamp(this.desired.pitch+y,-1.51-base,1.545-base);
      return;
    }
    this.stay();
    this.desired.yaw=clamp(this.desired.yaw+x,-.89,.89);
    this.desired.pitch=clamp(this.desired.pitch+y,-.63,.68);
  }
  scale(n:number){
    if(this.walking)this.walk.takeOver();else this.stay();
    this.desired.zoom=clamp(this.desired.zoom*n,.79,2.57);
  }
  update(t:number,dt:number,reduced:boolean,shot?:Pose){
    const {camera}=this;
    if(dt&&!shot&&this.arrows.size){
      const held=(k:string)=>Number(this.arrows.has(k));
      this.turn((held('ArrowLeft')-held('ArrowRight'))*dt*1.58,
        (held('ArrowUp')-held('ArrowDown'))*dt*1.17);
    }
    let target=this.manual??frame(this.place,this.feature,reduced?0:t,camera.aspect);
    if(this.route!==undefined){
      const trip=journey(t-this.route,this.feature,camera.aspect);
      this.place=trip.place;target=trip.pose;
    }
    if(this.start) {
      const u=(t-this.began)/this.period;
      if(u>=1)this.start=undefined;
      else target=bridge(this.start,target,u);
    }
    if(this.walking&&!shot)target=this.sight<0?this.walk.advance(dt,reduced,camera.aspect):lookout(this.sight,camera.aspect,t);
    if(!shot&&this.walking&&this.freeLook){
      // Keep the chosen direction in world space as the path changes course.
      // The guide's glances resume when G is pressed.
      const a=lookAngles(this.current),b=lookAngles(target);
      const dx=a.yaw-b.yaw,dy=a.pitch-b.pitch;
      this.desired.yaw+=dx;this.yaw+=dx;
      this.desired.pitch+=dy;this.pitch+=dy;
    }
    this.current=shot??target;
    const {eye,subject,wide}=this.current;
    const follow=reduced||dt===0?1:1-Math.exp(-dt*(this.checkingTracks?6.4:9.5));
    this.yaw=mix(this.yaw,this.desired.yaw,follow);
    this.pitch=mix(this.pitch,this.desired.pitch,follow);
    this.zoom=mix(this.zoom,this.desired.zoom,follow);
    // Move the eye a little as well as rotating it. This produces real parallax at the stream.
    const orbit=this.walking?0:this.yaw*clamp(6/eye.distanceTo(subject),.012,.62);
    camera.position.copy(eye).sub(subject).applyAxisAngle(AXIS,orbit).add(subject);
    camera.lookAt(subject);
    camera.rotation.y+=this.yaw*(this.walking?1:.56);
    camera.rotation.x=clamp(camera.rotation.x+this.pitch,-1.51,1.545);
    camera.fov=wide;camera.zoom=this.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if(!shot)this.walk.face(this.walking&&this.freeLook&&this.sight<0?-camera.rotation.y:undefined);
  }
}
// Both the live glance and the still camera look down the last few actual
// steps. On clean snow, use the curve of the track as a fallback.
export function footprints(pose:Pose,walk:Walk,aspect:number):Pose{
  const {eye}=pose;
  const p=walk.tracks.behind(eye.x,eye.z)??onFoot(Math.max(0,walk.distance-1.9),aspect,0,walk.side).eye;
  const x=p.x-eye.x,z=p.z-eye.z;
  const angle=Math.hypot(x,z)<.15?lookAngles(pose).yaw+Math.PI:Math.atan2(-x,-z);
  const subject=new V(-Math.sin(angle),Math.tan(-.76),-Math.cos(angle)).multiplyScalar(1.63).add(eye);
  return {...pose,subject,focus:2.2};
}
function lookAngles({eye,subject}:Pose){
  const x=eye.x-subject.x,z=eye.z-subject.z;
  return {yaw:Math.atan2(x,z),pitch:Math.atan2(subject.y-eye.y,Math.hypot(x,z))};
}
const AXIS=new V(0,1,0);

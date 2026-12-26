// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';
import {clamp,ground,mix,smooth} from './land.ts';
import {creatures} from './habitat.ts';

const wrap=(v:number,period:number)=>v-Math.floor(v/period)*period;
const angle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const pulse=(u:number)=>Math.sin(Math.PI*clamp(u))**2;
const pulseAt=(t:number,start:number,length:number)=>pulse((t-start)/length);
const burst=(t:number,period:number,width:number)=>pulse(wrap(t,period)/width);

// Four independent beats of a short foraging run. Sample the ground once at
// each footprint. A paw never interpolates through a slope on the way down.
const paths=creatures.filter(a=>a.name==='hare').map(({p,size,yaw},i)=>{
  const side=i%2?-1:1;
  const landings=[[0,0],[.07,.289],[.36,.142],[.22,-.184],[0,0]].map(([x,z])=>{
    const k=size*2.61;
    const q=new V(x*side*k,0,z*k).applyAxisAngle(new V(0,1,0),yaw).add(p);
    q.y=ground(q.x,q.z);
    return q;
  });
  const starts=[.58,2.32,3.23,4.11];
  const legs=starts.map((start,k)=>{
    const a=landings[k],b=landings[k+1];
    // A small hop, a high bound, then two lighter beats. Choose flight
    // time from the vertical impulse. Horizontal travel varies independently.
    const height=[.211,.326,.256,.206][k]*(.63+.37*size/.56)*(1+.047*Math.sin(i*5+k));
    const duration=Math.sqrt(8*height/9.81);
    return {a,b,start,duration,heading:Math.atan2(b.x-a.x,b.z-a.z)};
  });
  return {legs,yaw,period:[8.64,7.73,8.04,7.92,8.37][i],delay:[.14,3.26,1.74,1.57,6.58][i]};
});

export function bound(i:number,time:number){
  const {legs,yaw,period,delay}=paths[i],t=wrap(time+delay,period);
  let k=0;
  while(k+1<legs.length&&t>=legs[k+1].start-.19)k++;
  const {a,b,start,duration,heading}=legs[k],local=t-start;
  const f=clamp(local/duration);
  const landed=local>=duration;
  const previous=legs[(k+legs.length-1)%legs.length];
  const contact=landed?local-duration:t-previous.start-previous.duration+(k===0?period:0);
  const takeoff=pulseAt(local,-.24,.233),settle=pulseAt(contact,0,.247);
  const air=4*f*(1-f);
  // The hocks extend after push-off. The forefeet reach the ground first,
  // then the hind feet swing below the hips as the spine compresses.
  const drive=smooth(-.025,.34*duration,local)*(1-smooth(.38,.72,f));
  const gather=smooth(.37,.82,f)*(landed?1-smooth(.017,.221,contact):1);
  const reach=smooth(.27,.68,f)*(landed?1-smooth(0,.13,contact):1);
  const load=smooth(-.116,.006,local)*(1-smooth(.08,.38,f));
  const groundY=mix(a.y,b.y,f);
  const rise=4.905*duration*duration*f*(1-f);
  const p=a.clone().lerp(b,f);p.y=groundY+rise;
  // Pivot over the haunches before the next push. Do not spin the feet
  // throughout a rest. Most of the change of bearing occurs in the air.
  const from=k?legs[k-1].heading:yaw;
  let direction=from+angle(from,heading)*smooth(-.19,.79*duration,local);
  if(k===legs.length-1&&landed)direction+=angle(heading,yaw)*smooth(.21,.98,contact);
  return {p,groundY,rise,direction,air,phase:f,press:takeoff+.78*settle,contact,
    drive,gather,reach,load,
    landing:landed?b:a};
}

// Irregular holds and saccades with a short double blink. The eyes settle
// before the next glance. Nearby visitors get a look, not a permanent stare.
export function behaviour(index:number,seconds:number,azimuth:number,near:number,alert:number){
  const {name}=creatures[index];
  const t=seconds*(1+.045*Math.sin(57*index))+index*1.764;
  const gaze=wrap(t,8.78);
  const shift=(a:number,b:number)=>smooth(a,a+.27,gaze)-smooth(b,b+.235,gaze);
  const left=shift(.74,1.83),right=shift(3.63,5.77),quick=shift(6.38,6.93);
  const scan=left-.89*right+.63*quick;
  const breath=Math.sin(t*2.83)+.26*Math.sin(t*4.21);
  const hold=clamp(near*(.82-.59*Math.abs(scan))+alert*.48);
  const blink=Math.max(burst(t+1.05,4.13,.197),burst(t+.73,7.46,.142),burst(t+3.81,6.35,.214));
  const listen=burst(t+.27,2.43,.36)-burst(t+1.63,3.22,.25);
  const aim=(rest:number,range:number,natural:number)=>
    mix(natural,clamp(angle(rest,azimuth),-range,range),hold);
  let yaw=0,nod=0,tilt=0,action=0,tail=0,bite=0;
  switch(name){
    case 'owl':{
      yaw=aim(.77,1.41,scan*1.29+.13*Math.sin(t*2.5))+.17*quick;
      nod=.03+.071*breath-.292*burst(t+1.22,5.23,1.15)+alert*.22;
      tilt=.31*shift(1.95,2.94)-.18*right+.07*Math.sin(2.61*t);
      action=burst(t+2.53,6.72,1.1);
      break;
    }
    case 'fox':{
      action=burst(t+1.19,6.63,1.98);
      yaw=aim(.76,.95,.74*scan+.092*Math.sin(t*1.53))-.16*action;
      nod=.035+.084*Math.sin(t*2.19)-.54*action+.17*alert+.031*breath;
      tilt=.15*left-.22*right-.12*listen;
      tail=.53*Math.sin(1.96*t)+.34*Math.sin(3.04*t)+.36*burst(t,4.58,1.14);
      break;
    }
    case 'hare':{
      action=burst(t+1.84,3.35,1.53);
      yaw=aim(.36,.84,.54*scan+.087*breath);
      nod=.045*breath-.387*action+.049*Math.sin(12.4*t)*action+.195*alert;
      tilt=.11*listen-.094*scan;
      tail=burst(t+1.81,1.96,.31);
      break;
    }
    case 'squirrel':{
      // Raise, settle, take two short runs of bites, then look up. Let
      // the jaw lead the tiny recoil instead of shaking the whole head.
      const feed=wrap(t+.31,4.38);
      action=smooth(.24,1.02,feed)*(1-smooth(2.89,3.53,feed));
      bite=pulseAt(feed,1.09,.201)+pulseAt(feed,1.364,.172)+pulseAt(feed,1.591,.219)
        +pulseAt(feed,2.111,.242)+pulseAt(feed,2.408,.191)+pulseAt(feed,2.639,.167);
      const glance=aim(Math.PI,.721,-.371+.49*scan)-.082;
      yaw=mix(glance,.037*Math.sin(3.73*t)-.017,action);
      nod=mix(.134+.046*breath+.114*alert,-.060+.009*Math.sin(4.1*t)+.014*bite,action);
      tilt=(.14*scan+.033*Math.sin(4.7*t))*(1-.82*action);
      tail=.39*Math.sin(t*2.66)+.31*Math.sin(t*4.9)+.77*burst(t,2.14,.54);
    }
  }
  return {yaw,nod,tilt,blink,action,tail,listen,breath,bite};
}

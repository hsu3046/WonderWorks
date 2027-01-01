// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {drop} from '../runtime/nature.ts';
import type {Mixer, Score} from '../runtime/sound.ts';
import {file} from './paths.ts';
import {clamp, ease, type Point} from './route.ts';

export interface Listening {
  x:number; y:number; s:number; yaw:number; water:number;
  screen?:number; pressure?:number; ceiling?:number; wings?:Point;
  walking:boolean; footfall?:number; drop:Point; touch:Point;
}

function bearing(a: Listening, x:number,s:number) {
  const dx=x-a.x, ds=s-a.s;
  const range=Math.hypot(dx,ds);
  const pan=(dx*Math.cos(a.yaw)-ds*Math.sin(a.yaw))/Math.max(2,range);
  return {pan:clamp(pan,-1,1),range};
}

export function compose(m:Mixer):Score<Listening> {
  const cave = m.loop(file('sounds/cave.m4a'),33);
  const falls = m.loop(file('sounds/waterfall.m4a'),16);
  // An independent start phase and a darker pass around the walls avoid
  // coherent comb filtering between the falls and their diffuse return.
  const distant=m.loop(file('sounds/waterfall.m4a'),16);
  distant.speed(.914);
  const samples=(name:string,n:number)=>m.takes(...Array.from({length:n},(_,i)=>file('sounds/'+name+(i+1)+'.m4a')));
  const wade=samples('wade',6), gravel=samples('gravel',4), stone=samples('stone',4);
  const splash=m.takes(...['wash','foam','slosh'].map(name=>file('sounds/'+name+'1.m4a')));
  const flutter=samples('wing',1);
  const air = m.noise({filter:'lowpass',hz:275});
  const current = m.noise({filter:'bandpass',hz:680,q:.74});
  const rinse = m.noise({filter:'bandpass',hz:1450,q:.67});
  let stride=0,side=1,flow=0,target=0,hold=0;
  return (a,b,dt)=>{
    const submerged = a.y < a.water;
    const onSurface = !submerged && a.y-a.water < 1.6;
    const room=ease(2,21,a.ceiling??10);
    const send=.29+.55*room;
    // Footprints of the two sheets at each plunge pool. The second pair
    // falls eighteen metres and remains audible from the upper gallery.
    const first = a.s < 79;
    const left=first?bearing(a,8.86,31.48):bearing(a,-6.4,127.7);
    const right=first?bearing(a,12,30.05):bearing(a,-10.2,126.8);
    const dy=a.y-(first?1.8:-13.8);
    const field=(range:number)=>1/(1+(Math.hypot(range,dy)/(first?12:15))**2);
    const l=field(left.range),r=.39*field(right.range);
    const pan=(left.pan*l+right.pan*r)/(l+r);
    const distance=Math.hypot(Math.min(left.range,right.range),dy);
    const sheltering=first?ease(46,55,a.s):1-ease(95,113,a.s)+ease(140,151,a.s);
    const near=(1-ease(27,51,distance))*(l+r)/1.39;
    const screen=a.screen??0;
    const close=near*(1-.86*sheltering)*(1-.86*screen);
    const depth=clamp((a.water-a.y)*.47);
    const travel=Math.hypot(a.x-b.x,a.s-b.s,a.y-b.y);
    const moving=dt>0 && travel>dt*.28 && travel<1.2;
    const pace=moving?clamp(travel/(5*dt)):0;
    const shelter=.45+.55*ease(45,184,a.s);
    m.muffle(submerged ? 640-291*depth:14500);
    air.level(.036+.049*shelter+(cave.ready?0:.038),.52);
    air.tone(217+63*Math.cos(a.s*.13)-depth*95,.28);
    cave.level(.86-.31*close,.53);
    cave.tone(6900+5110*shelter,.35);
    // Slowly changing wash underneath the short, intermittent transients.
    hold-=dt;
    if(hold<=0){target=Math.random()-.5;hold=.67+2.7*Math.random();}
    flow+=(target-flow)*(1-Math.exp(-dt*1.34));
    falls.level(close*(first?.83:.939)*(1+.121*flow),.19);
    distant.level((1-ease(34,59,distance))*(.115+.28*room+.068*sheltering)/(1+(distance/24)**2),.62);
    distant.tone((620+room*1190+near*1280)*(1-.48*screen),.4);
    distant.pan(-.39*pan,.44);
    falls.pan(pan*.89,.12);
    falls.tone(980+close*(11100+1590*flow),.22);
    current.level((falls.ready?.035:.35)*close+.034*depth,.33);
    current.tone(561-370*depth+440*close,.19);
    current.pan(pan*.43,.22);
    rinse.level(.001+pace*(onSurface?.082:submerged?.086:0)*(1+.36*flow),.21);
    rinse.tone(1190+1300*pace+394*flow,.25);

    if(a.wings && a.wings[2]!==b.wings?.[2] && a.wings[2]>0 && !submerged){
      const hit=bearing(a,a.wings[0],a.wings[1]);
      const level=.41/(1+hit.range*.078);
      flutter({level,pan:hit.pan,echo:send,speed:1.26});
      flutter({level:level*.62,pan:clamp(hit.pan+.54,-1,1),echo:send,speed:1.53,delay:.36});
      let delay=0;
      for(let i=0;i<7;i++){
        m.burst({level:.023+.027*Math.random(),hz:880+i*110,to:317,length:.13,attack:.023,
          delay,pan:clamp(hit.pan+.11*i,-1,1),echo:.52});
        delay+=.074+.092*Math.random();
      }
    }
    if(a.drop[2]!==b.drop[2] && !submerged){
      const hit=bearing(a,a.drop[0],a.drop[1]);
      drop(m,(.012+.019*Math.random())/(1+.13*hit.range),hit.pan);
    }
    if(a.touch[2]!==b.touch[2]) {
      const hit=bearing(a,a.touch[0],a.touch[1]);
      splash({level:.46/(1+.1*hit.range),pan:hit.pan,echo:send,speed:1.12});
      m.burst({level:.078,hz:1530,to:445,length:.24,attack:.009,pan:hit.pan,echo:.21});
      drop(m,.036,hit.pan,.026+.061*Math.random(),.62+.31*Math.random());
      if(Math.random()<.63)drop(m,.024,hit.pan,.103+.12*Math.random());
    }
    if(submerged!==(b.y<b.water) && travel<1.6){
      m.burst({level:.22,hz:submerged?1980:368,to:submerged?328:1800,length:.71,attack:.051,echo:.14});
      for(let i=0;i<5;i++) drop(m,.014+.021*Math.random(),(Math.random()-.5)*1.5,.36*Math.random());
    }
    if(submerged || a.y-a.water<=.16)return;
    if(a.footfall!==undefined){
      if(!a.footfall || a.footfall===b.footfall)return;
    }else{
      if(!a.walking || !moving){stride=0;return;}
      stride+=travel;
      if(stride<.78+.35*pace)return;
      stride=0;
    }
    side*=-1;
    const weight=a.pressure??.78;
    const foot=side*(.075+.081*Math.random());
    const speed=.842+.18*pace+.139*Math.random();
    const strength=(.294+.136*pace)*(.69+.38*weight);
    if(onSurface){
      const waist=1-ease(.73,1.55,a.y-a.water);
      // A soft foot still pushes water. Only the heavier contacts throw
      // enough spray to produce a second sound as the water falls back.
      const wet=wade({level:strength*(.43+.39*weight),pan:foot,echo:send*.88,speed:speed*(1.06-.16*waist)});
      if(waist>.1 && weight>.57){
        splash({level:(.032+.092*waist)*weight,pan:foot*1.55,echo:send*.84,
          delay:.047+.154*Math.random(),speed:.91+.46*Math.random()});
      }else if(waist<=.1)gravel({level:.093*weight,pan:foot,echo:send,speed});
      if(!wet)m.burst({level:.076*weight,hz:1680+440*Math.random(),to:520,length:.25+.17*Math.random(),attack:.021,pan:foot,echo:send});
      if(Math.random()<.33*weight)drop(m,.007+.009*Math.random(),foot,.108+.21*Math.random());
    }else{
      const calcite=a.s>66 && a.s<86;
      const incline=(a.s>52 && a.s<66) || (a.s>88 && a.s<116);
      const material=incline?gravel:stone;
      const loaded=material({level:strength*(calcite?.95:1),pan:foot,echo:send,speed:speed*(calcite?1.13:incline?.96:.89)});
      if(a.y-a.water<2.02)wade({level:.117,pan:foot,echo:send,speed:1.22});
      m.burst({level:loaded?.049:.145,hz:174+Math.random()*44,to:119,attack:.011,length:.195,pan:foot,echo:send});
      if(calcite)m.strike({level:.018,hz:1030+Math.random()*80,to:960,length:.065,pan:foot,echo:send,delay:.014});
      if(!loaded)m.burst({level:.059,hz:1450+Math.random()*420,to:650,attack:.016,length:.14,pan:foot,echo:.27,delay:.034});
    }
    // Travel to the ceiling and back, followed by the diffuse convolved tail.
    m.burst({level:(.017+.023*room)*weight,hz:onSurface?920+460*Math.random():640,to:287,attack:.014,length:.22+.14*room,
      delay:.019+2*clamp(a.ceiling??10,2,34)/343,pan:-foot*2,echo:send});
  };
}

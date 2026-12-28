// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {C,limit} from './solar.ts';

export const presets=[.009,18,3200,limit];
export const cruiseSteps=[5,10,25,50,75];
export const detents=[0,2500,5106,15000];
// Keep the fine dial scale for manual input. Give all nine main marks
// equal room on screen so the 5% and 10% stops can be hit on a phone.
export const stops=[...detents.slice(0,3),...cruiseSteps.map(p=>5000+100*p),15000];
export function railPosition(speed:number){
  const tick=dialFor(speed);
  const i=stops.findIndex(stop=>stop>=tick);
  return i<=0?0:i-1+(tick-stops[i-1])/(stops[i]-stops[i-1]);
}
export function railSpeed(position:number){
  const x=Math.max(0,Math.min(stops.length-1,position)),i=Math.floor(x);
  if(Math.abs(x-Math.round(x))<=.19)return speedAt(stops[Math.round(x)]);
  return speedAt(Math.round(stops[i]+(x-i)*(stops[i+1]-stops[i])));
}
export function constrain(value:number){
  return Math.max(presets[0],Math.min(limit,value));
}

// A linear dial in fractions of c above cruise. The two logarithmic sections
// reserve usable travel for formation flying and planetary orbits.
export function speedAt(tick:number){
  if(tick>=detents[2]+1)return constrain(C*(tick-5000)/10000);
  const i=tick<=detents[1]?0:1;
  const f=(tick-detents[i])/(detents[i+1]-detents[i]);
  if(f===1)return presets[i+1];
  return constrain(presets[i]*Math.pow(presets[i+1]/presets[i],f));
}
export function dialFor(speed:number){
  if(speed>presets[2])return Math.max(detents[2]+1,Math.round(5000+speed*10000/C));
  const i=speed<=presets[1]?0:1;
  const f=Math.log(constrain(speed)/presets[i])/Math.log(presets[i+1]/presets[i]);
  return Math.round(detents[i]+f*(detents[i+1]-detents[i]));
}
export function adjust(speed:number,direction:number,fine:boolean){
  const sign=Math.sign(direction);
  if(!sign)return speed;
  if(fine){
    if(speed>presets[2]||speed===presets[2]&&sign>0){
      const fraction=speed/C*10000;
      const next=sign>0?Math.floor(fraction+1e-8)+1:Math.ceil(fraction-1e-8)-1;
      return Math.max(presets[2],constrain(next*C/10000));
    }
    if(speed<=presets[0]&&sign<0)return presets[0];
    return speedAt(Math.max(0,dialFor(speed)+sign));
  }
  const step=speed>=presets[2]?100:125;
  let dest=dialFor(speed)+step*sign;
  if(speed>=presets[2]){
    const units=speed/C*100;
    dest=5000+100*(sign>0?Math.floor(units+1e-9)+1:Math.ceil(units-1e-9)-1);
    if(speed===presets[2]&&sign<0)dest=detents[2]-125;
  }
  // Catch a preset exactly, even if the last change was a numeric entry.
  const from=dialFor(speed);
  for(const tick of detents)if((tick-from)*sign>0&&(dest-tick)*sign>0)dest=tick;
  return speedAt(Math.max(0,Math.min(15000,dest)));
}
// Integrated key travel in real seconds. Small taps give fine control,
// longer holds span the orders of magnitude between docking and cruise.
// Above 10% c use constant percentage points per second for a smooth finish.
export function thrustSpeed(speed:number,dir:number,held:number,dt:number){
  if(!dir||dt<=0)return speed;
  const travel=(t:number)=>.34*t+1.56*(t+.68*Math.expm1(-t/.68));
  const join=C*.1;
  const value=Math.max(speed,presets[0])/join;
  const position=(value<1?Math.log(value):value-1)+dir*(travel(held+dt)-travel(held));
  const next=join*(position<0?Math.exp(position):position+1);
  return next<presets[0]&&dir<0?0:constrain(next);
}
export function clockCap(speed:number){
  if(speed<=presets[1])return 1;
  if(speed<=presets[2])return Math.pow(30,Math.log(speed/18)/Math.log(3200/18));
  return 30*Math.pow(60,(speed-3200)/(limit-3200));
}
export function readSpeed(speed:number){
  if(speed<1)return +(speed*1000).toFixed(3)+' m/s';
  if(speed<=3200)return +speed.toFixed(3)+' km/s';
  return '광속의 '+Number((100*speed/C).toFixed(4))+'%';
}

// Choose units at the visible precision. On a deceleration the residual
// velocity can stay slightly above the cruise preset for several frames.
export function velocityReading(speed:number){
  if(speed<1)return [(speed*1000).toFixed(1),'m/s'] as const;
  const km=speed.toFixed(2);
  if(Number(km)<=presets[2])return [km,'km/s'] as const;
  return [(speed/C*100).toFixed(4),'% c'] as const;
}

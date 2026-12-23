// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const finishes = [
  {name:'Cosmos',tag:'01 / CLASSIC HOLO',detail:'Tiny constellations caught in a shifting spectrum.',family:'cosmos'},
  {name:'Spectrum',tag:'02 / RAINBOW',detail:'Broad bands of colour, travelling against the light.',family:'spectrum'},
  {name:'Starlight',tag:'03 / STAR FOIL',detail:'A field of prismatic stars beneath a polished surface.',family:'starlight'},
  {name:'Crystalline',tag:'04 / SHATTERED ICE',detail:'Fractured facets that catch light from every direction.',family:'crystalline'},
  {name:'Contour',tag:'05 / ETCHED FOIL',detail:'Fine, flowing grooves with an iridescent metallic finish.',family:'contour'},
  {name:'Gilded',tag:'06 / GOLD RARE',detail:'Warm gold, fine glitter and a deep, engraved lustre.',family:'gilded'},
  {name:'Swirl',tag:'07 / ORBITAL RAINBOW',detail:'A circular spectrum that rolls around a pool of light.',family:'swirl'},
  {name:'Bursts',tag:'08 / RADIANT FOIL',detail:'Small sunbursts with individually flashing metallic rays.',family:'bursts'},
  {name:'Glitter',tag:'09 / DIAMOND DUST',detail:'Dense, fine facets that scintillate as you tilt.',family:'glitter'},
] as const;
export type Zone = 'full'|'art'|'reverse';
export interface Settings {finish:number;intensity:number;scale:number;glare:number;grain:number;edge:number;frame:number;tint:string;tilt:number;zone:Zone;top:number;bottom:number;left:number;right:number;motion:boolean;compare:boolean;}
export const defaults=():Settings=>({finish:0,intensity:.72,scale:1,glare:.38,grain:.45,edge:.45,frame:.02,tint:'#e2e6ec',tilt:24,zone:'full',top:.16,bottom:.64,left:.075,right:.925,motion:false,compare:false});
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
/** What the studio reopens with. `card` is a collection id; `picture` names the visitor's own image. */
export interface PrismDraft {settings:Settings;card:string|null;picture:string|null;name:string;}
const text=(value:unknown,limit:number)=>typeof value==='string'?value.slice(0,limit):null;
export function validateDraft(value:unknown):PrismDraft{
  const draft=(value??{}) as Record<string,unknown>,raw=draft.settings as Record<string,unknown>;
  const number=(key:keyof Settings,min:number,max:number)=>{
    const v=raw[key];if(typeof v!=='number'||!Number.isFinite(v))throw new Error(`Invalid ${key}`);
    return clamp(v,min,max);
  };
  if(!Number.isInteger(raw.finish)||!finishes[raw.finish as number])throw new Error('Invalid finish');
  if(typeof raw.tint!=='string'||!/^#[0-9a-f]{6}$/i.test(raw.tint))throw new Error('Invalid tint');
  if(!['full','art','reverse'].includes(raw.zone as string))throw new Error('Invalid zone');
  const [left,top,right,bottom]=region(number('top',0,1),number('bottom',0,1),number('left',0,1),number('right',0,1));
  return {
    settings:{...defaults(),finish:raw.finish as number,tint:raw.tint,zone:raw.zone as Zone,left,top,right,bottom,
      intensity:number('intensity',0,1),scale:number('scale',.5,1.8),glare:number('glare',0,1),grain:number('grain',0,1),
      edge:number('edge',0,1),frame:number('frame',0,.1),tilt:number('tilt',0,32)},
    card:text(draft.card,40),picture:text(draft.picture,80),name:text(draft.name,200)||'Your image',
  };
}
export function imageAddress(value:string):string{
  let u:URL;try{u=new URL(value.trim());}catch{throw new Error('Enter a complete image URL, starting with https://.');}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('Use a public HTTP or HTTPS image address.');
  return u.href;
}
export function region(top:number,bottom:number,left:number,right:number):[number,number,number,number]{
  const t=clamp(top,0,.95),l=clamp(left,0,.95);
  return [l,t,clamp(right,l+.02,1),clamp(bottom,t+.02,1)];
}

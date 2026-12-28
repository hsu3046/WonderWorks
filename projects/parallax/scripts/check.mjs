import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {Sky,bodies,earth,moon,limit,C,begin,end} from '../src/solar.ts';
import {advance,profile,transfer,arrival,progress} from '../src/flight.ts';
const load=name=>readFileSync(new URL('../public/'+name,import.meta.url)).buffer;
const sky=new Sky(load('de440.bin'),load('satellites.bin'));
const t=(2461041.5-2451545)*86400;
// Geometric, Earth-centred ICRF vectors at JD 2461041.5 TDB (JPL Horizons DE441).
const ref=JSON.parse(readFileSync(new URL('./reference.json',import.meta.url),'utf8'));
for(const [id,xyz] of Object.entries(ref)){
 const error=sky.at(Number(id),t).sub(sky.at(399,t)).distanceTo(new Vector3(...xyz));
 console.log(id,'vs Horizons (m)',(error*1000).toFixed(4));
 assert(error<(id==='301'?.01:.001));
}
for(const b of bodies)for(const ms of [begin,end])assert(Number.isFinite(sky.pos(b,ms).length()));
for(const gentle of [true,false])for(const d of [320000,1e8,4e9]){
 const f=profile(d,gentle);
 assert(f.peak<=limit+1e-8&&f.peak<C&&f.duration>d/C&&f.duration>f.proper);
 assert.equal(f.state(d).v,0);
 let prev=0;
 for(let i=0;i<=1000;i++){
   const s=progress(i/1000,d,earth.r,moon.r), v=f.state(s);
   assert(s>=prev&&v.v<C&&v.tau<=v.t+1e-8);
   prev=s;
 }
}
let count=0;
for(const ms of [Date.UTC(2026,11,27,15),Date.UTC(2030,6,1)])for(const gentle of [true,false]){
 for(const a of bodies)for(const b of bodies)if(a!==b){
   const from=sky.pos(a,ms).add(arrival(sky,a,ms));
   try{
   const f=transfer(sky,from,b,ms,gentle);
   assert(f.point(f.length).distanceTo(sky.pos(b,ms+f.duration*1000).add(f.offset))<.01);
   for(let i=0;i<=160;i++){
    const s=progress(i/160,f.length,a.r,b.r), p=f.point(s);
    for(const body of bodies)assert(p.distanceTo(sky.pos(body,ms+f.state(s).t*1000))>body.r,'crosses '+body.name);
   }
   const phase=advance(f,.14,.25,1,10,a.r);
   assert(Math.abs(f.state(progress((phase-.14)/.86,f.length,a.r,b.r)).t-.25)<.00001);
   assert.equal(advance(f,phase,0,1,10,a.r),phase);
   count++;
   }catch(e){console.error(a.key,b.key,gentle,e.message);process.exitCode=1}
 }
}
console.log(count,'routes');

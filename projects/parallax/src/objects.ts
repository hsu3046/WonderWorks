// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Matrix3,Matrix4, Quaternion, Vector3 as V} from 'three';
import {bodies,earth,north,rad,sun,tdb,J2000,type Body,type Sky} from './solar.ts';

import {nearEarth,dragLimit,type Propagator} from './sgp4.ts';
import {naturalMoons,type Natural} from './moons.ts';
import {Passage} from './encounters.ts';
import {Terrain} from './terrain.ts';
import {toJ2000} from './teme.ts';

export const AU=149597870.7;
export const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
export const tilt=23.4392911*rad;
export type Kind='rock'|'sat'|'debris'|'stage'|'panel'|'foil'|'body'|'moon';
type Row=[Kind,number,string,number,number,number,number,number,number,number,number,number,number?];
export type Contact={
  natural?:Natural,
  kind:Kind,id:number,name:string,r:number,p:V,flyby?:true,body?:Body,vehicle?:'iss'|'hst',profile?:'broadband'|'compact',aliases?:string,fragment?:V,local?:V,spin?:V,
  sgp?:Propagator,solution?:'SGP4'|'모의 궤도'|'2체 근사',
  orbit?:{epoch:number,m:number,n:number,e:number,A:V,B:V}
};
export function seeded(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// Bounding radius divided by volume-equivalent radius of each printable mesh.
const extents:Record<number,number>={20000004:1.062586,20101955:1.126957,20000433:2.04615,
  20025143:1.832651,20004179:1.904683,20000216:1.999448};
function orbit([kind,id,name,epoch,a,e,i,node,w,m,n,r,bstar]:Row):Contact{
  const axis=(v:V)=>v.applyAxisAngle(Z,w*rad).applyAxisAngle(X,i*rad).applyAxisAngle(Z,node*rad)
    .applyAxisAngle(X,kind==='rock'?tilt:0);
  const sgp=bstar===undefined?undefined:nearEarth({inclination:i,node,e,perigee:w,anomaly:m,motion:n/360,bstar});
  return {kind,id,name,sgp,r:r*(kind==='rock'?extents[id]??1:1),p:new V(),orbit:{epoch,m:m*rad,n:n*rad/86400000,e,
    A:axis(new V(a,0,0)),B:axis(new V(0,a*Math.sqrt(1-e*e),0))}};
}
export function propagate(o:Contact,ms:number,origin:V){
  const {epoch,m,n,e,A,B}=o.orbit!;
  const M=(m+(ms-epoch)*n)%(2*Math.PI);
  let E=M;
  for(let i=0;i<8;i++){
    const diff=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    E-=diff;if(Math.abs(diff)<1e-12)break;
  }
  o.p.copy(origin).addScaledVector(A,Math.cos(E)-e).addScaledVector(B,Math.sin(E));
}
export function satellitePosition(o:Contact,ms:number,frame:Matrix3,out:V){
  const {epoch,A,B,m,n,e}=o.orbit!;
  const t=(ms-epoch)/60000;
  if(o.sgp?.(t,out)){
    out.applyMatrix3(frame);
    return Math.abs(t)<=dragLimit?'SGP4':'모의 궤도';
  }
  const mean=(m+(ms-epoch)*n)%(Math.PI*2);
  let E=mean;
  for(let j=0;j<10;j++){
    const correction=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
    E-=correction;
    if(Math.abs(correction)<1e-12)break;
  }
  out.copy(A).multiplyScalar(Math.cos(E)-e).addScaledVector(B,Math.sin(E)).applyMatrix3(frame);
  return '2체 근사';
}
export const parking=earth.r+735;
export class Traffic {
  sky:Sky;
  terrain:Terrain;
  planets:Contact[]=bodies.map(body=>({body,id:body.id,name:body.name,r:body.r,kind:'body',p:new V()}));
  moons:Contact[]=[];
  worlds:Contact[];
  rocks:Contact[]=[];
  artificial:Contact[]=[];
  spacecraft:Contact[]=[];
  nearby:Contact[]=[];
  fragments:Contact[]=[];
  // Fictional localized breakup in the main belt. Not the observed P/2013 R3.
  cluster=orbit(['rock',-900,'분열 소행성군',Date.UTC(2026,0,1),2.54*AU,.079,4.6,28,42,116,.2435,.16]);
  all:Contact[];
  passage=new Passage();
  origin=new V();
  pose=new Quaternion();
  initial=new Quaternion();
  axis=new V();
  up=new V();
  epoch=0;
  age=0;
  last=NaN;
  satelliteFrame=new Matrix3();
  constructor(sky:Sky,source:ArrayBuffer,ms:number,terrain=new Terrain()){
    this.sky=sky;this.terrain=terrain;
    if(sky.satellites)this.moons=naturalMoons.map(natural=>({
      natural,id:natural.id,kind:'moon',r:natural.r,p:new V(),name:natural.name,
      aliases:natural.key+' '+this.planets.find(c=>c.id===natural.parent)!.name
    }));
    this.worlds=[...this.planets,...this.moons];
    for(const row of JSON.parse(new TextDecoder().decode(source)) as Row[]){
      const entry=orbit(row);
      if(entry.kind==='sat'){
        if(entry.name.startsWith('STARLINK-')){entry.profile='broadband';entry.r=.0082}
        if(/^(LEMUR-|FLOCK |CUBE)/.test(entry.name)){entry.profile='compact';entry.r=.00034}
      }
      (entry.kind==='rock'?this.rocks:this.artificial).push(entry);
    }
    // These particular GP rows occupy the same orbit as Zarya in this snapshot.
    const station=this.artificial.find(c=>c.id===25544)!;
    const components=this.artificial.filter(c=>[26700,100882,101527].includes(c.id));
    station.aliases=[station.name,...components.map(c=>c.name+' '+c.id)].join(' ');
    station.vehicle='iss';station.r=.06618;station.name='ISS 국제우주정거장';
    const hubble=this.artificial.find(c=>c.id===20580)!;
    hubble.vehicle='hst';hubble.r=.00856;hubble.name='허블 우주망원경 · HST';hubble.aliases='Hubble';
    this.spacecraft=this.artificial.filter(c=>!components.includes(c));
    const rand=seeded(29123);
    const add=(kind:Kind,name:string,x:number,y:number,z:number,r:number,spin=0)=>{
      this.nearby.push({kind,name,p:new V(),id:-this.nearby.length-1,r:r/1000,
        local:new V(x,y,z).multiplyScalar(.001),spin:new V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(spin*.001)});
    };
    // Staged co-orbiting inspection site, specified in metres in the starting camera frame.
    add('sat','Aster 01',-14.2,3.3,-46,9);
    add('stage','상단 로켓',23,-5,-73,6,.1);
    add('panel','분리된 태양 전지판',7,3.7,-25,1.8,.055);
    add('sat','Aster 02',91,30,-220,8);
    add('foil','단열재',-3.1,-3.1,-14,.51,.04);
    add('debris','탱크 파편',1.7,3.75,-19,.47,.04);
    for(let i=0;i<56;i++){
      const d=24+rand()*210,theta=rand()*Math.PI*2;
      add(i%4===0?'foil':'debris','파편 '+(i+1),Math.cos(theta)*d*(.1+rand()*.66),Math.sin(theta)*d*(.1+rand()*.32),-d,
          .09+rand()**2*.49,.12);
    }
    // Keep the inspection corridor clear of the solar array at departure.
    for(const piece of this.nearby.slice(6)){
      const v=piece.local!,x=v.x/-v.z,y=v.y/-v.z;
      if(x>-.45&&x<.02&&Math.abs(y-.07)<.11)v.y+=-.2*v.z;
    }
    this.fragments.push(this.cluster);
    for(let i=1;i<=180;i++){
      const v=new V(rand()-.5,rand()-.5,rand()-.5).normalize().multiplyScalar(1+4*rand());
      v.z*=.7;
      if(v.length()<.88)v.setLength(.88);
      const r=i<20?.035+.078*rand():.007+.051*rand()**2;
      if(this.fragments.some(c=>c.fragment && c.fragment.distanceTo(v)<(c.r+r)*1.4))continue;
      this.fragments.push({id:-900-i,kind:'rock',name:'분열편 '+i,r,p:new V(),fragment:v});
    }
    this.all=[...this.worlds,...this.nearby,...this.rocks,...this.spacecraft,...this.fragments];
    this.reset(ms);
  }
  reset(ms:number){
    this.passage.reset();
    this.epoch=ms;
    const light=this.sky.pos(sun,ms).sub(this.sky.pos(earth,ms)).normalize();
    const east=north(earth,ms).cross(light).normalize();
    this.up.copy(light).multiplyScalar(.73).addScaledVector(east,.68).normalize();
    const ahead=light.negate().projectOnPlane(this.up).normalize().applyAxisAngle(this.up,-.75);
    this.axis.crossVectors(this.up,ahead).normalize();
    this.initial.setFromRotationMatrix(new Matrix4().lookAt(new V(),ahead,this.up));
    this.initial.multiply(new Quaternion().setFromAxisAngle(X,-.36)).multiply(new Quaternion().setFromAxisAngle(Z,.22));
    this.last=NaN;this.update(ms);
  }
  update(ms:number){
    if(this.last===ms)return;
    this.last=ms;this.age=(ms-this.epoch)/1000;
    for(const c of this.planets)c.p.copy(this.sky.pos(c.body!,ms));
    if(this.sky.satellites){
      const t=tdb(ms);
      for(const c of this.moons){
        this.sky.satellites.at(c.id,t,c.p).add(this.sky.at(c.natural!.parent,t));
      }
    }
    const turn=new Quaternion().setFromAxisAngle(this.axis,this.age*Math.sqrt(earth.gm/parking**3));
    const home=this.planets[3].p;
    this.origin.copy(this.up).applyQuaternion(turn).multiplyScalar(parking).add(home);
    this.pose.copy(turn).multiply(this.initial);
    for(const c of this.nearby){
      c.p.copy(c.local!).addScaledVector(c.spin!,Math.sin(this.age*.035)/.035).applyQuaternion(this.pose).add(this.origin);
    }
    propagate(this.cluster,ms,this.planets[0].p);
    for(const c of this.fragments){
      if(c.fragment)c.p.copy(c.fragment).applyAxisAngle(Z,this.age*.00005).add(this.cluster.p);
    }
    // JPL osculating elements have a TDB epoch. GP epochs are UTC.
    const ephemerisTime=J2000+tdb(ms)*1000;
    for(const c of this.rocks)propagate(c,ephemerisTime,this.planets[0].p);
    this.satelliteFrame=toJ2000(ms);
    for(const c of this.artificial){
      c.solution=satellitePosition(c,ms,this.satelliteFrame,c.p);
      c.p.add(home);
    }
  }
}
export const isWorld=(c:Contact)=>!!(c.body||c.natural);
// Allow for irregular shapes, notably Phobos and Hyperion.
export const safe=(c:Contact)=>c.r*(c.body?.key==='saturn'?2.36:c.body?1.02:c.natural?1.4:1.12)+(isWorld(c)?0:.002);
export function describe(c:Contact){
  if(c.natural)return bodies.find(b=>b.id===c.natural!.parent)!.name+'의 자연위성';
  if(c.flyby)return c.kind==='rock'?'모의 암석':c.kind==='sat'?'모의 위성':'모의 잔해';
  if(c.id<=-900)return '모의 소행성 파편';
  if(c.local)return '모의 '+({sat:'위성',stage:'로켓',debris:'파편',foil:'단열재',panel:'패널',body:'',moon:'',rock:''}[c.kind]);
  if(c.vehicle)return c.vehicle==='iss'?'우주정거장':'우주 망원경';
  if(c.kind==='body')return c.body===sun?'항성':c.id===301?'위성':'행성';
  return c.kind==='rock'?'JPL · 소행성':c.kind==='sat'?'인공위성':'우주 쓰레기';
}
export function distance(km:number){
  if(km<1)return (km*1000).toFixed(1)+' m';
  if(km>3000000)return (km/AU).toFixed(3)+' AU';
  return km.toLocaleString('en-US',{maximumFractionDigits:km>100?0:2})+' km';
}
export const readKm=(km:number)=>km>3e6&&km<30e6?Math.round(km).toLocaleString('en-US')+' km':distance(km);
// At inspection speeds a whole km can take minutes. Resolve actual motion
// to a metre in low orbit, then shorten the readout on the way out.
export const altitudeKm=(km:number)=>km<1||km>=1e5?readKm(km):km.toLocaleString('en-US',{
  maximumFractionDigits:km<1000?3:km<10000?2:1
})+' km';

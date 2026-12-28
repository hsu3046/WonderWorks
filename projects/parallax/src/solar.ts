// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {SatelliteTable} from './moons.ts';
import { Matrix4, Quaternion, Vector3 as V } from 'three';

export const J2000 = Date.UTC(2000,0,1,12);
export const begin = Date.UTC(2017,0,1), end = Date.UTC(2051,0,1)-1;
export const rad = Math.PI/180;
export const C = 299792.458;
export const limit = C*.999999;

// J2000/ICRF, km, seconds. PCK00011 pole & prime meridian, GM in km³/s².
function body(id:number, key:string, name:string, r:number, polar:number, gm:number,
              ra:number, dec:number, w:number, spin:number, dra=0, ddec=0){
  return {id,key,name,r,polar,gm,ra,dec,w,spin,dra,ddec};
}
export const bodies=[
  body(10,'sun','태양',695700,695700,132712440041,286.13,63.87,84.176,14.1844),
  body(1,'mercury','수성',2440.53,2438.26,22031.87,281.0103,61.4155,329.5988,6.1385108,-.0328,-.0049),
  body(2,'venus','금성',6051.8,6051.8,324859,272.76,67.16,160.20,-1.4813688),
  body(399,'earth','지구',6378.1366,6356.7519,398600.4355,0,90,190.147,360.9856235,-.641,-.557),
  body(301,'moon','달',1737.4,1737.4,4902.8001,269.9949,66.5392,38.3213,13.17635815,.0031,.013),
  body(4,'mars','화성',3396.19,3376.2,42828.38,317.269202,54.432516,176.049863,350.891982443297,-.10927547,-.05827105),
  body(5,'jupiter','목성',71492,66854,126686534,268.056595,64.495303,284.95,870.536,-.006499,.002413),
  body(6,'saturn','토성',60268,54364,37931207,40.589,83.537,38.90,810.7939024,-.036,-.004),
  body(7,'uranus','천왕성',25559,24973,5793951,257.311,-15.175,203.81,-501.1600928),
  body(8,'neptune','해왕성',24764,24341,6835099,299.36,43.46,249.978,541.1397757)
];
export type Body=typeof bodies[number];
export const [sun,,,earth,moon]=bodies;
export function tdb(ms:number){
  const tt=(ms-J2000)/1000+69.184;
  const g=(357.53+.9856003*tt/86400)*rad;
  return tt+.001657*Math.sin(g)+.000022*Math.sin(2*g);
}

type RecordSet={center:number,start:number,step:number,size:number,data:Float64Array};
export class Sky {
  private sets=new Map<number,RecordSet>();
  readonly satellites?:SatelliteTable;
  constructor(buffer:ArrayBuffer,local?:ArrayBuffer){
    if(local)this.satellites=new SatelliteTable(local);
    const a=new Float64Array(buffer);
    for(let i=0;i<a.length;){
      const [id,center,start,step,size,n]=a.subarray(i,i+6);
      i+=6;
      if(!(size>2 && n>0 && i+size*n<=a.length))throw Error('Invalid ephemeris');
      this.sets.set(id,{center,start,step,size,data:a.subarray(i,i+size*n)});
      i+=size*n;
    }
    for(const b of bodies)this.at(b.id,tdb(begin));
  }
  // Clenshaw evaluation of unrounded SPK type 2 records.
  at(id:number,t:number):V{
    const {center,start,step,size,data}=this.sets.get(id)!;
    const off=Math.floor((t-start)/step)*size;
    if(off<0 || off>=data.length)throw Error('Date outside DE440 subset');
    const x=(t-data[off])/data[off+1], n=(size-2)/3;
    function coord(index:number){
      let a=0,b=0;
      for(let j=index+n-1;j>index;j--){
        const next=data[j]+2*x*a-b;
        b=a;a=next;
      }
      return data[index]+x*a-b;
    }
    const p=new V(coord(off+2),coord(off+2+n),coord(off+2+2*n));
    return center?p.add(this.at(center,t)):p;
  }
  pos(b:Body,ms:number){
    const t=tdb(ms),p=this.at(b.id,t);
    // Add each planet's offset from its system barycentre using the
    // same local solution that supplies the surrounding moons.
    if(this.satellites&&b.id>=4&&b.id<=8)p.add(this.satellites.at(100*b.id+99,t));
    return p;
  }
  satelliteVector(id:number,ms:number){
    const t=tdb(ms),parent=Math.floor(id/100);
    if(!this.satellites)throw Error('No satellite table');
    return this.satellites.at(id,t).sub(this.satellites.at(parent*100+99,t));
  }
}

const lunar=[
  [125.045,-1935.5364525,-3.8787,1.5419,3.561],[250.089,-3871.072905,-.1204,.0239,.1208],
  [260.008,475263.3328725,.07,-.0278,-.0642],[176.625,487269.629985,-.0172,.0068,.0158],
  [357.529,35999.0509575,0,0,.0252],[311.589,964468.49931,.0072,-.0029,-.0066],
  [134.963,477198.869325,0,.0009,-.0047],[276.617,12006.300765,0,0,-.0046],
  [34.226,63863.5132425,0,0,.0028],[15.134,-5806.6093575,-.0052,.0008,.0052],
  [119.743,131.84064,0,0,.004],[239.961,6003.1503825,0,0,.0019],
  [25.053,473327.79642,.0043,-.0009,-.0044]
];
export function attitude(b:Body,ms:number){
  const days=tdb(ms)/86400,t=days/36525;
  let ra=b.ra+b.dra*t, dec=b.dec+b.ddec*t, w=b.w+b.spin*days;
  if(b===earth)w=b.w+b.spin*(ms-J2000)/86400000; // UT1 ≈ UTC
  if(b===moon){
    w-=1.4e-12*days**2;
    for(const [phase,rate,a,d,r] of lunar){
      const theta=(phase+rate*t)*rad;
      ra+=a*Math.sin(theta);dec+=d*Math.cos(theta);w+=r*Math.sin(theta);
    }
  }
  ra*=rad;dec*=rad;
  const pole=new V(Math.cos(ra)*Math.cos(dec),Math.sin(ra)*Math.cos(dec),Math.sin(dec));
  const prime=new V(-Math.sin(ra),Math.cos(ra),0).applyAxisAngle(pole,w*rad);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(prime,pole,prime.clone().cross(pole)));
}
export const north=(b:Body,ms:number)=>new V(0,1,0).applyQuaternion(attitude(b,ms));

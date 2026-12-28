// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three';

// Mean radii in km (JPL Solar System Dynamics). Periods are for drawing the
// map's orbit guides only. All instantaneous positions come from SPK data.
function satellite(id:number,key:string,name:string,r:number,days:number,tint:number,texture=''){
  return {id,key,name,r,days,tint,texture,parent:Math.floor(id/100)};
}
export type Natural=ReturnType<typeof satellite>;
export const naturalMoons=[
  satellite(401,'phobos','포보스',11.08,.31891,0xc8b3a2,'phobos'),
  satellite(402,'deimos','데이모스',6.2,1.26244,0xcfbda8,'deimos'),
  satellite(501,'io','이오',1821.49,1.76914,0xffdd99,'jup1vss2'),
  satellite(502,'europa','유로파',1560.80,3.55118,0xf3ddc3,'jup2vss2'),
  satellite(503,'ganymede','가니메데',2631.20,7.15455,0xdac8b8,'jup3vss2'),
  satellite(504,'callisto','칼리스토',2410.30,16.68902,0xb4aca0,'jup4vss2'),
  satellite(601,'mimas','미마스',198.2,.94242,0xcec6c0,'sat1vss2'),
  satellite(602,'enceladus','엔셀라두스',252.1,1.37022,0xe1f3ff,'sat2vss2'),
  satellite(603,'tethys','테티스',531.1,1.8878,0xdce5e8,'sat3vss2'),
  satellite(604,'dione','디오네',561.4,2.73692,0xe8e5df,'sat4vss2'),
  satellite(605,'rhea','레아',763.5,4.5175,0xd6d3ce,'sat5vss2'),
  satellite(606,'titan','타이탄',2574.76,15.94545,0xf4ae56),
  satellite(607,'hyperion','히페리온',135,21.28,0xb9a48c),
  satellite(608,'iapetus','이아페투스',734.3,79.331,0xd1c8bc,'sat8vss2'),
  satellite(609,'phoebe','포에베',106.5,550.30,0x958a86),
  satellite(705,'miranda','미란다',235.8,1.41348,0xd4d0cc,'ura5vuu2'),
  satellite(701,'ariel','아리엘',578.9,2.52038,0xd2cfcb,'ura1vuu2'),
  satellite(702,'umbriel','움브리엘',584.7,4.14418,0x9b9089,'ura2vuu2'),
  satellite(703,'titania','티타니아',788.9,8.70587,0xb8afaa,'ura3vuu2'),
  satellite(704,'oberon','오베론',761.4,13.46324,0xafa39e,'ura4vuu2'),
  satellite(808,'proteus','프로테우스',208,1.12231,0x958c86),
  satellite(801,'triton','트리톤',1352.6,5.87685,0xf1e3dc,'nep1vuu2'),
  satellite(802,'nereid','네레이드',170,360.133,0xa59c99)
];

type Code={bits:number,base:number,terms:{k:number,w:number}[]};
type Series={order:number,n:number,t:number,step:number,unit:number,length:number,
  data:number,codes:Code[],last:number,coeffs:Float64Array};

// Compressed JPL type 2 position segments. Each record is independent, so
// scrubbing time or moving backwards never integrates accumulated error.
export class SatelliteTable{
  private bytes:Uint8Array;
  private sets=new Map<number,Series>();
  constructor(buffer:ArrayBuffer){
    this.bytes=new Uint8Array(buffer);
    const view=new DataView(buffer);
    let at=5;
    const byte=()=>view.getUint8(at++);
    const word=()=>{const n=view.getUint16(at,true);at+=2;return n};
    const uint=()=>{const n=view.getUint32(at,true);at+=4;return n};
    const real=()=>{const n=view.getFloat64(at,true);at+=8;return n};
    if(new TextDecoder().decode(this.bytes.subarray(0,5))!=='MOON1')throw Error('Invalid satellite data');
    while(at<buffer.byteLength){
      const id=word(),order=word(),n=uint(),t=real(),step=real(),unit=real(),length=uint();
      const codes:Code[]=[];
      for(let j=0;j<order*3;j++){
        const bits=byte(),count=byte(),base=real();
        const terms=Array.from({length:count},()=>({k:byte(),w:real()}));
        if(bits>42||terms.some(term=>term.k>=j))throw Error('Invalid satellite coefficients');
        codes.push({bits,base,terms});
      }
      if(!(order&&n&&step>0&&unit>0&&at+n*length<=buffer.byteLength)
          ||length!==Math.ceil(codes.reduce((a,c)=>a+c.bits,0)/8))throw Error('Incomplete satellite data');
      this.sets.set(id,{order,n,t,step,unit,length,data:at,codes,last:-1,coeffs:new Float64Array(order*3)});
      at+=length*n;
    }
    for(const {id,parent} of naturalMoons){
      if(!this.sets.has(id)||!this.sets.has(parent*100+99))throw Error('Missing satellite '+id);
    }
  }
  // Binary fractions and integer residuals reconstruct each quantised value
  // exactly. Keep the coefficients of the currently occupied segment hot.
  private expand(s:Series,index:number){
    let pos=s.data+index*s.length,carry=0,available=0;
    for(let i=0;i<s.codes.length;i++){
      const {bits,base,terms}=s.codes[i];
      while(available<bits){
        carry+=this.bytes[pos++]*2**available;
        available+=8;
      }
      const div=2**bits;
      let q=base+carry%div;
      carry=Math.floor(carry/div);available-=bits;
      for(const {k,w} of terms)q+=Math.floor(.5+w*s.coeffs[k]);
      s.coeffs[i]=q;
    }
    s.last=index;
  }
  // Positions in ICRF, measured from the corresponding system barycentre.
  at(id:number,seconds:number,out=new V()){
    const s=this.sets.get(id);
    if(!s)throw Error('Missing SPK target '+id);
    const u=(seconds-s.t)/s.step,index=Math.floor(u);
    if(index<0||index>=s.n)throw Error('Outside satellite ephemeris');
    if(index!==s.last)this.expand(s,index);
    const x=2*(u-index)-1;
    for(let axis=0;axis<3;axis++){
      let a=0,b=0;
      for(let j=(s.order-1)*3+axis;j>axis;j-=3){
        const q=s.coeffs[j]+2*x*a-b;b=a;a=q;
      }
      out.setComponent(axis,(s.coeffs[axis]+x*a-b)*s.unit);
    }
    return out;
  }
}

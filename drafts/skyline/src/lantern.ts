// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three'
import {Structure} from './structure'
import {visitor} from './figures'

// The imported core ends at the base of the lantern. Photographs from KPF and
// the 11 m bridge in Lotte's project record establish the split and the scale.
export function lantern(s:Structure){
  const axis=new V(0,1,0)
  const pt=(x:number,y:number,z:number)=>new V(x,y,z).applyAxisAngle(axis,-.39).add(new V(0,0,.29))
  const panel=(key:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const p=(i:number,dy:number)=>pt(x+(i===0||i===3?-1:1)*w/2,y+dy,z+(i<2?1:-1)*d/2)
    for(let i=0;i<4;i++)s.quad(key,p(i,0),p((i+1)%4,0),p((i+1)%4,h),p(i,h))
    s.quad(key,p(0,h),p(1,h),p(2,h),p(3,h))
    s.quad(key,p(3,0),p(2,0),p(1,0),p(0,0))
  }
  const point=(h:number,i:number,side:number,inset=0)=>{
    const f=(h-500)/54.5,r=17.36-f*4.43
    const gap=Math.asin((2.15+f*4.7)/r)
    const a=gap+(Math.PI-2*gap)*i/26
    return pt(side*(r-inset)*Math.sin(a),h,(r-inset)*Math.cos(a))
  }
  s.shell('pewter',499.45,500.7,16.9,17.36)
  for(const sign of [-1,1]){
    for(let j=0;j<=26;j++){
      const p=point(500,j,sign),q=point(554.5,j,sign)
      // Vertical fins and the open void behind them, visible even from the side.
      s.beam('porcelain',p,q,j===0||j===26?.42:.205,8)
      s.beam('silver',point(500,j,sign,.82),point(554.5,j,sign,.82),.13,5)
      if(j===26)break
      for(let k=0;k<11;k++){
        const h=500+k*4.95,y=h+4.95
        s.beam('trim',point(h,j,sign),point(h,j+1,sign),.14)
        if(k<=2||(j>=4&&j<22&&k<=5))
          s.quad('crown',point(h,j,sign),point(h,j+1,sign),point(y,j+1,sign),point(y,j,sign))
        if(k>4){
          const a=point(h,j,sign),b=point(y,j,sign)
          const c=point(y,j+.41,sign),d=point(h,j+.41,sign)
          s.quad('silver',a,d,c,b)
        }
        if(k===10)s.beam('silver',point(554.31,j,sign),point(554.31,j+1,sign),.18)
      }
    }
    for(const z of [-1,1]){
      const truss=(h:number,j:number)=>point(h,z>0?j:26-j,sign,1.06)
      for(let k=0;k<6;k++){
        const h=500.5+k*8.95,y=h+8.95
        if(k<5){
          s.beam('silver',truss(h,0),truss(y,7),.23)
          s.beam('silver',truss(h,7),truss(y,0),.23)
        }
        s.beam('porcelain',truss(y,0),truss(y,10),.27)
        s.beam('pewter',truss(y,6),truss(y,12),.16)
      }
      // Stair towers, safety rails, landings and access to the grating.
      const fixed=(h:number)=>pt(sign*(6.25+(h-500)*.022),h,z*(12.6-(h-500)*.067))
      s.beam('silver',fixed(500),fixed(554),.62,8)
      s.beam('silver',pt(10*sign,501,6*z),pt(8.4*sign,554,5*z),.47)
      s.beam('steel',pt(10*sign,554,5*z),pt(10*sign,555.7,5*z),.073)
      for(let j=0;j<15;j++){
        const h=501+j*3.4
        panel('pewter',sign*8.24,h,5.44*z,4.2,.24,9.2)
        const x=sign*(j%2===0?7.69:9.71)
        for(let n=0;n<16;n++)panel('silver',x,h+.21*n,z*(j%2===0?2.52+.44*n:9.56-.44*n),1.72,.085,.458)
        for(const dx of [-.88,.88]){
          const y=(j%2===0?2.52:9.56),end=12.08-y
          for(const dh of [0,1.06])s.beam('porcelain',pt(x+dx,h+dh,z*y),pt(x+dx,h+3.4+dh,z*end),dh?.035:.09)
        }
      }
    }
    for(const h of [514,524,534,541,547.5,554]){
      panel('silver',sign*8.47,h-.27,0,6.05,.26,6.67)
      s.beam('porcelain',pt(sign*5.5,h,3),pt(sign*5.5,h,-3),.11)
    }
    for(let k=0;k<5;k++){
      const y=501+6.98*k
      s.beam('porcelain',point(y,sign===1?0:26,1),point(y+6.98,sign===1?0:26,-1),.3)
      s.beam('porcelain',point(y,sign===1?0:26,-1),point(y+6.98,sign===1?0:26,1),.3)
    }
  }
  panel('steel',0,500.7,0,19,2.7,22)
  // Elevation of the middle of the suspended deck. The sag is an approximation.
  const bridge=(x:number,y:number,z:number)=>pt(x,541+.21*(x/5.5)**2+y,z)
  for(let i=0;i<44;i++){
    const x=-5.5+i/4,x1=x+.25
    s.quad('pewter',bridge(x,0,-.58),bridge(x,0,.58),bridge(x1,0,.58),bridge(x1,0,-.58))
    s.beam('steel',bridge(x,0,-.58),bridge(x,0,.58),.026,4)
    for(const sign of [-1,1]){
      const z=sign*.596
      if(i%3===0)s.beam('steel',bridge(x,-.29,z),bridge(x,1.21,z),.032)
      for(const h of [-.13,.2,.42,.64,.86,1.18])s.beam('steel',bridge(x,h,z),bridge(x1,h,z),h<0?.076:.016,4)
    }
  }
  visitor(s,bridge(.54,0,0),-.39,'red',true)
  visitor(s,bridge(-.59,0,0),-.39,'red')
}


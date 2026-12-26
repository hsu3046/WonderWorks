// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Coordinates in metres. Surveyed elevations are anchors, intermediate pipe work is reconstructed.
import {pedestal} from './pedestal'
import {Vector3 as V} from 'three'
import {clockDetails} from './makkah'
import {lantern} from './lantern'
import {Structure,ring} from './structure'

export function skytree(s:Structure){
  const foot=68/Math.sqrt(3)
  const station=(j:number,y:number)=>{
    const n=18,f=j/6,edge=Math.floor(f),t=f-edge,u=y/320
    const tri=ring(foot,y,edge,3,Math.PI).lerp(ring(foot,y,edge+1,3,Math.PI),t)
    const q=ring(14.1,y,j,n,Math.PI)
    // The corner columns have a steeper inward sweep than the centre of each side.
    tri.lerp(q,1-Math.pow(1-u,1.66))
    tri.y=y
    return tri
  }
  s.shell('stone',0,375,4,4,40)
  s.shell('steel',0,338,7.4,7.2,12)
  for(let j=0;j<12;j++){
    s.beam('silver',ring(7.47,0,j,12),ring(7.25,331,j,12),.29)
    if(j%2===0)s.beam('blue',ring(7.4,0,j+.5,12),ring(7.22,327,j+.5,12),.96)
  }
  for(let j=0;j<3;j++){
    const p=station(j*6,0)
    s.prism('stone',0,4,p.x,p.z,7,7,5,5)
    for(let k=-1;k<=1;k+=2)s.beam('porcelain',station(j*6+k*.7,0),station(j*6,48),1.05,10,.71)
  }
  const rows=24
  for(let m=0;m<rows;m++){
    const lo=320*m/rows,hi=320*(m+1)/rows
    for(let j=0;j<18;j++){
      const p=station(j,lo),q=station(j+1,lo),r=station(j+1,hi),a=station(j,hi)
      const rad=(j%6===0?1.13:j%3===0?.68:.51)*(1-lo/765)
      s.beam('porcelain',p,a,rad,8,rad*.98)
      if(m%2===0||m>18)s.beam('porcelain',p,q,.27)
      s.beam('porcelain',p,r,.34-lo*.00042)
      s.beam('porcelain',q,a,.34-lo*.00042)
      if(m%4===0)s.beam('steel',p,ring(7.2,lo,j,18,Math.PI),.22)
    }
  }
  for(let j=0;j<18;j++)s.beam('porcelain',station(j,320),ring(18.4,332,j,18,Math.PI),.64,8)
  s.shell('pewter',316,330,14.4,18.8)
  s.shell('silver',329,340,18.6,21.8)
  s.deck(333,338,19.9,21.5,84)
  s.deck(340,344.6,21.8,23.4,90)
  s.deck(345,349.7,23.4,24.8,96)
  s.shell('silver',349.7,353.6,24.9,25)
  s.shell('pewter',353.6,357,25,23.8)
  s.shell('silver',357,360,23.8,15)
  for(let i=0;i<5;i++)s.hoop('pewter',24.94,350+i*.75,.1)
  s.shell('steel',358,495,6.1,3.8,16)
  s.mast('porcelain',358,435,13.8,10.6,18,7,.39)
  s.shell('silver',428,438,10.7,15.2)
  s.deck(438.2,448.7,15.1,15.9,78)
  // Glazed spiral gallery spans the 445 and 450 metre levels.
  const spiral=(j:number,h:number)=>ring(16.52,445+j/144*5+h,j,132)
  for(let j=0;j<144;j++){
    s.quad('blue',spiral(j,0),spiral(j+1,0),spiral(j+1,2.6),spiral(j,2.6))
    s.beam('silver',spiral(j,0),spiral(j+1,0),.36)
    s.beam('porcelain',spiral(j,2.6),spiral(j+1,2.6),.24)
    s.beam('silver',spiral(j,0),spiral(j,2.6),.064,4)
  }
  s.shell('silver',449,453,16.1,15.6)
  s.shell('pewter',453,456,15.65,10)
  s.mast('porcelain',454,495,10,7.6,16,5,.44)
  for(let j=0;j<8;j++)s.beam('silver',ring(10.2,453,j,8),ring(7.55,495,j,8),.94,9,.61)
  s.shell('silver',494,497,8.3,8)
  for(const y of [494.4,496.5])s.hoop('pewter',8.25,y,.12)
  broadcastMast(s)
}

// IEICE antenna databook no. 369 and the Kawasaki City survey identify the
// hexagonal support, four axial arrays, 40 faces per ring and array centres.
// Panel depth, service catwalks and lower antenna covers follow photographs.
function broadcastMast(s:Structure){
  s.mast('silver',496.7,622.5,3.04,3.02,6,31,.219,Math.PI/6)
  s.shell('steel',496.7,622.5,1.59,1.48,24)
  for(let j=0;j<6;j++){
    s.beam('pewter',ring(1.77,497,j,6),ring(1.77,622,j,6),.174,6)
    for(let h=501;h<=621;h+=4){
      s.beam('silver',ring(1.5,h,j,6),ring(3.15,h,j,6,Math.PI/6),.094,4)
    }
  }
  for(const [bottom,top,r] of [[500,527.6,3.64],[530.2,558.9,3.79],[562.2,569.8,3.94],[571.9,577.6,3.78]]){
    s.shell('trim',bottom-.5,bottom,r+.13)
    s.shell('porcelain',bottom,top,r,r,36)
    s.hoop('pewter',r+.06,top,.11,36)
    for(let h=bottom+2.36;h<top;h+=2.36)s.hoop('trim',r+.026,h,.046,36)
    for(let j=0;j<18;j++)s.beam('trim',ring(r+.015,bottom,j,18),ring(r+.015,top,j,18),.048,5)
  }
  for(const h of [584,594,604,614]){
    // Four stacked tiers with individual convex fibreglass covers.
    s.shell('steel',h-3.92,h+3.92,3.49,3.49,40)
    for(const y of [h-4,h+4])s.shell('pewter',y-.105,y+.105,4.01,4.01,40)
    for(let j=0;j<40;j++)for(let k=0;k<4;k++){
      const bottom=h-3.9+k*1.96,top=bottom+1.91
      const ends=(q:number,y:number)=>ring(Math.abs(q)<.1?4.017:3.83,y,j+q,40)
      for(const start of [-.465,0]){
        s.quad('porcelain',ends(start,bottom),ends(start+.465,bottom),ends(start+.465,top),ends(start,top))
      }
      for(const sign of [-1,1]){
        const i=j+sign*.465
        s.quad('trim',ends(sign*.465,bottom),ring(3.48,bottom,i,40),ring(3.48,top,i,40),ends(sign*.465,top))
      }
    }
  }
  // Obayashi's two-level damping chamber, roof rail and lightning terminal.
  for(let j=0;j<12;j++){
    s.beam('silver',ring(2.78,618.6,j,12),ring(4.79,622.3,j,12),.139)
  }
  s.shell('pewter',621.62,622.15,4.88,5.04)
  s.shell('porcelain',622.15,631.38,4.83,4.83,48)
  for(const y of [622.1,626.75,631.4])s.shell('trim',y-.123,y+.14,5.04)
  for(let j=0;j<32;j++){
    s.beam('silver',ring(4.84,622.1,j,32),ring(4.84,631.33,j,32),.054,4)
    s.beam('pewter',ring(4.71,631.46,j,32),ring(4.71,632.54,j,32),.037,4)
  }
  for(const y of [632.04,632.54])s.hoop('silver',4.71,y,.038,32)
  s.shell('steel',631.43,631.86,.41,.29,12)
  s.shell('silver',631.8,634,.142,.058,12)

}

export function tokyo(s:Structure){
  const phases=[0,15,32,48,63,78,94,109,123,138,150,163,176,189,202,215,228,241,250]
  const leg=(y:number)=>y<=150?10.3+29.7*Math.pow(1-y/170,2.12):10.62-(y-150)*.072
  const color=(y:number)=>y<151||y>=181&&y<215||y>=243&&y<273||y>=299&&y<327?'orange':'ivory'
  const point=(i:number,y:number,u:number=0)=>{
    const radius=leg(y)*Math.SQRT2
    return ring(radius,y,i,4,Math.PI/4).lerp(ring(radius,y,i+1,4,Math.PI/4),u)
  }
  s.prism('limestone',0,16,0,0,53,47)
  s.prism('darkglass',11,14,0,0,53.4,47.3)
  s.prism('silver',15,17,0,0,55,49)
  for(let i=0;i<4;i++){
    const p=point(i,0)
    s.prism('stone',0,4,p.x,p.z,10,10,8,8)
    for(let k=1;k<phases.length;k++){
      const lo=phases[k-1],hi=phases[k],key=color((lo+hi)/2)
      const r=.57-lo*.0019
      const u=point(i,lo),v=point(i,hi)
      s.beam(key,u,v,r,7)
      // Four box trusses form each leg. Short sections above the deck narrow to a mast.
      const inner=(y:number)=>Math.min(.235,Math.max(.07,5/leg(y)*.53))
      for(const side of [0,1]){
        const start=side===0?0:1
        const j=(y:number)=>side===0?inner(y):1-inner(y)
        const l=point(i,lo,j(lo)),h=point(i,hi,j(hi))
        s.beam(key,l,h,r*.8)
        for(let t=0;t<4;t++){
          const y=lo+(hi-lo)*t/4,y1=y+(hi-lo)*.25
          s.beam(key,point(i,y,t%2?start:j(y)),point(i,y1,t%2?j(y1):start),r*.35,4)
        }
      }
      if(hi>=48){
        s.beam(key,v,point(i,hi,1),r*.78)
        s.beam(key,v,point(i,hi-1.2,1),r*.43)
        s.beam(key,point(i,lo,inner(lo)),point(i,hi,1-inner(hi)),r*.55)
        s.beam(key,point(i,lo,1-inner(lo)),point(i,hi,inner(hi)),r*.55)
        s.beam(key,u,point(i,hi,.5),r*.41)
        s.beam(key,point(i,lo,1),point(i,hi,.5),r*.41)
      }
    }
    let prev=point(i,12,.04)
    for(let k=1;k<=26;k++){
      const x=k/26,y=12+37*Math.sin(x*Math.PI)**.68,q=point(i,y,.04+.92*x)
      s.beam('orange',prev,q,.66)
      s.beam('orange',q,point(i,61,.04+.92*x),.21,5);prev=q
    }
  }
  s.prism('orange',0,152,0,0,5,5,4,4)
  s.prism('silver',142,145,0,0,27,27,30,30)
  for(const y of [145,150]){
    s.prism('darkglass',y,y+4.5,0,0,30,30)
    s.prism('ivory',y+4.5,y+5,0,0,30.9,30.9)
    for(let i=0;i<4;i++)for(let k=0;k<26;k++) {
      const p=ring(15.04*Math.SQRT2,y,i,4,Math.PI/4).lerp(ring(15.04*Math.SQRT2,y,i+1,4,Math.PI/4),k/26)
      s.beam('ivory',p,p.clone().setY(y+4.5),.087,4)
    }
  }
  s.prism('orange',155,157,0,0,30,30,28,28)
  for(const y of [161,177,181,205,218,232])s.shell(color(y),y,y+.8,leg(y)*1.45,leg(y)*1.45,16)
  s.shell('ivory',243,247,5.1,8,16)
  s.deck(247,252,8,7.2,32)
  s.shell('ivory',252,256,7.2,3.3,16)
  s.mast('orange',255,278,3.5,2,4,7,.21)
  for(let i=0;i<6;i++){
    const lo=258+i*12.5,r=2.7-i*.4
    s.shell(i%2?'ivory':'orange',lo,lo+12.5,r,r-.36,18)
    for(let k=0;k<4;k++)s.hoop(i%2?'silver':'orange',r-.08*k,lo+3*k,.11,12)
  }
}


export function nseoul(s:Structure){
  s.prism('stone',0,9,0,0,33,31)
  s.prism('darkglass',4.5,8,0,0,33.4,31.4)
  s.prism('silver',9,9.8,0,0,35,32)
  s.shell('porcelain',7,105,4.9,4.45)
  s.shell('steel',37,38.1,8.4)
  s.hoop('silver',8.25,39,.12)
  for(let j=0;j<24;j++){
    s.beam('pewter',ring(4.8,33,j,24),ring(8.24,37.4,j,24),.16)
    s.beam('trim',ring(8.2,38,j,24),ring(8.2,39,j,24),.07)
  }
  s.shell('steel',91.5,94,4.6,12.4)
  s.shell('ivory',94,97.5,12.75)
  for(let j=0;j<5;j++){
    const y=97.5+j*5.21,r=12.35-Math.max(0,j-2)*.9
    s.deck(y,y+3.45,r,r,60)
    s.shell('ivory',y+3.45,y+5.2,r+.4,r+.4)
  }
  s.shell('silver',123.5,126,11,8.4)
  s.deck(126,129.2,8.6)
  s.shell('silver',129.2,133,9,7.5)
  s.shell('ivory',133,135.7,7.8,6.2)
  s.mast('red',135.7,149,6.2,3.1,6,4,.15)
  for(let i=0;i<8;i++){
    const r=2.9-i*.327,key=i%2===0?'red':'ivory'
    s.mast(key,149+i*10,159+i*10,r,r-.31,4,3,.12)
    s.shell(key,149+i*10,159+i*10,r*.63,(r-.31)*.63,12)
    if(i<5)s.hoop('pewter',r+.36,148+i*10,.14,16)
  }
  // Narrow antenna galleries, service railings and the top of the red-white mast.
  for(const [j,y] of [143,151,161,174,184,196,207].entries()){
    const r=4.51-j*.439
    s.shell('pewter',y-.25,y+.05,r,r,24)
    s.hoop('silver',r-.073,y+.85,.057,24)
    for(let k=0;k<16;k++){
      s.beam('silver',ring(r-.074,y,k,16),ring(r-.074,y+.85,k,16),.038,4)
      if(k%4===0)s.beam(j%2?'ivory':'red',ring(r-.45,y,k,16),ring(r-.45,y+5.1,k,16),.129,6)
    }
  }
  for(const y of [95.3,101,106.2,111.4,116.6,121.8,129.4]){
    const r=y<115?12.97:y<120?11.99:y<126?11.06:9.03
    s.shell('silver',y,y+.47,r,r-.04)
    s.hoop('pewter',r+.02,y+.47,.066)
  }
  for(let j=0;j<12;j++)s.beam('trim',ring(4.927,10,j,12),ring(4.592,91,j,12),.068,4)
  s.shell('red',229,236.7,.29,.18,12)
}

export function auckland(s:Structure){
  s.shell('stone',0,228.6,6,6)
  // Eight raking concrete legs meet the collar low on the shaft. Window
  // openings, the taper of the legs and the collar level are photo estimates.
  for(let i=0;i<8;i++){
    s.beam('stone',ring(11.12,.8,i,8),ring(5.49,66,i,8),1.33,14,.96)
    for(let y=50;y<143;y+=4.12){
      const p=(h:number,j:number)=>ring(6.045,h,i+.5+j,8)
      s.quad('darkglass',p(y,-.103),p(y,.103),p(y+3.04,.103),p(y+3.04,-.103))
    }
  }
  s.shell('stone',0,4.7,13.9,13.6)
  s.shell('pewter',32.84,33.2,9.72,9.64)
  s.shell('stone',33.2,39,9.64,9.12)
  for(let i=0;i<2;i++)s.hoop('pewter',9.48-i*.17,35.1+i*1.95,.042)
  for(let y=42;y<143;y+=4.12)s.hoop('trim',6.01,y,.031,32)
  s.shell('silver',143,146,7.8,8.1)
  s.shell('pewter',146,168,8.3,9)
  s.shell('silver',168,179,9.1,14.2)
  s.deck(179,183,14.25,15.1,74)
  s.shell('silver',183,185,15.6,15.9)
  s.deck(185,189,16.1,15.7,80)
  s.shell('silver',189,190,16.3,15.5)
  s.deck(190,194,15.6,14.6,80)
  s.shell('pewter',194,196,15,13.2)
  s.deck(196,199.8,13.3,12.4)
  s.shell('silver',199.8,204,12.5,9.6)
  s.shell('pewter',204,214,9.4,7.2)
  for(let i=0;i<5;i++)s.hoop('silver',10-i*.39,203+1.9*i,.25)
  s.deck(216.5,221,8.6,9.5,45)
  s.shell('silver',221,225,10.8,6.1)
  s.shell('pewter',225,229,6.4,5.1)
  s.mast('steel',228.5,242.8,4.51,3.18,10,4,.166)
  s.shell('trim',228,235.5,5.09,4.26)
  s.hoop('darkglass',5.4,229,.44)
  s.shell('steel',242.3,243.7,4.3,4.2)
  // Five stepped steel tubes, from four metres to half a metre in diameter.
  for(const [i,[lo,hi,r]] of [[235.4,253,2],[253,270,1.41],[270,289,1.02],[289,308,.664],[308,328,.25]].entries()){
    s.shell('silver',lo,hi,r,r,20)
    for(let y=lo+.3;y<hi-.7;y+=4.62)s.hoop('pewter',r+.059,y,.063,20)
    if(i<4)for(let j=0;j<6;j++){
      const t=r+.4
      s.beam('steel',ring(t,lo,j,6),ring(t,hi,j,6),.067)
      for(let y=lo+.48;y<hi-.17;y+=3.2)s.beam('trim',ring(r-.2,y,j,6),ring(t,y,j,6),.081)
    }
  }
  s.hoop('darkglass',4.15,244.02,.27)
  for(const y of [257,266,270,284])s.hoop('steel',2.39,y,.136)

}

export function santiago(s:Structure){
  // Pelli Clarke's four faceted walls spread away from the corners. The top
  // story opens to the sky, surrounded by tall glass wind guards.
  const axis=new V(0,1,0)
  const inset=(p:V,f:number)=>new V(p.x*f,p.y,p.z*f)
  const face=(i:number,y:number,t:number)=>{
    const half=27.5-7.2*Math.pow(y/300,2.32),taper=Math.max(0,(y-218)/82)
    const width=half-3-taper*3.5
    return new V(t*width,y,half+2.3*(1-Math.abs(t))).applyAxisAngle(axis,i*Math.PI/2)
  }
  for(let i=0;i<4;i++){
    for(let j=0;j<64;j++){
      const y=j*4.5,Y=y+4.5
      for(const t of [-1,0]){
        const p=face(i,y,t),q=face(i,y,t+1),r=face(i,Y,t+1),a=face(i,Y,t)
        s.quad(j<4?'darkglass':'blue',p,q,r,a)
        if(j===0||j===35||j===54){
          s.beam('steel',p.clone().setY(y+1.32),q.clone().setY(y+1.32),.64,6)
        }
        for(let m=1;m<10;m++){
          const k=t+m*.1
          s.beam(j<4?'silver':'trim',face(i,y,k),face(i,Y,k),j<4?.125:.052,4)
        }
        s.beam('trim',p,q,j%13===0?.44:.1,5)
        s.beam('silver',p,a,.17)
      }
      for(const t of [-1,1])s.beam('steel',face(i,y,t),face(i,Y,t),.54)
      const lo=.996-.093*(y/288)**2,hi=.996-.093*(Y/288)**2
      const p=face(i,y,1),q=face(i+1,y,-1),r=face(i+1,Y,-1),t=face(i,Y,1)
      s.quad('darkglass',inset(p,lo),inset(q,lo),inset(r,hi),inset(t,hi))
      s.quad('steel',p,inset(p,lo),inset(t,hi),t)
      s.quad('steel',q,inset(q,lo),inset(r,hi),r)
      s.beam('trim',inset(t,hi),inset(r,hi),.137)
      if(j>=51)s.beam('silver',p,q,.122)
    }
    for(let j=0;j<=18;j++){
      const t=j/9-1
      s.beam('trim',face(i,288,t),face(i,300,t),.13,5)
      if(j<18){
        const u=(j+1)/9-1
        s.quad('pearl',face(i,288,t),face(i,288,u),face(i,299.84,u),face(i,299.84,t))
      }
    }
    for(let k=0;k<6;k++)for(const t of [-1,0])s.beam('silver',face(i,288+k*2.38,t),face(i,288+k*2.38,t+1),.09)
  }
  s.prism('steel',284,289,0,0,34,34)
  s.prism('pewter',289,289.25,0,0,34.3,34.3)
  s.prism('darkglass',289.25,293.5,0,0,11,12)
  s.prism('trim',293.5,294.01,0,0,11.6,12.6)
}

export function extras(id:string,s:Structure){
  if(id==='liberty')pedestal(s)
  if(id==='lotte')lantern(s)
  if(id==='makkah')clockDetails(s)
  if(id==='eiffel'){
    s.shell('ironDark',314,317.4,2.7,2.1)
    s.shell('porcelain',317.4,324,1.05,.91,24)
    s.shell('pewter',324,325,1.25)
    s.shell('porcelain',325,330,.81,.64,18)
    for(let j=0;j<4;j++){
      const pt=ring(77,0,j,4,Math.PI/4)
      s.prism('limestone',0,3,pt.x,pt.z,16.5,16.5,15,15)
    }
  }
  if(id==='merdeka'){
    s.prism('base',0,29,0,0,90,79,74,66)
    for(const y of [4,10,16,22,28])s.prism('silver',y,y+.48,0,0,91-.48*y,80-.4*y)
  }
  if(id==='cn'){
    s.deck(444.8,449.3,11.2,10.3,48)
    s.shell('silver',449.3,453,10.7,7.1)
    s.shell('pewter',440.7,444.8,7,11.5)
  }
  if(id==='nseoul')nseoul(s)
  if(id==='santiago')santiago(s)
  if(id==='tokyo')tokyo(s)
  if(id==='skytree')skytree(s)
  if(id==='auckland')auckland(s)
}


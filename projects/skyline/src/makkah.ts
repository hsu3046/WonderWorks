// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three'
import plaques from './plaques.json'
import {Structure,tau} from './structure'

// The clock is an add-on to the hotel. Only its central tower is included.
// SL Rasch documents 43 x 43 m and 37 x 43 m faces, and a 23 m crescent.
export function clockDetails(s:Structure){
  const axis=new V(0,1,0)
  for(let face=0;face<4;face++){
    const lateral=face%2!==0
    const side=(x:number,y:number,z:number)=>new V(x,y,z).applyAxisAngle(axis,face*Math.PI*.5)
    const front=34.15,rx=lateral?18.5:21.5,ry=21.5
    const pol=(r:number,i:number,depth:number)=>side(rx*r*Math.sin(i),450+ry*r*Math.cos(i),front+depth)
    const wall=(key:string,x:number,y:number,z:number,w:number,h:number)=>{
      s.quad(key,side(x-w/2,y,z),side(x+w/2,y,z),side(x+w/2,y+h,z),side(x-w/2,y+h,z))
    }
    // Compact paired hour indices and inlaid minute markers. No texture lettering.
    wall('bronze',0,426.1,front-.5,rx*2+4.8,47.8)
    wall('gilt',0,426.7,front-.43,rx*2+3.6,46.6)
    wall('umber',0,427.1,front-.38,rx*2+2.6,45.8)
    const band=(key:string,r0:number,r1:number,z0:number,z1=z0)=>{
      for(let i=0;i<120;i++){
        const a=tau*i/120,b=tau*(i+1)/120
        s.quad(key,pol(r0,a,z0),pol(r0,b,z0),pol(r1,b,z1),pol(r1,a,z1))
      }
    }
    band('dial',.004,1,.01)
    band('gilt',1,1.042,.19,-.34)
    band('gilt',.563,.574,.04)
    band('gilt',.977,.992,.045)
    // Palm branches and crossed curved blades on the inner disc.
    const emblem=(x:number,y:number,z=.116)=>side(x*rx/21.5,450+y,front+z)
    s.beam('gilt',emblem(0,-2.9),emblem(0,6.05),.416,9,.303)
    for(const sign of [-1,1]){
      for(let j=0;j<6;j++){
        const curve=(t:number)=>emblem(sign*t*(5.06-j*.75),4.2+j*.81+Math.sin(t*2.83)*2.32-1.18*t,.157)
        for(let k=0;k<10;k++)s.beam('gilt',curve(k/10),curve((k+1)/10),.326-k*.028,5,.301-k*.028)
      }
      const sword=(t:number)=>emblem(sign*(-4.92+t*12.13),-7.23+6.5*t+.8*Math.sin(t*Math.PI),.16)
      for(let k=0;k<13;k++)s.beam('gilt',sword(k/13),sword((k+1)/13),.208-k*.009,5,.196-k*.009)
      s.beam('gilt',emblem(-4.16*sign,-5.7),emblem(-3.01*sign,-7.21),.146)
    }
    // The narrow and broad faces carry different relief inscriptions. Each
    // plaque is a shaped vector composition. No font is fetched by the viewer.
    const plaque=(y:number,x:number,sideSign:number)=>side(x*rx/21.5*sideSign,y,front+.15)
    const levels=[[473.2,21.9],[478.37,21.9],[479.7,20.37],[485.08,19.6],[487.45,16.1],[491.1,14.3],[493,13.7],[497.52,.11]]
    for(let j=1;j<levels.length;j++){
      const [a,l]=levels[j-1],[b,m]=levels[j]
      s.quad('enamel',plaque(a,l,-1),plaque(a,l,1),plaque(b,m,1),plaque(b,m,-1))
      for(const k of [-1,1])s.beam('gilt',plaque(a,l,k),plaque(b,m,k),.465)
    }
    s.beam('gilt',plaque(473.2,21.9,-1),plaque(473.2,21.9,1),.511)
    const inlay=(index:number,x:number,y:number,width:number,height:number)=>{
      for(const {xy,triangles} of plaques[index]){
        const at=(i:number)=>side((x+width*(xy[i*2]*.0001-.5))*rx/21.5,y+height*xy[i*2+1]*.0001,front+.238)
        for(let i=0;i<triangles.length;i+=3)s.triangle('clockHand',at(triangles[i]),at(triangles[i+1]),at(triangles[i+2]))
      }
    }
    if(lateral){
      inlay(2,0,483.75,27.5,8.56)
      inlay(3,0,474.22,37.2,8.76)
    }else{
      inlay(0,2.46,474.15,20.72,19.32)
      inlay(1,-13.17,480.73,9.77,6.66)
    }
    for(let j=0;j<60;j++){
      const a=j*tau/60
      s.beam('bronze',pol(.965,a,.08),pol(.99,a,.11),.214,5,.32)
      if(j%5!==0)continue
      for(const sign of [-1,1]){
        const near=a+sign*.048,far=a+sign*.029
        s.quad('clockHand',pol(.585,near-.029,.083),pol(.585,near+.029,.083),pol(.927,far+.021,.085),pol(.927,far-.021,.085))
        s.beam('clockHand',pol(.577,near,.075),pol(.60,near,.078),.55,5,.401)
        s.beam('clockHand',pol(.92,far,.072),pol(.958,far,.076),.52,5,.03)
      }
    }
    for(const x of [-1,1])for(const y of [-1,1]){
      for(let j=0;j<8;j++){
        const a=j*tau/8
        const petal=(p:number)=>side(x*(rx-2)+1.95*Math.cos(p),450+19.4*y+1.95*Math.sin(p),front-.095)
        s.beam('gilt',petal(a),petal(a+tau*3/8),.19,6)
      }
      for(let j=0;j<9;j++){
        for(const flip of [0,1]){
          const phi=j*.64
          const loop=(a:number)=>{
            const r=1.62+.41*Math.cos(a*4+phi)
            const v=3.4+1.56*j+Math.sin(a)*r
            const u=1.14+((8-j)**2)*.043+Math.cos(a)*r*.595
            return side(x*rx/21.5*(21.5-(flip?v:u)),450+y*(21.5-(flip?u:v)),front-.082)
          }
          for(let k=0;k<16;k++)s.beam('gilt',loop(k*tau/16),loop((k+1)*tau/16),.106,4)
        }
      }
    }
    for(const [a,r,z] of [[tau*(7+51/60)/12,.71,.74],[tau*51/60,.950,1.43]]){
      s.beam('gilt',pol(-.235,a,z),pol(r,a,z),.89,8,.62)
      s.beam('clockHand',pol(-.229,a,z+.227),pol(r-.012,a,z+.227),.771,8,.51)
    }
    s.beam('clockHand',side(0,450,front),side(0,450,front+1.94),1.5,32)
    s.beam('gilt',side(0,450,front+1.955),side(0,450,front+2.5),1.15,24,.04)
    for(const k of [-1,1]){
      const x=k*(rx+5.87)
      wall('umber',x,426,front-.55,6.72,49.75)
      for(let j=-3;j<=3;j++)s.beam('gilt',side(x+j*.746,427,front-.42),side(x+j*.746,473,front-.42),.11,5)
      const at=side(x,0,front-2.6)
      s.prism('umber',471.9,484,at.x,at.z,6,6,5.3,5.3)
      for(let j=0;j<9;j++){
        const a=j/9*Math.PI*.5,b=(j+1)/9*Math.PI*.5
        const fn=(t:number,d:number)=>new V(at.x+3.54*Math.cos(t)*Math.cos(d),484+4*Math.sin(t),at.z+3.54*Math.cos(t)*Math.sin(d))
        for(let i=0;i<18;i++){
          const u=i*tau/18,v=(i+1)*tau/18
          s.quad('gilt',fn(a,u),fn(a,v),fn(b,v),fn(b,u))
        }
      }
      s.beam('gilt',side(x,487,front-2.6),side(x,493,front-2.6),.54,9,.027)
    }

    // Hotel cladding discretised from the repeated bays visible below the crown.
    // Local wall pitch, base and roof ledges are visual estimates.
    const w=lateral?62:66,z=lateral?33:31
    wall('hotel',0,0,z,w,346)
    for(let j=0;j<=16;j++){
      const x=w*(j/16-.5)
      s.beam('travertine',side(x,0,z+.34),side(x,345,z+.34),j%4===0?.626:.35,7)
    }
    for(let j=0;j<=76;j++){
      const y=6+4.36*j
      s.beam('limestone',side(-w/2,y,z+.24),side(w/2,y,z+.24),j%19===0?.9:.26,4)
    }
    for(let j=0;j<8;j++){
      const x=(j-3.5)*w/8
      wall('bronze',x,341,34.22,7.1,34)
      wall('emerald',x,345,34.28,5.3,24)
      for(let k=-1;k<=1;k++)s.beam('gilt',side(x+k*2.68,345,34.58),side(x+k*2.68,369,34.58),.15)
      for(let k=0;k<8;k++){
        const p=(a:number)=>side(x+2.7*Math.cos(a),369+4.1*Math.sin(a),34.46)
        s.beam('gilt',p(k*Math.PI/8),p((k+1)*Math.PI/8),.27)
      }
    }
    for(let j=-6;j<=6;j++){
      const x=j*(lateral?5.26:6.1),base=lateral?42:36
      wall('darkglass',x,14,base+.1,5.17,19)
      // The side bays are only 5.26 m apart. Each neighbouring pair shares
      // one jamb, so the sun cannot catch two intersecting curved surfaces.
      const jamb=(offset:number,radius=.28)=>s.beam('travertine',
        side(x+offset,14,base+.28),side(x+offset,33,base+.28),radius)
      jamb(0)
      if(!lateral||j===-6)jamb(-2.68)
      if(!lateral||j===6)jamb(2.68)
      else jamb(2.63,.33)
      const p=(a:number)=>side(x+2.8*Math.cos(a),33+4.14*Math.sin(a),base+.32)
      for(let k=0;k<6;k++)s.beam('travertine',p(k*Math.PI/6),p((k+1)*Math.PI/6),.42)
    }
  }
  s.prism('travertine',0,12,0,0,97,88,94,84)
  s.prism('umber',12,38,0,0,84,72)
  // At 38 m the bronze soffit already caps the arcade. A second stone
  // band inside that cornice would have an exactly coplanar underside.
  for(const h of [1,5,11,13,22])s.prism('travertine',h,h+.97,0,0,h<14?96:86,h<14?87:73)
  s.prism('bronze',38,47,0,0,88,77,82,73)
  s.prism('travertine',47,51,0,0,83,74,68,65)
  for(const h of [89,172,255,336])s.prism('umber',h,h+1.7,0,0,69,65)
}


// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The site line stays at y=0. Podium extents are cropped to the desert installation.
// Profile and facade details follow the references in docs/EVIDENCE.md.
import {Structure,tau} from './structure'
import {Plaza,oval,court,expand,medallion,type Plan} from './plaza'
import {planter} from './planting'
import {visitor} from './figures'
import {doorway,summit,apron} from './khufu'

const signs=[-1,1] as const
const pi=Math.PI
const side=(p:Plaza,i:number)=>p.at(0,0,i*pi/2)
function crowd(p:Plaza,y:number,x:number,z:number,seed:number){
  visitor(p.mesh,p.p(x,y,z),p.yaw+seed,'ivory')
  visitor(p.mesh,p.p(x+1.24,y,z-.43),p.yaw+seed*1.8,seed>3?'denim':'umber')
}

// Shallow podium floors with shopfronts, parapets and set-back roof equipment.
function podium(p:Plaza,shape:Plan,y:number,stories:number,pitch:number,frame='silver',key='lobby'){
  for(let i=0;i<stories;i++){
    const low=y+i*pitch
    const plan=expand(shape,-i*.12)
    p.solid('bedrock',expand(plan,.21),low,low+.46)
    p.windows(plan,low+.451,low+pitch-.38,2.21,frame,key,.103)
    p.solid(frame,expand(plan,.54),low+pitch-.49,low+pitch+.02)
  }
  const roof=y+stories*pitch
  p.solid('paving',shape,roof+.01,roof+.19)
  p.band(frame,shape,shape,roof+.17,roof+.72)
  p.band(frame,shape,expand(shape,-.34),roof+.72)
  p.band('steel',expand(shape,-.34),expand(shape,-.34),roof+.72,roof+.15)
}

function lotte(site:Plaza){
  const p=site.at(0,0,.393),h=1.28
  p.pave(court(91,98,11),h)
  // Fluted shopfronts flank the split line of the tower. The lower three
  // floors follow the plaza, the upper two step back towards the tower.
  for(const sign of signs){
    const wing=p.at(sign*31,0)
    podium(wing,court(20.4,61,4.68),h,3,4.51,'silver','pearl')
    podium(wing.at(-2.46*sign,0),court(14,52,4.77),h+13.53,2,4.45,'trim','blue')
    for(let j=-8;j<=8;j++){
      const a=wing.p(10.6*sign,h+.33,j*2.8),b=wing.p(5.14*sign,h+23,j*2.77)
      wing.mesh.beam('porcelain',a,b,.158,5,.102)
    }
    const courtSide=sign===1?p:side(p,2)
    const wall=courtSide.at(0,32.57)
    wall.entry(32,h,14.65,8.4,'silver','wing')
    for(let k=-2;k<=2;k++){
      const x=k*6.17
      wall.mesh.beam('porcelain',wall.p(x,h+.04,1.6),wall.p(x*1.18,h+24,-1.86),.235,8,.122)
    }
    for(const j of signs){
      planter(courtSide.at(j*29.8,40.6),h,14.34,1,9+sign+j)
      courtSide.bench(j*21.1,h,44.24,4.2)
      courtSide.lightpole(j*16.12,h,43)
    }
    courtSide.at(0,48.43).steps(31,0,h,'kerb',true)
    courtSide.lights(71.36,46.31,h,23,12)
  }
  crowd(p,h,2,41.98,4.5)
}
function twins(p:Plaza){
  const h=1.5
  p.pave(court(160,106,15),h,'paving','basalt')
  // Two stepped eight-point terraces around the lobed tower footprints.
  for(const sign of signs){
    const drum=p.at(43.58*sign,-8.22)
    for(let tier=0;tier<3;tier++){
      const y=h+tier*2.26
      const plan=medallion(33.6-tier*1.58,8,.873,pi/8)
      drum.solid('kerb',plan,y,y+.52)
      drum.windows(expand(plan,-.53),y+.48,y+2.11,1.96,'silver','patina')
      drum.solid('silver',plan,y+2.1,y+2.26)
    }
    // Twin stainless-steel entrance colonnades with a glazed canopy.
    for(let i=0;i<2;i++){
      const row=p.at(43.58*sign,i?33.66:-39.64,i?0:pi)
      row.entry(21.13,h,11.84,6.73,'silver','cable')
      // The flared columns carry one continuous bowed stainless cornice.
      const edge=(j:number,level:number,out=0)=>{
        const a=j*pi/24
        return row.p(18.6*Math.sin(a),h+level,7.63*Math.cos(a)-1.56+out)
      }
      for(let j=-9;j<=9;j++){
        const a=j*pi/24,x=Math.sin(a)*18.6,z=Math.cos(a)*7.63-1.56
        if(Math.abs(j)>=5&&Math.abs(j)%2===1){
          row.column('silver',x,z,h,h+11.69,.46,.39)
          row.column('kerb',x,z,h,h+.67,.757)
          row.column('silver',x,z,h+11.09,h+11.78,.44,.831)
          row.column('silver',x,z,h+.65,h+.82,.69,.552)
        }
        if(j===9)break
        const r=edge(j,12.32,.79),q=edge(j+1,12.32,.79)
        const back=(k:number)=>row.p(18.6*Math.sin(k*pi/24),h+12.32,-10.47)
        const c=back(j+1),d=back(j)
        row.mesh.quad('silver',r,q,c,d)
        row.mesh.quad('trim',edge(j,11.62,.79),edge(j+1,11.62,.79),q,r)
        row.mesh.beam('silver',r,q,.136)
        row.mesh.beam('silver',edge(j,11.66,.8),edge(j+1,11.66,.8),.112)
        row.mesh.beam('steel',edge(j,11.73),d,.138)
      }
      const front=i===1?p:side(p,2)
      front.at(sign*43.58,52.4).steps(23,0,h,'kerb',true)
      front.lightpole(sign*57,h,44.78)
      if(sign===1)front.lights(123,48.63,h,28,20)
    }
  }
  const middle=p.at(0,7.4)
  podium(middle,court(45,56,6.77),h,3,4.91,'silver','patina')
  podium(middle,court(39,47,4.62),h+14.73,1,5.2,'silver','lobby')
  p.at(0,35.35).entry(19.58,h,9.83,6.82,'silver','fin')
  p.at(0,-20.26,pi).entry(27.38,h,12.23,8.91,'silver','wing')
  for(const k of signs){
    planter(p.at(k*22.6,43.8),h,12.4,2,2+k)
    planter(p.at(k*23,-44.9),h,10.4,1,k+10)
    p.at(0,0,k*pi/2).at(0,79.4).steps(18.72,0,h,'kerb',true)
  }
  const fountain=p.at(0,-39.64)
  fountain.solid('basalt',medallion(10.34,8,.848),h,h+.42)
  fountain.solid('pool',medallion(9.42,8,.848),h+.419,h+.47)
  fountain.solid('kerb',medallion(3.82,8),h+.47,h+.83)
  fountain.solid('pool',medallion(3.33,8),h+.829,h+.87)
  p.at(0,52.38).steps(18,0,h,'kerb',true)
  crowd(p,h,11.2,43.57,1.2)
}
function one(p:Plaza){
  const h=.81
  p.pave(court(85,93,4.1),h,'paving','bedrock')
  for(let j=0;j<4;j++){
    const f=side(p,j)
    // Upright fins follow the chamfered concrete base and turn around the doors.
    const z= j===0?32.34:j===1?32.17:j===2?32.8:32.65
    const screen=f.at(0,z)
    for(let i=-23;i<=23;i++){
      const x=i*1.276,lo=Math.abs(i)<=7?12.76:h,hi=64.09
      const d=.29+.51*(.5+.5*Math.cos(i*.113+j*pi*.5))
      const a=screen.p(x-.24,lo,.04),b=screen.p(x+.26,lo,d)
      screen.mesh.quad('crystal',a,b,b.clone().setY(hi),a.clone().setY(hi))
      screen.mesh.beam('trim',b,b.clone().setY(hi),.047,4)
    }
    for(let i=1;i<15;i++)screen.box('silver',0,i*4.287,.225,59.61,.094,.66)
    screen.entry(19.3,h,12.01,j%2?5.77:8.4,'silver','cable')
    const edge=j%2?42.5:46.5
    f.at(0,edge-.48).steps(25,0,h,'kerb',true)
    f.lights(65,edge-1.7,h,24,9)
    for(const sign of signs){
      f.bench(sign*17.52,h,edge-5.72,5.5)
      f.lightpole(sign*26.4,h,edge-5,6.19)
      if(j%2===0)planter(f.at(sign*25.32,edge-8.65),h,11.9,0,sign+2)
    }
  }
  crowd(p,h,3.7,-42,1.7)
}
function taipei(p:Plaza){
  const h=1.33
  p.pave(court(105,113,9.8),h,'kerb','basalt')
  for(let i=0;i<4;i++){
    const f=side(p,i)
    f.at(0,41.4).entry(i%2?21:26,h,11.37,6.64,'bronze','pier')
    // Repeated overhangs, green tiles and corner piers below the first segment.
    for(let j=0;j<3;j++){
      const reach=43.1-j*.81
      f.box('jade',0,12.69+1.44*j,reach-1.62,81-j*4.44,.861,3.86)
      f.box('bronze',0,13.55+1.44*j,reach-1.44,81-j*4.44,.21,4.03)
    }
    for(const sign of signs){
      f.box('lobby',sign*25.87,h+.17,41.28,20.97,10.89,.68)
      for(let j=0;j<6;j++){
        const x=sign*(15.77+j*4.15)
        f.box('kerb',x,h,41.976,1.06,11.58,1.51)
        f.box('bronze',x,10.32,42.23,1.47,.57,1.77)
      }
      if(i%2===0)planter(f.at(28.7*sign,50.37),h,17.38,1,2+sign)
      f.lightpole(16.37*sign,h,48.73)
    }
    const extent=i%2?52.5:56.5
    f.at(0,extent-.5).steps(25,0,h,'kerb',true)
    f.lights(78.44,extent-1.57,h,20,12)
  }
}
function shanghai(p:Plaza){
  const h=1.11
  // The folded outer skin and an offset curving retail wing have separate rooflines.
  const footprint:Plan=[[-64,13],[-57,28],[-22,46],[17,55],[48,48],[59,30],[54,-16],[40,-49],[20,-62],[2,-60],[-37,-34],[-58,-4]]
  p.pave(expand(footprint,9),h)
  podium(p,footprint,h,2,5.28,'trim','azure')
  podium(p.at(1,-1),expand(footprint,-4.32),h+10.56,2,4.98,'silver','azure')
  for(let j=0;j<footprint.length;j++){
    const a=p.point(footprint,j,h+10.63),b=p.point(footprint,j+1,h+10.63)
    const a1=p.point(expand(footprint,2),j,h+10.79+1.67*Math.sin(j*1.2))
    const b1=p.point(expand(footprint,2),j+1,h+10.79+1.67*Math.sin((j+1)*1.2))
    p.mesh.quad('porcelain',a,b,b1,a1)
    p.mesh.beam('silver',a1,b1,.21)
  }
  for(const [i,w] of [[1,21],[4,16],[9,24]]){
    const a=p.point(footprint,i,0),b=p.point(footprint,i+1,0)
    const entry=p.at((a.x+b.x)/2,(a.z+b.z)/2,Math.atan2(a.z-b.z,b.x-a.x))
    entry.entry(w,h,9.77,6.64,'silver','wing')
    entry.at(0,7.15).steps(w-2,0,h,'kerb',true)
  }
  planter(p.at(30,51,.172),h,9.73,1,2)
  planter(p.at(10,-64,.013),h,8.71,1,7)
}
function burj(p:Plaza){
  const h=1.66
  // Three separate entry pavilions and the lobed plan enclose the original wings.
  const hub=p.at(0,23.6)
  const deck=(r:number):Plan=>oval(1,1,72,pi).map(([x,z],i)=>{
    const radius=(.691+.309*Math.pow(.5+.5*Math.cos(i*tau/24),2.63))*r
    return [x*radius,z*radius]
  })
  hub.pave(deck(116),h,'kerb','basalt')
  hub.solid('paving',deck(104),h,h+.6)
  hub.windows(deck(101),h+.6,h+6.18,2.34,'silver','blue')
  hub.solid('kerb',deck(103),h+6.07,h+6.86)
  hub.band('silver',deck(102),deck(102),h+6.84,h+7.85)
  for(let i=0;i<3;i++){
    const row=hub.at(0,0,pi+tau*i/3)
    const door=row.at(0,101.64)
    door.entry(23.73,h,10.48,9.62,'trim','cable')
    for(let j=0;j<=14;j++){
      const x=(j-7)*1.77
      door.mesh.beam('silver',door.p(x,h+6.76,2.6),door.p(x*.87,h+12.66,-4.6),.081)
    }
    row.at(0,110.14).steps(22.74,0,h,'kerb',true)
    for(const sign of signs){
      planter(row.at(sign*20.47,96.83,.73*sign),h,10.8,1,4+i)
      row.lightpole(sign*13.56,h,106.22)
    }
    const pool=hub.at(0,0,pi+tau*(i+.5)/3).at(0,75.04)
    pool.solid('basalt',oval(21.53,3.5,32),h,h+.22)
    pool.solid('pool',oval(20.86,3.19,32),h+.218,h+.26)
  }
}

// Pointed spandrels, paired brass reveals, and deeply set arcades under the hotel.
function makkah(p:Plaza){
  const h=1.51
  p.pave(court(121,112,8.8),h,'kerb','granite')
  for(let f=0;f<4;f++){
    const face=side(p,f)
    const a=f%2?48.38:43.85,wide=f%2?84:93,count=f%2?13:15,bay=wide/count
    const arcade=face.at(0,a)
    arcade.box('bedrock',0,h,.56,wide+.61,10.79,1.48)
    arcade.box('hotel',0,h+.21,1.41,wide,10.18,.31)
    for(let i=0;i<=count;i++){
      const x=wide*(i/count-.5)
      arcade.box('travertine',x,h,2.69,.95,10.96,3.61)
      arcade.box('limestone',x,h,2.72,1.36,1.04,3.85)
      arcade.box('bronze',x,h+5.2,2.69,1.31,.39,3.77)
      if(i===count)break
      const arch=arcade.at(x+bay*.5,4.38)
      const end=(j:number,delta:number)=>{
        const t=j/12,r=(bay*.5-.46+delta)
        return arch.p((2*t-1)*r,h+5.51+3.98*(1-Math.pow(Math.abs(2*t-1),.68))**.56+delta,.08+delta*.38)
      }
      for(let k=0;k<12;k++){
        const a=end(k,0),b=end(k+1,0)
        const c=b.clone().setY(h+10.62),d=a.clone().setY(h+10.62)
        arch.mesh.quad('travertine',a,b,c,d)
        arch.mesh.beam('bronze',a,b,.158,5)
        arch.mesh.beam('gilt',end(k,.34),end(k+1,.34),.061,5)
      }
      arch.box('bronze',0,h,-2.74,.138,8.83,.16)
      arch.box('sconce',0,h+4.57,-2.748,bay-.53,.139,.198)
      for(const sign of signs)arch.box('gilt',sign*.21,h+1.22,-2.68,.064,.86,.17)
    }
    for(let j=0;j<3;j++)arcade.box(j===1?'bronze':'granite',0,h+10.37+j*.4,2.14,wide+2, .42,5.53+j*.4)
    const z=f%2?60.5:56
    for(const x of [-34,-16,0,16,34])arcade.mesh.lamp(arcade.p(x,h+5.1,5.5),12)
    face.at(0,z-.46).steps(39,0,h,'limestone',true)
    for(const sign of signs)planter(face.at(sign*33.54,z-4.07),h,15.12,2,5+sign+f)
    face.lights(wide,z-1.35,h,23,21)
  }
  crowd(p,h,-7,51,3.3)
}
function cn(p:Plaza){
  const h=1.18
  p.pave(oval(42,39,60),h)
  // The recessed circular gallery fits between the outer ends of the three legs.
  p.solid('paving',oval(21.8),h,h+.46)
  p.windows(oval(20.18,20.18,60),h+.45,h+7.8,2.09,'steel','lobby')
  p.solid('silver',oval(22.76),h+7.77,h+8.52,oval(22.34))
  p.solid('bedrock',oval(21.82),h+8.51,h+8.79)
  for(let j=0;j<3;j++){
    const arm=p.at(0,0,tau*j/3)
    const lobby=arm.at(0,19.51)
    lobby.entry(15.33,h,7.79,10.31,'steel','wing')
    const anchor=arm.at(0,-28)
    anchor.solid('kerb',court(12.14,10.6,2.27),h,h+1.13,court(11.12,10.38,2.02))
    anchor.solid('basalt',court(11.6,10.41,1.96),h+1.12,h+1.46)
    for(const sign of signs){
      const prop=arm.at(0,0,sign*.51)
      prop.column('silver',0,21.33,h,h+7.84,.32)
      prop.mesh.beam('silver',prop.p(0,h+.01,21.33),prop.p(sign*3.7,h+7.93,20.31),.17)
      arm.lightpole(sign*8.7,h,31.37)
      planter(arm.at(sign*16.19,27.84,sign*.51),h,9.64)
    }
    arm.at(0,j===0?37.64:39.95).steps(17.46,0,h,'kerb',true)
    arm.lights(31.61,35.11,h,11,7)
  }
  crowd(p,h,3,32,4.73)
}

function empire(site:Plaza){
  const p=site,h=.76
  p.pave(court(143,76,5.44),h,'paving','basalt')
  for(let f=0;f<4;f++){
    const face=side(p,f),short=f%2===1,w=short?46:110
    const doors=face.at(0,short?57.95:28.15)
    const bays=short?8:18
    doors.box('bedrock',0,h,-.67,w+1.4,7.24,2.43)
    doors.box('lobby',0,h+.56,.61,w,6.69,.34)
    for(let i=0;i<=bays;i++){
      const x=w*(i/bays-.5)
      doors.box('limestone',x,h,-.61,1.26,9.01,3.46)
      doors.box('granite',x,h,1.17,1.46,1.19,.41)
      doors.box('bronze',x,h+6.23,1.21,1.57,.79,.29)
      if(i===bays)break
      for(let j=1;j<=3;j++)doors.box('bronze',x+w/bays*j*.25,h+.32,.82,.096,6.91,.17)
    }
    doors.box('bronze',0,h+5.4,.84,w,.36,.19)
    doors.box('limestone',0,h+6.87,.35,w+1.59,.82,2.13)
    doors.entry(12.83,h,10.3,3.51,'bronze','cable')
    for(const sign of signs){
      for(let k=0;k<4;k++){
        const x=sign*(6.1+k*.78)
        doors.box('limestone',x,h,1.17,.79,14.9-k*1.53,2.37-.36*k)
        doors.box('bronze',x,h+.69,2.37-k*.18,.131,12.96-k*1.53,.096)
      }
      face.lightpole(sign*(short?18:32),h,short?66.3:34.81)
    }
    doors.box('limestone',0,h+10.42,1.45,13.76,3.05,1.39)
    for(let j=-10;j<=10;j++)doors.box('bronze',j*.56,h+10.69,2.17,.18,2.51-Math.abs(j)*.15,.26)
    const z=short?71.5:38
    face.at(0,z-.49).steps(17.33,0,h,'granite')
    face.lights(w,z-1.49,h,bays*2,8)
  }
  crowd(p,h,11.3,-32.1,1.8)
}

function merdeka(p:Plaza){
  const h=1.08
  p.pave(court(124,114,14.42),h,'paving','basalt')
  const lower=court(102.76,90.32,8),upper=court(94.16,82.43,4.8)
  p.solid('bedrock',lower,h,h+.82)
  // Folded outer screens share their diagonal edges with the glazed triangles.
  for(let i=0;i<lower.length;i++){
    const a=p.point(lower,i,h+.8),b=p.point(lower,i+1,h+.8)
    const c=p.point(upper,i+1,29.41),d=p.point(upper,i,29.41)
    const n=Math.max(1,Math.ceil(a.distanceTo(b)/12.74))
    for(let j=0;j<n;j++){
      const x=a.clone().lerp(b,j/n),y=a.clone().lerp(b,(j+1)/n)
      const w=d.clone().lerp(c,j/n),v=d.clone().lerp(c,(j+1)/n)
      p.mesh.triangle(j%2?'deep':'sapphire',x,y,v)
      p.mesh.triangle(j%2?'azure':'deep',x,v,w)
      p.mesh.beam('silver',x,v,.243,6)
      p.mesh.beam('silver',x,w,.178,6)
      for(let k=1;k<=5;k++)p.mesh.beam('trim',x.clone().lerp(w,k/6),y.clone().lerp(v,k/6),.098,5)
    }
  }
  p.solid('pewter',expand(upper,.39),29.38,29.83)
  p.solid('bedrock',upper,29.82,30.04)
  for(let f=0;f<4;f++){
    const face=side(p,f),edge=f%2?62:57
    face.at(0,f%2?50.64:44.42).entry(f%2?22.44:29,h,12.3,7.97,'silver','fin')
    face.at(0,edge-.39).steps(25,0,h,'kerb',true)
    for(const sign of signs){
      planter(face.at(sign*28.37,edge-5),h,13.17,2,8+f)
      face.lightpole(sign*18.4,h,edge-3)
    }
    face.lights(67,edge-1.7,h,18,14)
  }
}

function santiago(p:Plaza){
  const h=1.17
  p.pave(court(88,93,14.6),h,'paving','granite')
  const shape=court(65,65,7.62)
  podium(p,shape,h,2,4.92,'pewter','lobby')
  for(let i=0;i<4;i++){
    const face=side(p,i)
    face.at(0,32.42).entry(24.84,h,9.31,6.24,'trim','cable')
    face.at(0,(i%2?44:46.5)-.52).steps(24.92,0,h,'kerb',true)
    for(const sign of signs){
      face.bench(sign*15,h,40.5,3.4)
      planter(face.at(sign*21.3,37.98),h,7.7,1,8+sign+i)
    }
    face.lights(50,42.46,h,14,11.8)
  }
}


function anchor(p:Plaza,h:number,w:number,d=w){
  const pad=court(w,d,w*.066)
  p.solid('bedrock',pad,h,h+.32)
  p.solid('limestone',expand(pad,-.23),h+.315,h+1.27,expand(pad,-.69))
  p.solid('kerb',expand(pad,-.44),h+1.259,h+1.44)
  for(const sign of signs)for(const k of signs){
    const x=sign*(w*.5-1.13),z=k*(d*.5-1.13)
    p.column('steel',x,z,h+1.44,h+1.79,.108,.099,6)
    p.column('silver',x,z,h+1.61,h+1.73,.185,.185,6)
  }
}
function rail(p:Plaza,w:number,y:number,z:number,metal='steel'){
  const n=Math.round(w/2.3)
  for(let j=0;j<=n;j++)p.column(metal,(j/n-.5)*w,z,y,y+1.13,.054,.044,5)
  for(const level of [.26,.52,.77,1.125])p.mesh.beam(metal,p.p(-w*.5,y+level,z),p.p(w*.5,y+level,z),level>1?.061:.028,5)
}
function skytree(p:Plaza){
  const h=1.08
  // A cropped Sky Arena with a raised level 4 entrance. Three open wells
  // frame the lattice; the end faces of the shopping wings turn at the legs.
  p.pave(court(115,111,13.83),h)
  const deck=h+3*4.56+.19
  const floor=court(92,66,11.5)
  podium(p,floor,h,3,4.56,'silver','blue')
  for(let i=0;i<3;i++){
    const a=p.at(0,0,pi+i*tau/3)
    anchor(a.at(0,39.26),h,10.11,10.48)
    if(i===0)continue
    const corner=a.at(0,36.85)
    corner.solid('porcelain',court(8.67,8.37,1.22),deck,deck+1.01,court(7.39,7.25,1.03))
  }
  const hall=p.at(0,.92)
  hall.windows(oval(20.73,18.02,64),deck,deck+6.41,2,'porcelain','lobby')
  hall.solid('porcelain',oval(21.92,19.17),deck+6.36,deck+7.14)
  hall.solid('steel',oval(21.6,18.87),deck+7.1,deck+7.31)
  p.at(0,18.43).entry(18,deck,6.38,6.63,'silver','wing')
  p.at(0,-16.73,pi).entry(14.82,deck,6.37,6.02,'silver','fin')
  p.at(0,32.85).entry(21.39,h,8.58,6.81,'silver','cable')
  rail(p,68,deck,32.06,'trim')
  rail(p,37.49,deck,-32.06,'trim')
  for(const sign of signs)rail(p.at(31.77*sign,0),4.32,deck,-32.06,'trim')
  for(const sign of signs){
    const wing=p.at(sign*38.3,0,sign*pi/2)
    wing.at(0,7.48).entry(14,h,8.64,5.14,'silver','pier')
    rail(wing,37,deck,6.87)
    planter(p.at(22.4*sign,26.4),deck,8.41,0,7+sign)
    p.bench(14.63*sign,deck,28.31,5.11)
    const roof=p.at(32*sign,32.82)
    roof.entry(14.11,h,8.6,4.87,'trim','fin')
    const access=p.at(24.43*sign,-32.22,pi)
    access.at(0,12.41).steps(8.71,h,h+6.72,'kerb',true,.229)
    access.box('kerb',0,h,6.22,9.74,6.719,12.46)
    access.at(0,1.01).steps(8.71,h+6.72,deck,'kerb',true,.229)
    access.mesh.beam('silver',access.p(0,deck+1.06,.8),access.p(0,h+7.78,10.92),.067)
    access.mesh.beam('silver',access.p(0,h+7.78,12.31),access.p(0,h+1.06,21.62),.067)
    for(const hand of [-1,0,1])rail(access.at(hand*4.57,11.58,pi*.5),1.57,h+6.72,0,'silver')
    planter(p.at(25*sign,45.71),h,21.31)
    p.lightpole(11*sign,h,45.17)
    p.lightpole(41*sign,h,36.2)
    side(p,sign).at(0,56.93).steps(19.33,0,h,'kerb',true)
  }
  p.lights(75,51.42,h,21,12)
  p.at(0,54.86).steps(28.3,0,h,'kerb',true)
  crowd(p,deck,-4.95,26,3.11)
  crowd(p,h,9.8,39.18,6.2)
}

function eiffel(p:Plaza){
  const h=.69
  p.pave(court(151,151,7.53),h,'paving','granite')
  for(let i=0;i<4;i++){
    const face=side(p,i)
    anchor(face.at(54.42,54.42),h,23.12)
    const kiosk=face.at(46.8,34.08)
    kiosk.mesh.lamp(kiosk.p(0,4.48,-5.62),11.4)
    kiosk.solid('granite',court(19.3,10.8,1.2),h,h+.38)
    kiosk.windows(court(18.94,10.25,1.22),h+.37,h+4.66,1.96,'ironDark','lobby')
    kiosk.solid('ironDark',court(21.75,13.8,1.83),h+4.62,h+5.15)
    kiosk.solid('granite',court(20.39,12.82,1.45),h+5.14,h+5.34,court(19.9,11.98,1.85))
    for(let j=0;j<4;j++){
      const x=19.77+j*4
      rail(face.at(x,35.93,pi/2),18,h,0,'ironDark')
    }
    for(const sign of signs){
      face.bench(32*sign,h,66.27,6.65)
      face.lightpole(40*sign,h,62.76,5.67)
      face.lightpole(16.3*sign,h,66.32,5.67)
      planter(face.at(36*sign,70.46),h,20.73)
    }
    face.lights(125,73.41,h,39,11.68)
    face.at(0,74.98).steps(24.7,0,h,'granite')
    crowd(face,h,20.71,47.1,i+.15)
  }
  for(const r of [8.35,9.11,25.89])p.band('granite',oval(r),oval(r-.43),h+.017)
  crowd(p,h,-7.17,23.61,1.37)
}

function tokyo(p:Plaza){
  const h=1.15
  p.pave(court(107,111,5.26),h)
  for(let i=0;i<4;i++){
    const face=side(p,i)
    anchor(face.at(40,40),h,14.26)
    const wall=face.at(0,i%2?26.46:23.48)
    wall.box('lobby',0,h+.32,.27,i%2?42:48,8.45,.79)
    for(let j=-10;j<=10;j++){
      wall.box('silver',j*(i%2?2.08:2.37),h,.82,.143,9.31,.48)
      if(j%5===0)wall.box('orange',j*(i%2?2.08:2.37),h,.96,.61,10.37,.91)
    }
    wall.box('kerb',0,h+8.51,.68,i%2?46:52,.92,1.77)
    wall.entry(19.28,h,8.71,7.3,'silver','cable')
    wall.box('red',0,h+5.77,7.69,21.26,.32,.113)
    face.at(0,i%2?52.91:54.97).steps(26.31,0,h,'kerb',true)
    for(const sign of signs){
      planter(face.at(22.2*sign,42.3),h,12.86)
      face.bench(19*sign,h,39.71,5.92)
      face.lightpole(sign*28,h,48.67)
    }
    face.lights(73,51,h,19,14)
  }
  crowd(p,h,6,37.62,5.64)
}
function nseoul(p:Plaza){
  const h=1.33
  p.pave(court(56,63,9.56),h,'paving','basalt')
  for(let i=0;i<4;i++){
    const f=side(p,i),z=i%2?16.57:15.52
    f.at(0,z).entry(14.26,h,7.35,5.21,'steel','wing')
    for(const sign of signs){
      const x=sign*11.23
      f.box('bedrock',x,h,z,7.94,3.28,.46)
      f.box('lobby',x,h+.19,z+.28,7.37,2.99,.34)
      for(let j=-2;j<=2;j++)f.box('silver',x+j*1.69,h+.19,z+.48,.11,3.01,.087)
      if(i%2===0){
        f.bench(x,h,22.53,4.51)
        planter(f.at(14.31*sign,25.46),h,8.3)
      }
      f.lightpole(10.32*sign,h,i%2?23.4:28.61,3.89)
      rail(f.at(13.37*sign,0),11.32,h,i%2?27.14:30.72)
    }
    f.at(0,i%2?27.49:30.94).steps(13,0,h,'kerb',true)
  }
  crowd(p,h,7.34,23.87,3.1)
}
function auckland(p:Plaza){
  const h=.96
  p.pave(oval(27.4,30.1,64),h)
  p.solid('kerb',oval(16.46),h,h+.44)
  p.windows(oval(16.2),h+.39,h+4.59,1.74,'silver','lobby')
  p.solid('silver',oval(18.81),h+4.56,h+4.93)
  p.solid('bedrock',oval(18.09),h+4.9,h+5.16)
  for(let i=0;i<24;i++){
    const f=p.at(0,0,tau*i/24)
    f.mesh.beam('trim',f.p(0,h+4.91,18.81),f.p(0,h+9.76,9.76),.092)
    if(i%6!==0)continue
    f.at(0,15.68).entry(11.22,h,5.32,5.4,'silver','fin')
    f.at(0,i%12?26.34:29.21).steps(11.74,0,h,'kerb',true)
    for(const k of signs){
      f.lightpole(7.83*k,h,20.24)
      planter(f.at(13.2*k,19,k*.81),h,7.61,0,4+k)
    }
  }
  crowd(p,h,-5.31,-20.88,2.1)
}

function liberty(p:Plaza){
  const h=.91
  const outline=medallion(39.5,11,28.2/39.5,pi)
  const walk=expand(outline,7.45)
  p.pave(walk,h,'paving','granite')
  p.band('kerb',expand(outline,.81),expand(outline,-.24),h,h+.31)
  for(let j=0;j<22;j++){
    const a=p.point(walk,j,h),b=p.point(walk,j+1,h)
    const bay=p.at((a.x+b.x)*.484,(a.z+b.z)*.484,Math.atan2(a.z-b.z,b.x-a.x))
    const d=a.distanceTo(b)*.967
    if(j===10||j===11){
      bay.steps(d*.56,0,h,'granite',true)
      continue
    }
    bay.box('granite',0,h,.22,d,.51,.64)
    bay.box('kerb',0,h+.51,.22,d,.14,.72)
    rail(bay,d,h,.23,'bronze')
    if(j%2===0)bay.bench(0,h,-1.8,3.46)
    else bay.lightpole(d*.14,h,-1.53,3.15)
  }
  const stair=p.at(0,28.62)
  stair.box('bedrock',0,h,-.51,4.84,4.72,2.35)
  stair.box('bronze',0,h, .68,4.62,4.45,.22)
  stair.box('lobby',0,h+.23,.83,4.28,4,.19)
  stair.box('granite',0,h+4.67,.21,5.02,.43,1.58)
  stair.box('silver',0,h,.96,.12,4.37,.12)
  crowd(p,h,3.2,34.93,1.1)
}

function ben(p:Plaza){
  const h=.71
  p.pave(court(28,31,2.52),h,'paving','granite')
  p.solid('granite',court(17.6,18.3,.81),h,h+.61,court(17.41,17.9,.79))
  p.solid('limestone',court(17.53,18.13,.82),h+.6,h+.86)
  for(let i=0;i<4;i++){
    const f=side(p,i)
    for(const sign of signs){
      const buttress=f.at(sign*6.86,8.14)
      buttress.solid('granite',court(1.64,2,.29),h,h+.97)
      buttress.solid('limestone',court(1.52,1.83,.29),h+.95,h+3.84,court(1.39,1.68,.25))
      buttress.solid('granite',court(1.58,1.94,.21),h+3.81,h+4.13)
      buttress.solid('limestone',court(1.55,1.78,.14),h+4.12,h+5.46,court(1.39,.19,.04))
    }
    const z=i%2?13.4:14.88
    f.at(0,z).steps(6.08,0,h,'granite')
    f.lights(21.35,z-.55,h,14,3.28)
    for(const sign of signs){
      const x=sign*10.56
      f.column('steel',x,z-1.31,h,h+3.17,.118,.064)
      f.column('bronze',x,z-1.31,h,h+.53,.211,.152)
      f.mesh.lamp(f.p(x,h+3.38,z-1.31),8.1)
      f.column('sconce',x,z-1.31,h+3.13,h+3.64,.213,.301,6)
      f.column('steel',x,z-1.31,h+3.64,h+3.86,.343,.069,6)
    }
  }
  crowd(p,h,-4,11.12,4)
}

function rio(p:Plaza){
  const h=1.07
  p.pave(court(33.3,36.7,6.7),h,'kerb','basalt')
  const deck=court(20.1,16.92,2.42)
  p.solid('basalt',deck,h,h+.53,expand(deck,-.34))
  p.solid('kerb',expand(deck,-.15),h+.52,h+.68)
  p.solid('bedrock',court(14.24,12.54,1.89),h+.68,h+1.24,court(12.41,11.53,1.31))
  for(let i=0;i<4;i++){
    const f=side(p,i),edge=i%2?15.93:17.68
    f.at(0,i%2?9.63:8.12).steps(6.84,h,h+.68,'kerb')
    f.at(0,edge+.19).steps(7.36,0,h,'kerb',true)
    for(const sign of signs){
      const a=f.at(6.9*sign,edge)
      a.box('basalt',0,h,0,5.32,.44,.49)
      rail(a,5.33,h,0)
      if(i%2===0)f.bench(7.49*sign,h,11.79,3.31)
    }
    f.mesh.lamp(f.p(0,h+2,6.53),9.24)
    const c=f.at(i%2?14.52:12.8,i%2?12.8:14.52,pi/4)
    c.box('basalt',0,h,0,8.64,.43,.51)
    rail(c,8.71,h,0)
  }
  crowd(p,h,-2.1,12.62,4)
  crowd(p,h,4.78,-11.37,2)
}

function giza(p:Plaza){
  // Broken courses of limestone bedrock exposed below the original photogrammetry.
  // The blasted edges drop into the sand, with no contemporary paved ring.
  let seed=83
  const rng=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const rock:Plan=[]
  for(let i=0;i<4;i++){
    const f=side(p,i)
    for(let j=0;j<20;j++){
      const q=f.p(-118+j*11.8,0,117+1.82*rng()+2.17*Math.cos(.8*j+3*i))
      rock.push([q.x,q.z])
    }
  }
  p.solid('outcrop',rock,0,.36,expand(rock,-1.24))
  doorway(p)
  // Separate random stream keeps both the site's extents and its neighbours fixed.
  let duneSeed=1445
  const gust=()=>{duneSeed=(Math.imul(1664525,duneSeed)+1013904223)>>>0;return duneSeed/4294967296}
  summit(p,gust)
  for(let j=0;j<4;j++){
    const face=side(p,j)
    apron(face,j,gust)
    let x=-115
    while(x<115){
      const w=1.61+2.17*rng()
      const row=face.at(x+.5*w,115.74+rng()*1.16)
      const h=.58+.64*rng()
      if(rng()>.14)row.solid('outcrop',court(w,3.82,.17),0,h,court(w-.156,3.53,.42))
      x+=w+.03
    }
    for(let i=0;i<72;i++){
      const x=(rng()-.5)*242,z=119.38+rng()**2*8.6,size=.39+rng()**2*2.18
      const b=face.at(x,z,rng()*pi)
      const shape:Plan=oval(size,size*(.37+rng()*.32),6).map(([x,z])=>[x*(.65+.43*rng()),z*(.76+.34*rng())])
      b.solid(rng()>.56?'outcrop':'core',shape,0,.07+size*.33,shape.map(([x,z])=>[x*.68,z*.58]))
    }
  }
}

const builders:Record<string,(p:Plaza)=>void>={
  rio,liberty,ben,giza,nseoul,santiago,auckland,eiffel,tokyo,empire,petronas:twins,
  taipei,one,cn,lotte,makkah,shanghai,skytree,merdeka,burj
}
export function sites(id:string,s:Structure){
  builders[id](new Plaza(s))
}


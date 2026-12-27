// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Structure,Plaza,tau,around,arch,build,diamond,random,rim,sides,spandrel,windowArch} from './kit.ts'
import {archivolt,pillar} from './columns.ts'
import {crown} from './belfry.ts'

function entrance(p:Plaza){
  p.box('void',0,-.59,.033,1.96,3.76,.18)
  for(const sign of sides){
    p.box('timber',sign*.44,-.54,.136,.864,3.52,.053)
    for(let j=0;j<3;j++){
      p.box('oak',sign*.44,-.36+j*1.048,.178,.7,.955,.064)
      p.box('timber',sign*.44,-.258+j*1.048,.216,.54,.761,.053)
    }
    p.box('marble',sign*1.091,-.58,.137,.359,3.774,.34)
    p.box('clean',sign*1.091,2.961,.14,.413,.29,.44)
  }
  arch(p,4.06,.74,1.26,.26,.316,'marble',21,'pearl')
  arch(p,4.06,1.27,1.34,.32,.284,'clean',24)
  p.box('pearl',0,3.191,.13,2.55,.85,.26)
  p.box('clean',0,3.86,.19,2.728,.21,.42)
  for(let i=0;i<21;i++)diamond(p.at((i-10)*.116,0),3.567,.084,.278,i%2?['rose','warm']:['grey','moss'])
  p.box('rose',0,4.159,.088,.071,.503,.038)
  p.box('rose',0,4.386,.088,.497,.067,.038)
}
function first(p:Plaza){
  const s=p.mesh
  for(let i=0;i<18;i++)s.shell('base',-.84+i*.59,-.84+(i+1)*.59,7.39,7.39,150,false)
  for(const y of [1.65,3.9,6.1])s.shell('grey',y,y+.151,7.408,7.408,150,false)
  rim(p,-.83,8.002,.22,.83,'grey')
  rim(p,-.615,7.897,.143,.63,'marble')
  // Fifteen blind arcades over the sunken entrance, with layered lozenges.
  const count=15,rad=7.526,interval=tau/count
  for(let i=0;i<count;i++){
    const a=i*interval+Math.PI
    const pier=around(p,a-interval*.5,rad)
    pillar(pier,-.58,7.529,.38,i===4||i===7?'grey':i%2?'ash':'warm',2)
    const bay=around(p,a,7.38)
    spandrel(bay,7.529,1.362,3.176,9.809,.446,.629,'marble',22)
    archivolt(bay,7.529,1.303,.62,2)
    const patterns=i%3?['clean','band','warm','clean','ash','dark','pearl']:['pearl','warm','dark','clean','ash','moss','marble']
    diamond(bay,7.935,1.099,.075,patterns)
    // Contrasting stone triangles run through the frieze above the capitals.
    for(const sign of sides){
      s.triangle('grey',bay.p(0,9.542,.464),bay.p(sign*1.575,8.653,.464),bay.p(sign*1.575,9.54,.464))
      s.triangle('pearl',bay.p(sign*.298,9.544,.469),bay.p(sign*1.004,9.218,.469),bay.p(sign*1.334,9.545,.469))
    }
    if(i===0)entrance(bay)
    else if(i%3===1)windowArch(bay,2.484,.355,1.41,.086,'void',false)
    if(i!==0)for(const sign of sides)bay.box('band',sign*.783,5.079,.002,.079,.081,.019)
  }
  s.shell('travertine',9.492,9.905,7.887,7.92,150)
  rim(p,9.686,7.98,.089,.6,'clean')
  rim(p,9.775,8.02,.178,.47,'pearl')
  s.shell('marble',9.933,10.2,8.016,8.114,150)
}
function arcade(p:Plaza,floor:number,rand:()=>number){
  const s=p.mesh,base=10.2+floor*6.3,top=base+6.3,spring=top-1.398
  const count=30,rad=7.55,interval=tau/count,width=2*rad*Math.sin(interval*.5)
  const core=5.84-floor*.045
  for(let part=0;part<12;part++)s.shell('core',base+part*.525,base+(part+1)*.525,core,core,150,false)
  for(let i=0;i<count;i++){
    const a=i*interval+Math.PI
    const pier=around(p,a-interval*.5,rad)
    const t=rand()
    pillar(pier,base,spring,.206+(i%4)*.003,t>.86?'ash':t>.69?'pearl':t>.59?'travertine':'marble',1,t<.052)
    const bay=around(p,a,rad*Math.cos(interval*.5))
    spandrel(bay,spring,.665,width+.026,top-.277,.281,.648,'marble',14)
    archivolt(bay,spring,.641,.354)
    // The rib travels across the gallery, under the external impost.
    pier.box('pearl',0,spring-.088,-.94,.326,.136,1.939)
    pier.box('travertine',0,spring-.238,-1.645,.486,.259,.417)
    const wall=around(p,a,core)
    if(i===(5+floor*7)%30||i===(17+floor*7)%30){
      windowArch(wall,base,.924,2.33,.071,'void')
      for(let j=0;j<5;j++)wall.column('iron',(j-2)*.183,.107,base,base+1.14,.015)
      s.beam('iron',wall.p(-.498,base+1.136,.11),wall.p(.498,base+1.136,.11),.024,6)
    }else if((i+floor)%11===0)windowArch(wall,base+1.651,.27,1.16,.03,'pane',false)
    for(const sign of sides)s.triangle(i%3?'warm':'ash',bay.p(sign*.286,top-.397,.295),bay.p(sign*.76,top-.397,.295),bay.p(sign*.76,top-.897,.295))
    for(let j=0;j<5;j++)bay.box('clean',-.677+j*.34,top-.347,.365,.164,.134,.123)
  }
  rim(p,top-.456,7.896,.091,.416,'warm',120)
  rim(p,top-.365,7.939,.127,.395,'pearl',120)
  rim(p,top-.25,7.969,.077,.535,'clean',120)
  s.shell('marble',top-.172,top,7.967,8.043,120)
  if(floor===5){
    for(let i=0;i<90;i++){
      const a=around(p,i*tau/90,0),b=around(p,(i+1)*tau/90,0)
      s.quad(i%4?'pearl':'warm',a.p(0,top+.019,8.015),b.p(0,top+.019,8.015),b.p(0,top+.019,5.88),a.p(0,top+.019,5.88))
    }
  }
}
export function tower(){
  const s=new Structure(),p=new Plaza(s),rand=random(1173)
  first(p)
  for(let floor=0;floor<6;floor++)arcade(p,floor,rand)
  crown(p)
  const geo=build(s)
  // Later builders compensated part of the lean. Leave both ends on the
  // surveyed overall axis and curve the centre line by about 14 centimetres.
  const pos=geo.attributes.position, normal=geo.attributes.normal
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),z=pos.getZ(i)
    const f=Math.max(0,Math.min(1,y/56.15)),slope=.0103*(1-2*f)
    pos.setXYZ(i,pos.getX(i),y-slope*z,z+.579*f*(1-f))
    normal.setXYZ(i,normal.getX(i),normal.getY(i)-slope*normal.getZ(i),normal.getZ(i)+slope*normal.getY(i))
  }
  geo.computeBoundingSphere()
  return geo
}

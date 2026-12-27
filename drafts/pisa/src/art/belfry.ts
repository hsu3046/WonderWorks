// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Plaza,arch,around,ball,diamond,rim,sides,spandrel,tau} from './kit.ts'
import {archivolt,balustrade,pillar} from './columns.ts'

// Cast bronze bells with independently modelled lips, waist, headstock,
// trunnions, hanging clapper and green oxidation on the older castings.
function bell(p:Plaza,y:number,r:number,finish:string){
  const profile=[[0,1],[.055,1.018],[.13,.97],[.19,.86],[.31,.79],[.69,.67],[1.23,.56],[1.37,.51],[1.45,.38],[1.5,.09]]
  const n=30
  const at=(i:number,t:number,x:number)=>around(p,i*tau/n,x*r).p(0,y+t*r,0)
  for(let i=0;i<n;i++)for(let j=1;j<profile.length;j++){
    const [h,u]=profile[j-1], [top,v]=profile[j]
    p.mesh.quad(finish,at(i,h,u),at(i+1,h,u),at(i+1,top,v),at(i,top,v))
    if(j<=4)p.mesh.quad('iron',at(i+1,h,u-.06),at(i,h,u-.06),at(i,top,v-.06),at(i+1,top,v-.06))
  }
  rim(p,y,1.01*r,.049*r,.082*r,'bronze',n)
  for(const [t,u] of [[.207,.869],[.238,.84],[1.098,.61],[1.18,.597]])rim(p,y+t*r,u*r,.035*r,.085*r,'bronze',n)
  p.column('iron',0,0,y-.17*r,y+1.79*r,.053,.062)
  ball(p.mesh,'iron',p.p(0,y-.1*r,0),.137*r)
  p.box('timber',0,y+1.54*r,0,2.06*r,.32*r,.39*r)
  p.mesh.beam('iron',p.p(-1.12,y+1.675*r,0),p.p(1.12,y+1.675*r,0),.051,8)
  for(const sign of sides){
    p.column('iron',sign*.28*r,0,y+1.36*r,y+1.92*r,.043)
    p.box('iron',sign*1.02,48.13,0,.15,y+1.75*r-48.13,.18)
    p.mesh.beam('iron',p.p(sign*1.02,y+1.61*r,0),p.p(sign*1.02,48.15,-1.02),.055,5)
  }
}

export function crown(p:Plaza){
  const s=p.mesh
  const count=12,r=5.58,w=2*r*Math.sin(Math.PI/count)
  rim(p,48,5.91,.82,1.59,'base')
  rim(p,48.78,5.94,.11,1.55,'band')
  // Paired openings, alternating with the decorated blind lunettes.
  const bells=[.865,.475,.66,.51,.586,.43,.73]
  const open=[0,2,4,5,7,9,11]
  for(let i=0;i<count;i++){
    const a=tau*i/count
    const pier=around(p,a-Math.PI/count,r),face=around(p,a,r*Math.cos(Math.PI/count))
    const id=open.indexOf(i)
    pillar(pier,48.13,54.15,.227,'clean',2)
    const q=around(p,a-Math.PI/count,5.02)
    q.box('wall',0,48.15,0,.79,6.38,1.12)
    for(const y of [49.36,50.5,51.64,52.78])q.box('grey',0,y,0,.804,.177,1.14)
    // Heavy striped arches behind the paired outer columns.
    const spring=id%2?51.755:52.46
    const rad=id===0?.93:.81
    if(id>=0){
      spandrel(face,spring,rad,w+.36,55.59,.117,1.34,'wall',18)
      arch(face,spring,rad,rad+.29,.167,1.44,'clean',17,'grey')
      arch(face,spring,rad+.29,rad+.35,.192,.148,'marble',21)
      for(const sign of sides){
        face.box('wall',sign*(w*.25+rad*.5),48.81,-.491,w*.5-rad,spring-48.77,1.22)
        for(let y=49.36;y<spring-.1;y+=1.14)face.box('grey',sign*(w*.25+rad*.5),y,-.5,w*.5-rad,.177,1.31)
      }
      for(const t of sides){
        face.box('pearl',t*.971,48.81,.14,.185,spring-48.71,.161)
        face.box('warm',t*.924,spring-.103,.17,.414,.12,.27)
      }
      face.box('pearl',0,48.85,.047,2.01,.14,.394)
      for(let j=-4;j<=4;j++)face.column('iron',j*.181,.014,48.954,50.027,.012)
      face.mesh.beam('iron',face.p(-.864,50.02,.014),face.p(.864,50.02,.014),.032,7)
      bell(face.at(0,-.954),id%2?49.61:49.97,bells[id],id%3?'patina':'bronze')
    }else{
      face.box('wall',0,48.79,-.49,w+.37,6.78,1.21)
      for(const y of [49.36,50.5,51.64,52.78])face.box('grey',0,y,-.46,w+.37,.177,1.2)
      diamond(face,51.95,1.09,.166)
    }
    spandrel(face,54.15,1.139,w+.05,55.54,.311,.935,'marble',20)
    archivolt(face,54.15,1.139,.413,2)
    if(id<0)arch(face,54.15,.02,1.1,.217,.16,'pearl',15,'warm')
    for(const sign of sides)face.box('clean',sign*1.15,53.95,.06,.57,.196,.69)
  }
  rim(p,55.42,5.91,.265,1.57,'pearl')
  rim(p,55.646,6.03,.134,1.68,'clean')
  rim(p,55.778,6.117,.11,1.85,'marble')
  rim(p,55.877,6.143,.157,2.55,'ash')
  rim(p,56.02,6.196,.125,3.82,'marble')
  // Modillions under the drip edge and the radial inner roof.
  for(let i=0;i<96;i++){
    const bay=around(p,tau*i/96,5.947)
    bay.box('clean',0,55.476,0,.188,.326,.35)
    bay.column('warm',0,0,55.357,55.643,.069,.141,8)
    const a=around(p,tau*i/96,0),b=around(p,tau*(i+1)/96,0)
    s.quad(i%5?'pearl':'warm',a.p(0,56.15,5.99),b.p(0,56.15,5.99),b.p(0,56.15,2.28),a.p(0,56.15,2.28))
    if(i%2===0)s.beam('grey',a.p(0,56.153,5.99),a.p(0,56.153,2.28),.01,4)
  }
  rim(p,56.135,2.55,.183,.34,'pearl')
  for(let i=-12;i<=12;i++){
    const x=i*.18,z=Math.sqrt(2.31**2-x*x)
    s.beam('iron',p.p(x,56.17,-z),p.p(x,56.17,z),.025,5)
    s.beam('iron',p.p(-z,56.15,x),p.p(z,56.15,x),.025,5)
  }
  balustrade(p,2.5,56.245,.85,18)
  balustrade(p,5.86,56.14,1.05,34)
  balustrade(p,7.64,47.99,1.11,42)
  rim(p,47.88,6.21,.27,1.84,'marble')
  p.column('iron',-1.25,-4.94,56.12,62.31,.065,.036,10)
  ball(s,'brass',p.p(-1.25,62.34,-4.94),.092)
}

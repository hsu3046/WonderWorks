// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V} from 'three'
import {Structure,tau} from './structure'

const axis=new V(0,1,0)
// Fixed-height surveyors. Their shoes and the top of their headgear bound a 1.75 m figure.
export function visitor(s:Structure,point:V,bearing:number,coat='orange',waving=false){
  const p=(x:number,h:number,z:number)=>new V(x,h,z).applyAxisAngle(axis,bearing).add(point)
  const oval=(key:string,x:number,h:number,z:number,w:number,y:number,d:number)=>{
    const t=(i:number,j:number)=>{
      const a=tau*i/10,b=tau*(j/12-.25)
      return p(x+w*Math.cos(b)*Math.sin(a),h+y*Math.sin(b),z+d*Math.cos(b)*Math.cos(a))
    }
    for(let i=0;i<10;i++)for(let j=0;j<6;j++)s.quad(key,t(i,j),t(i+1,j),t(i+1,j+1),t(i,j+1))
  }
  const boots='tyre',attire=coat==='red'?'red':'denim'
  for(const a of [-1,1]){
    const step=a*.075
    oval(boots,a*.125,.066,step+.043,.076,.066,.154)
    const ankle=p(a*.125,.102,step),knee=p(a*.116,.504,.033+step*.46),hip=p(a*.092,.895,0)
    s.beam(attire,ankle,knee,.066,9,.076)
    s.beam(attire,knee,hip,.082,9,.097)
    s.beam(boots,p(a*.125,.068,step),p(a*.122,.163,step),.074,9,.073)
    const shoulder=p(a*.189,1.362,.003),elbow=p(a*(waving?.391:.257),waving?1.53:1.097,.029)
    const hand=p(a*(waving?.49:.213),waving?1.702:.883,.124)
    s.beam(coat,shoulder,elbow,.074,10,.062)
    s.beam(coat,elbow,hand,.065,10,.041)
    oval(boots,a*(waving?.496:.213),waving?1.704:.86,.13,.043,.045,.053)
    oval(coat,a*.169,1.359,0,.094,.084,.083)
    for(const b of [-1,1])s.beam(boots,p(a*.045,1.006,b*.142),p(a*.14,1.41,b*.092),.023,6)
  }
  oval(attire,0,.92,0,.19,.13,.136)
  oval(coat,0,1.201,0,.214,.277,.136)
  s.beam(coat,p(0,.915,0),p(0,1.395,0),.155,12,.132)
  s.beam(boots,p(0,.948,0),p(0,1.018,0),.176,12)
  oval('bronze',0,1.575,.015,.098,.127,.108)
  oval('tyre',0,1.612,-.028,.106,.105,.092)
  oval('ivory',0,1.662,.004,.122,.088,.128)
  oval('silver',0,1.641,.044,.128,.014,.153)
  oval('steel',0,1.596,.104,.089,.031,.03)
}


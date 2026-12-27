// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A small crowd for scale. Derived from Skyline's 1.75 m surveyors, with
// unhelmeted heads and relaxed arms. The south landing strip stays clear.
import {Vector3 as V} from 'three'
import {Structure,build,random,tau,tint,sides,half} from './kit.ts'

const garments=[0xb85232,0xe6dac4,0x356175,0x312f34,0xe4ddd5,0xd89a31,0x443f4e,0x742e39,0xe3e0e3,0x576658,0x26252b]
const hair=[0x342120,0x865031,0x563d29,0x2b2520,0xbca789]
const shades=[0xb58265,0x88513e,0xe1a484,0xd59c7c,0xb57454]
const trousers=[0x253140,0x60544d,0x435e7a,0x313137,0x3b493d,0x343744,0xa99879]
const up=new V(0,1,0)
export function crowd(){
  const rand=random(17529),s=new Structure()
  const choose=(values:number[])=>tint(values[Math.floor(rand()*values.length)],5)
  function visitor(x:number,z:number,bearing:number,scale:number){
    const point=new V(x,-.025,z)
    const p=(u:number,h:number,w:number)=>new V(u,h,w).multiplyScalar(scale).applyAxisAngle(up,bearing).add(point)
    const coat=choose(garments),skin=choose(shades),boots='void',attire=choose(trousers)
    const step=.23*rand(),photo=rand()<.164,hat=rand()<.135
    const oval=(key:string,u:number,h:number,w:number,a:number,b:number,d:number)=>{
      const t=(i:number,j:number)=>{
        const angle=tau*i/6,beta=tau*(j/8-.25)
        return p(u+a*Math.cos(beta)*Math.sin(angle),h+b*Math.sin(beta),w+d*Math.cos(beta)*Math.cos(angle))
      }
      for(let i=0;i<6;i++)for(let j=0;j<4;j++)s.quad(key,t(i,j),t(i+1,j),t(i+1,j+1),t(i,j+1))
    }
    for(const a of sides){
      const ankle=p(a*.116,.083,a*step),knee=p(a*.097,.47,.035+a*step*.51),hip=p(a*.091,.897,0)
      s.beam(boots,ankle,p(a*.116,.064,a*step+.142),.077,6,.071)
      s.beam(attire,ankle,knee,.062,6,.078)
      s.beam(attire,knee,hip,.081,6,.102)
      const shoulder=p(a*.18,1.373,.01),elbow=p(a*(photo?.25:.239),photo?1.236:1.087,.029-a*step*.52)
      const hand=p(a*(photo?.076:.22),photo?1.58:.875,photo?.275:.073-a*step*.72)
      s.beam(coat,shoulder,elbow,.076,6,.059)
      s.beam(photo?skin:coat,elbow,hand,.061,6,.051)
    }
    if(photo)s.beam('iron',p(-.08,1.58,.275),p(.08,1.58,.275),.061,4)
    oval(attire,0,.886,0,.198,.124,.155)
    s.beam(coat,p(0,.909,0),p(0,1.384,0),.177,8,.193)
    oval(coat,0,1.35,0,.217,.124,.162)
    s.beam(skin,p(0,1.412,0),p(0,1.511,.027),.069)
    oval(skin,0,1.584,.024,.108,.15,.104)
    oval(hat?'pearl':choose(hair),0,1.639,-.017,.126,.127,.118)
    if(hat)oval('pearl',0,1.636,.044,.155,.025,.189)
    if(rand()<.35)oval(choose(trousers),0,1.196,-.177,.189,.241,.113)
  }
  function group(x:number,z:number,n:number,angle=0){
    for(let i=0;i<n;i++){
      const a=i*2.4,r=i?.62+.245*i:0
      const u=x+Math.sin(a)*r,v=z+Math.cos(a)*r
      visitor(u,v,angle+rand()*1.267-.634,rand()<.085?.698:.901+.145*rand())
    }
  }
  for(let i=0;i<19;i++)group(-21.37-9.693*i,31.26+rand()*5.247,1+Math.floor(rand()*4),half)
  for(let i=0;i<11;i++)group(-52.361-rand()*6.842,24.71-2.791*i,1+Math.floor(rand()*3),2.584)
  for(let i=0;i<8;i++)group(-25.365+rand()*5.743,-3.48-i*4.15,2+Math.floor(rand()*3),2.5)
  group(-11.55,13.71,3,2.51)
  group(-6.82,21.708,2,2.46)
  group(-12.57,-4.43,4,1.45)
  group(-6.192,-12.146,3,.048)
  group(2.174,-13.816,2,-.57)
  group(7.792,-12.495,3,-.32)
  group(15.62,-5.941,3,-1.66)
  group(31.045,-7.65,4,-1.31)
  group(-142.786,-45.705,5)
  group(-151.88,-42.32,3)
  return build(s)
}

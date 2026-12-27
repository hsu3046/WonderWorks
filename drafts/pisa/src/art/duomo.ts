// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Plaza,arch,around,ball,cross,diamond,half,rim,sides,spire,tau,windowArch} from './kit.ts'
import {pillar} from './columns.ts'

function pitch(p:Plaza,w:number,d:number,lo:number,high:number,key:string,gable=true){
  const a=w/2,b=d/2
  for(const side of sides){
    const x=side*a
    p.mesh.quad(key,p.p(x,lo,b),p.p(x,lo,-b),p.p(0,high,-b),p.p(0,high,b))
    p.box('warm',x,lo-.27,0,.28,.29,d+.08)
    if(gable){
      const z=side*(b-.092)
      p.mesh.triangle('stripes',p.p(-a,lo,z),p.p(a,lo,z),p.p(0,high,z))
    }
    for(const edge of sides)p.mesh.beam('marble',p.p(x,lo,edge*b),p.p(0,high,edge*b),.138,6)
  }
  p.mesh.beam('pearl',p.p(0,high,b),p.p(0,high,-b),.113,7)
}
function gallery(p:Plaza,w:number,n:number,y:number,h:number){
  const pitch=w/n,rad=.414*pitch
  p.box('warm',0,y,-.12,w,.157,1.28)
  p.box('marble',0,y+h-.35,-.12,w,.316,1.23)
  for(let i=0;i<=n;i++){
    const pier=p.at(-w/2+i*pitch,.11)
    const spring=y+h-.347-rad
    pillar(pier,y+.13,spring,pitch*.088,i%5?'clean':'grey',0)
    if(i===n)continue
    arch(pier.at(pitch/2,0),spring,rad,rad+.175,.171,.59,'clean',9)
  }
}
function portal(p:Plaza,w:number,h:number){
  p.box('void',0,.33,.165,w,h,.42)
  for(const side of sides){
    p.box('patina',side*w*.247,.48,.407,.48*w,h-.35,.134)
    p.box('pearl',side*(w/2+.17),.27,.238,.347,h+.17,.676)
    for(let j=0;j<6;j++)for(let k=0;k<2;k++)p.box('moss',side*(.126+k*.237)*w,.65+j*(h-.67)/6,.496,.213*w,(h-.86)/6,.06)
  }
  const hb=.46+h
  p.box('clean',0,h+.14,.36,w+.94,.331,.787)
  arch(p,hb,.01,w*.514,.34,.279,'bronze',14)
  arch(p,hb,w*.514,w*.624,.471,.525,'pearl',16,'warm')
  arch(p,hb,w*.624,w*.681,.557,.596,'clean',16)
  diamond(p,hb+.63,.43,.39,['brass','patina','brass'])
}
function aisle(p:Plaza,w:number,n:number,openings:boolean,door:number){
  const step=w/n,r=step*.433
  for(let i=0;i<=n;i++){
    const x=-w*.5+step*i
    const pilaster=p.at(x,.114)
    pilaster.box('pearl',0,.29,0,.49,9.43,.427)
    pilaster.box('clean',0,9.28,0,.72,.37,.572)
    pilaster.box('marble',0,.398,0,.767,.574,.677)
    if(i===n)continue
    const bay=p.at(x+step/2,.048)
    arch(bay,9.62,r,r+.246,.344,.407,'clean',12)
    arch(bay,9.62,r+.25,r+.32,.379,.173,'ash',12)
    if(i===door)portal(bay,2.47,4.4)
    else if(openings&&(i%3!==1)){
      windowArch(bay,6.185,1.21,3.457,.046,'pane',true)
      bay.box('iron',0,6.21,.103,.054,3.293,.083)
      for(let k=1;k<5;k++)bay.box('bronze',0,6.1+k*.592,.099,1.23,.033,.089)
    }else diamond(bay,9.666,1.12,.029)
    if(i%2===0)windowArch(bay,13.193,.949,3.63,.04,'pane',true)
    else diamond(bay,15.8,.86,.024,['pearl','grey','warm','dark','marble'])
    bay.box('clean',-step*.5,12.14,.11,.303,5.24,.22)
  }
  for(const y of [.68,11.96,17.39])p.box('marble',0,y,.17,w+.462,.233,.512)
}
function basilica(p:Plaza,w:number,d:number,n:number,main:boolean){
  const a=w/2,b=d/2
  p.box('travertine',0,.026,0,w+2.55,.21,d+2.55)
  p.box('clean',0,.21,0,w+1.54,.23,d+1.54)
  p.box('stripes',0,.4,0,w,17.52,d)
  pitch(p,w+.74,d+.65,17.951,24,'lead')
  const inner=main?15.619:12.861, eaves=main?28.8:28.1
  p.box('stripes',0,17.81,0,inner,eaves-17.81,d)
  pitch(p,inner+.64,d+.71,eaves+.07,eaves+4.539,'lead')
  for(const sign of sides){
    const side=p.at(sign*a,0,sign*half)
    aisle(side,d,n,true,main?4:2)
    const home=p.at(sign*(inner*.5+.03),0,sign*half)
    const number=Math.round(d/3.22)
    for(let i=0;i<number;i++){
      const bay=home.at(d*((i+.5)/number-.5),0)
      const visible=main?(bay.x<-62.72||bay.x>-49.28):Math.abs(bay.z+43)>8.13
      if(!visible)continue
      windowArch(bay,22.704,1.181,4.235,.068,'void',true)
      pillar(bay.at(-d/number*.5,.084),21.873,26.656,.187,'marble',0)
      arch(bay,26.656,d/number*.398,d/number*.495,.257,.39,'clean',12)
      bay.box('warm',0,28.408,.156,.34,.44,.53)
    }
    home.box('marble',0,21.72,.083,d+.143,.256,.411)
    home.box('clean',0,eaves-.394,.089,d+.33,.328,.446)
    for(let k=0;k<n;k++){
      const bay=home.at(d*((k+.5)/n-.5),0)
      spire(bay,eaves+.199,.152,.83)
    }
    const end=p.at(0,sign*b,sign>0?0:Math.PI)
    aisle(end,w,main?7:6,false,-1)
    for(const e of sides){
      end.box('marble',e*(inner/2-.305),21.857,.116,.537,6.83,.36)
      windowArch(end.at(e*1.846,.076),22.86,1.479,4.34,.058,'void')
      diamond(end.at(e*4.4,.106),26.041,.943,.137)
      spire(end.at(e*inner*.49,.15),eaves,.247,1.414)
    }
    end.box('marble',0,28.16,.079,inner,.309,.518)
    diamond(end,29.994,1.138,.058)
    cross(end.at(0,.22),eaves+4.44,1.48)
  }
}
// Ribbed drum and pointed cupola. Each horizontal row follows a separate
// profile so the silhouette stays round above the buttresses.
export function cupola(p:Plaza,r:number,lo:number,height:number,n:number,baptistery=false){
  const rows=17
  const point=(i:number,j:number,more=0)=>{
    const a=tau*i/n,t=j/rows
    const u=r*(.104+.896*Math.cos(t*half))*(1-.154*t)+more
    return p.p(Math.sin(a)*u,lo+height*(.778*Math.sin(t*half)+.222*t),Math.cos(a)*u)
  }
  for(let i=0;i<n;i++){
    const tone=baptistery&&Math.cos(tau*i/n)<0?'pantile':i%7?'dome':'lead'
    for(let j=0;j<rows;j++){
      p.mesh.quad(tone,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1))
      if(i%2===0)p.mesh.beam(baptistery?'pearl':'ash',point(i,j,.033),point(i,j+1,.033),baptistery?.121:.06,5)
    }
  }
  const y=lo+height
  p.column('ash',0,0,y-.22,y+.35,r*.121,r*.117,24)
  p.column('bronze',0,0,y+.331,y+.818,.42,.48,16)
  ball(p.mesh,'bronze',p.p(0,y+1.18,0),.56,.649)
  cross(p,y+1.687,1.722)
}

function apse(p:Plaza,r:number,small:boolean){
  const n=small?9:11,top=small?14.2:20.26,base=small?9:11.93
  const width=2*r*Math.sin(half/n)
  p.column('wall',0,0,.336,top,r-.37,r-.37,n*4)
  for(let k=0;k<n;k++){
    const angle=Math.PI*((k+.5)/n-.5)
    const face=around(p,angle,r*Math.cos(half/n))
    const column=around(p,angle-half/n,r)
    const spring=base-width*.56
    pillar(column,.4,spring,small?.173:.221,k%4?'marble':'pearl',0)
    arch(face,spring,width*.41,width*.498,.177,.399,'clean',12)
    if(k%2)diamond(face,spring,.719,-.18)
    else windowArch(face.at(0,-.18),spring-4.73,.89,3.62,.038,'void',true)
    const count=small?1:2
    for(let j=0;j<count;j++){
      const opening=face.at(width*((j+.5)/count-.5),0)
      const right=opening.at(-width/count/2,.034)
      pillar(right,base+.3,top-1.091,.137,'clean',0)
      arch(opening,top-1.091,width/count*.393,width/count*.474,.184,.424,'marble',8)
      if((k+j)%3===1)windowArch(opening.at(0,-.27),base+1.04,.617,top-base-2.23,.079,'pane',false)
    }
  }
  for(const y of [.47,base,top-.24])rim(p,y,r+.263,.29,.88,'marble',n*4)
  p.column('lead',0,0,top,top+3.54,r+.223,.32,n*4)
  if(!small)for(let j=0;j<24;j++){
    const a=around(p,tau*j/24,r+.1)
    p.mesh.beam('grey',a.p(0,top+.077,0),p.p(0,top+3.72,0),.069,5)
  }
}

export function duomo(plaza:Plaza){
  const p=plaza.at(-56,-43)
  const nave=p.at(-19.1,0,-half),naveLength=90
  basilica(nave,34.12,naveLength,21,true)
  basilica(p,25.83,64.72,15,false)
  apse(p.at(25.9,0,half),8.38,false)
  for(const s of sides)apse(p.at(0,s*32.22,s>0?0:Math.PI),5.758,true)
  // Four orders of diminutive open loggias over the western portico.
  const front=nave.at(0,naveLength/2+.939)
  front.box('stripes',0,17.23,-1.13,30.86,4.94,1.22)
  front.box('stripes',0,28.5,-1.132,15.94,2.48,1.231)
  for(const k of [-1,0,1])portal(front.at(k*9.658,0),k?3.12:4.59,k?5.5:6.746)
  gallery(front,34.11,19,12.194,5.38)
  gallery(front,31.21,17,17.57,4.655)
  gallery(front,15.96,9,22.192,4.77)
  gallery(front,15.91,9,26.953,4.202)
  for(const s of sides)front.mesh.beam('marble',front.p(s*8.126,31.049,.24),front.p(0,34.168,.24),.223,7)
  front.mesh.triangle('marble',front.p(-7.98,31.046,0),front.p(7.98,31.046,0),front.p(0,34.203,0))
  // Crossing dome with a crown of slender Gothic gables.
  p.column('stripes',0,0,24,34.647,10.36,10.36,64)
  rim(p,31.021,10.71,.293,.772,'pearl',80)
  rim(p,34.28,10.61,.53,.82,'clean',80)
  for(let j=0;j<40;j++){
    const bay=around(p,j*tau/40,10.673)
    windowArch(bay,31.274,.825,2.741,.026,'pane',false)
    pillar(bay.at(-.775,.012),31.2,33.48,.113,'marble',0)
    for(const sign of sides)p.mesh.beam('clean',bay.p(sign*.816,33.45,.073),bay.p(0,35.193,.073),.135,5)
    spire(bay,35.086,.109,.745)
  }
  cupola(p,10.472,34.432,10.886,80)
}

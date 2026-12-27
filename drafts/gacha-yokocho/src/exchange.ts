// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {changer} from './change'
import {chars,logo,printed,round} from './graphics'
import {coat,draw,pi,type Sculpt} from './sculpt'
import {fastener,lacquer,waves} from './finishes'
import type {Station} from './layout'

const {inlet,cup,height,width,depth,base,footprint}=changer
const white='#fffdf4',navy='#123c58',black='#181d23',steel='#dedfdb',red='#bf291c'
const top=1.355,low=.843
// One drawing unit is a millimetre, including the occlusion under the bezel.
function face(){
  return printed(draw(1280,2048,(c,w,h)=>{
    c.save();c.scale(4,4);c.translate(160,0)
    const y=(v:number)=>(top-v)*1000
    const text=(label:string,x:number,v:number,size:number,span:number,tint=navy,weight=800)=>
      chars(c,label,x,y(v),size,span,tint,weight)
    const enamel=c.createLinearGradient(-160,0,159,400)
    enamel.addColorStop(0,'#d6dad9');enamel.addColorStop(.36,'#fffffc')
    enamel.addColorStop(.89,'#ecece7');enamel.addColorStop(1,'#c8c7c4')
    c.fillStyle=enamel;c.fillRect(-160,0,320,512)
    const band=c.createLinearGradient(0,0,0,112)
    band.addColorStop(0,'#1f5776');band.addColorStop(.56,'#133d60');band.addColorStop(1,'#072f4e')
    c.fillStyle=band;c.fillRect(-160,0,320,110)
    waves(c,-160,0,320,110,20,'#deedf417')
    text('両 替 機',0,1.313,46,211,white,900)
    text('M O N E Y    C H A N G E R',0,1.274,10.8,190,'#ffe4a1')
    for(const x of [-120,120])round(c,x-24,79,48,1,0,'#dac496')
    round(c,-160,108,320,3,0,'#dfba68')
    text('千円札専用',0,1.207,19,147,red,900)
    text('1,000 円',0,1.168,19,106,black)
    for(const x of [-59,59])text('▼',x,1.167,14,15,red)
    round(c,-125,y(1.187),51,22,2,black)
    text('取 扱 中',-99.5,1.175,10,41,'#7efeaa',700)
    round(c,74,y(1.187),51,22,2,'#303436')
    text('両替中止',99.5,1.175,8.8,44,'#8b8783',700)
    text('紙幣挿入口',0,1.056,10.5,80,black)
    text('紙幣は一枚ずつお入れください',0,1.035,8,173,navy,600)
    round(c,-148,y(1.019),296,1,0,'#9da4a7')
    round(c,-87,y(1.008),174,26,3,navy)
    text('100円硬貨 × 10枚',0,.994,15,158,white)
    for(const x of [-107,107])text('▼',x,.995,11,11,navy)
    text('硬貨取出口',0,.858,9.3,91,black)
    const shadow=(v:number,a:number,b:number,blur:number)=>{
      c.save();c.shadowOffsetY=blur*1.9;c.shadowBlur=blur*4;c.shadowColor='#211c1cd4'
      round(c,-a/2,y(v)-b/2,a,b,4,'#383536');c.restore()
    }
    shadow(inlet.y,122,54,4.3);shadow(.923,163,103,6)
    c.restore();lacquer(c,w,h,14)
  }),.435)
}
function apron(){
  return printed(draw(640,1560,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w*.46,h)
    g.addColorStop(0,'#0e304a');g.addColorStop(.22,'#205172');g.addColorStop(1,'#092338')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    waves(c,0,0,w,h,62,'#add3e419')
    for(const y of [13,h-17])round(c,0,y,w,4,0,'#d4b473')
    logo(c,320,639,76)
    chars(c,'カプセル横丁',320,802,62,482,white)
    chars(c,'C A P S U L E    Y O K O C H O',320,875,22,431,'#ffe1a9')
    lacquer(c,w,h)
  }),.41)
}

function inletUnit(s:Sculpt){
  const {width:w,height:h,gap,y}=inlet
  const bezel='#282c30',lip='#3b4245'
  s.block('#646968',[0,y,.006],[w+.005,h+.005,.009],.003)
  s.block(bezel,[0,y,.012],[w,h,.019],.0045)
  s.block('#06090c',[0,y,.021],[gap,.006,.002],0)
  s.block(lip,[0,y+.011,.023],[gap+.016,.015,.012],.002)
  s.block('#080d0e',[0,y+.0085,.029],[gap+.003,.008,.003],.001)
  s.block(new T.MeshBasicMaterial({color:'#75ffae'}),[0,y+.008,.0305],[gap-.006,.0031,.001],.00045)
  s.block('#12181c',[0,y-.009,.028],[.101,.012,.022],.0015)
  s.block(s.silver,[0,y-.0036,.032],[gap,.001,.019],.0004)
  for(const side of [-1,1]){
    const x=side*(gap/2+.003)
    s.block(lip,[x,y+.0003,.03],[.006,.017,.021],.0017)
    fastener(s,side*.055,y,.0216,.0023)
    for(let i=0;i<4;i++)s.block('#141618',[side*(.053+.0019*i),y+.018,.0216],[.0011,.01,.001],0)
  }
  for(let i=-3;i<=3;i++)s.block('#7d8387',[i*.011,y-.0032,.032],[.0007,.0004,.016],0)
}
function catchCup(s:Sculpt,metal:T.Material){
  const {floor,front,radius}=cup
  // A dark cavity, a separate chute, sloped cheeks and a shallow open tray.
  s.block('#393d41',[0,floor+.048,.004],[.169,.108,.008],.004)
  s.block(black,[0,floor+.048,.008],[.153,.097,.004],.002)
  s.block('#07090b',[0,floor+.079,.011],[.103,.022,.004],.001)
  s.block(metal,[0,floor+.094,.015],[.155,.008,.022],.002)
  s.block(metal,[0,floor-.003,.047],[.164,.006,.082],.002)
  s.block('#55565a',[0,floor-.00055,.047],[.152,.001,.077],.0004)
  s.block(metal,[0,floor+.0018,front+.001],[.164,.013,.005],.0015,[-.16,0,0])
  for(const sign of [-1,1]){
    s.flat(metal,[sign*(radius+.002),floor,0],[[.006,-.002],[front,-.002],[front,.008],[.023,.092],[.006,.094]],.003,.0007,[0,-pi/2,0])
    fastener(s,sign*.1,floor+.01,.002)
  }
}
export function exchangeUnits(s:Sculpt,fixtures:Station[],oak:T.Material){
  const panel=face(),front=apron(),metal=coat('#d5d8d7',.33,.69)
  for(const f of fixtures){
    if(f.kind!=='exchange')continue
    s.group([f.x,0,f.z],[0,f.yaw,0],1,()=>{
      if(f.z<0){
        s.block(oak,[0,.943,-.464],[.854,1.877,.168],.004)
        s.block('#624537',[0,.045,-.377],[.852,.09,.019],.003)
      }
      s.block('#33383d',[0,base/2,-depth/2],[footprint[0],base,footprint[1]],.004)
      for(const side of [-1,1])for(const z of [-.36,-.01])
        s.cyl(metal,[side*.199,.021,z],.009,.003,.008,undefined,6)
      s.block(steel,[0,(height+base)/2,-(depth+.021)/2],[width,height-base,depth-.021],.004)
      s.block('#41484a',[0,.695,-.021],[.334,1.342,.006],.001)
      s.block(white,[0,.695,-.009],[.336,1.344,.018],.003)
      s.block(metal,[0,(top+low)/2,.0005],[.325,top-low+.005,.002],.001)
      s.add(new T.PlaneGeometry(.32,top-low),panel,[0,(top+low)/2,.0016])
      s.add(new T.PlaneGeometry(.32,.78),front,[0,.439,.0004])
      for(const sign of [-1,1]){
        for(const y of [1.345,.855])fastener(s,sign*.15,y,.0017)
        s.block(metal,[-.169,.72+sign*.46,-.018],[.008,.085,.008],.002)
        for(let i=0;i<7;i++)s.block('#6e7376',[sign*.17,.119+i*.009,-.21],[.001,.003,.176],0)
      }
      inletUnit(s)
      catchCup(s,metal)
      const x=.132,y=1.047
      s.disk(black,[x,y,.003],.013,.003)
      s.disk(s.silver,[x,y,.005],.012,.006,.011)
      s.disk(metal,[x,y,.008],.0085,.001)
      s.block('#0d1217',[x,y,.0087],[.0026,.011,.001],.0004,[0,0,.119])
    })
  }
}

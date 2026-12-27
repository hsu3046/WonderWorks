// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {draw,pi,coat,type Sculpt} from './sculpt'
import {mixSeed,type Station} from './layout'
import {chars,printed,round,shellColors} from './graphics'
import {fastener,lacquer,waves} from './finishes'

export const chute={y:1.115,z:.066,radius:.135}
const cream='#fffbf0',dark='#14312f',green='#116657'

function decal(){
  return printed(draw(1062,2172,(c,w,h)=>{
    const panel=c.createLinearGradient(0,0,w*.29,h)
    panel.addColorStop(0,'#328874');panel.addColorStop(.3,'#146354');panel.addColorStop(1,'#074a41')
    c.fillStyle=panel;c.fillRect(0,0,w,h)
    waves(c,0,0,w,h,73,'#ffffff1a')
    c.lineWidth=4;c.strokeStyle='#efd089';c.strokeRect(20,20,w-40,h-40)
    c.shadowColor='#00100b9a';c.shadowOffsetY=4;c.shadowBlur=5
    chars(c,'カプセル回収',w/2,175,130,868,cream)
    c.shadowColor='transparent'
    chars(c,'C A P S U L E    R E T U R N',w/2,306,42,787,'#ffe2a3')
    for(const x of [69,873])round(c,x,303,120,3,1,'#e6ca97')
    c.shadowColor='#041723ba';c.shadowOffsetY=12;c.shadowBlur=14
    round(c,118,408,826,997,17,'#fff6e2')
    round(c,143,1491,776,476,20,'#092925')
    c.shadowColor='transparent'
    lacquer(c,w,h,23)
  }),.5)
}
function plate(){
  return printed(draw(1100,1320,(c,w,h)=>{
    const lighting=c.createRadialGradient(550,465,228,550,462,621)
    lighting.addColorStop(0,'#5c5b54');lighting.addColorStop(.18,'#bdbcb0')
    lighting.addColorStop(.31,'#ece8e1');lighting.addColorStop(.69,'#fffdf6');lighting.addColorStop(1,'#efeae1')
    c.fillStyle=lighting;c.fillRect(0,0,w,h)
    for(const x of [97,883])for(const y of [346,433,520]){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+60,y+30);c.lineTo(x+120,y)
      c.strokeStyle=green;c.lineWidth=17;c.stroke()
    }
    round(c,153,1000,794,129,21,green)
    chars(c,'空カプセル専用',550,1068,91,706,cream)
    chars(c,'EMPTY CAPSULES ONLY',550,1198,44,788,dark)
    lacquer(c,w,h)
  }),.59)
}
export function returnUnits(s:Sculpt,places:Station[]){
  const face=decal(),insert=plate(),metal=coat('#cececa',.36,.68)
  const {y,z,radius}=chute
  for(const st of places){
    if(st.kind!=='return')continue
    s.group([st.x,0,st.z],[0,st.yaw,0],1,()=>{
      s.block(dark,[0,.08,-.252],[.784,.153,.476],.016)
      s.block(cream,[0,.884,-.289],[.812,1.641,.557],.021)
      s.block(green,[0,.886,-.011],[.72,1.462,.03],.012)
      s.add(new T.PlaneGeometry(.708,1.448),face,[0,.886,.005])
      s.block(metal,[0,1.002,.014],[.552,.663,.033],.009)
      s.add(new T.PlaneGeometry(.538,.647),insert,[0,1.002,.031])
      // Recessed rubber throat, steel retaining trim and the inner shadow.
      s.disk(metal,[0,y,.04],radius,.02)
      s.disk('#122a28',[0,y,.051],.117,.004)
      s.ring(metal,[0,y,z-.01],.121,.01,true)
      s.ring('#313f3f',[0,y,z-.013],.109,.007,true)
      s.disk('#07181a',[0,y,.054],.094,.003)
      for(const side of [-1,1]){
        for(const high of [-1,1]){
          fastener(s,side*.245,1.002+high*.299,.0313,.005)
          fastener(s,side*.329,.886+high*.698,.005,.006)
        }
        s.block(metal,[-.402,.883+side*.476,-.021],[.009,.118,.01],.003)
      }
      s.disk(dark,[.378,.889,-.009],.016,.009)
      s.disk(s.silver,[.378,.889,-.004],.014,.009)
      s.block('#141623',[.378,.889,.001],[.003,.014,.0015],.0005)
      s.block(metal,[0,.464,.012],[.525,.321,.02],.005)
      s.block('#112833',[0,.464,.023],[.505,.301,.009],.004)
      for(let i=0;i<35;i++){
        const row=Math.floor(i/9),col=i%9
        const x=(col-4)*.055+row%2*.025
        if(row%2&&col===8)continue
        const tone=shellColors[Math.floor(mixSeed(i+827)*6)]
        const angle=(mixSeed(i+135)-.5)*pi
        s.group([x,.342+row*.049,.056],[-.87+2.8*mixSeed(i+57),angle*.22,angle],1,()=>{
          s.add(new T.SphereGeometry(.028,10,5,0,2*pi,0,pi/2),'#ede8df',[0,.0005,0])
          s.add(new T.SphereGeometry(.028,10,5,0,2*pi,pi/2,pi/2),tone,[0,-.0005,0])
          s.cyl(tone,[0,0,0],.0285,.003,.0285,undefined,10)
        })
      }
      s.block(s.glass,[0,.465,.064],[.501,.303,.076],.012)
      for(const sign of [-1,1])s.block(metal,[0,.464+sign*.155,.066],[.509,.009,.077],.002)
    })
  }
}

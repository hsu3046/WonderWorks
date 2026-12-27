// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {coat,draw,ink,pi,type Sculpt} from './sculpt'
import {chars,logo,printed,round} from './graphics'
import {catalog} from './catalog'
import {casework,mixSeed,samples} from './layout'
import {shelfToys} from './shelfToys'
import {lacquer,waves} from './finishes'

const inkBlue='#19374e',red='#b1382b',porcelain='#faf7ed'
const {base,pitchX,pitchY,center,glass}=casework
const top=base+pitchY*3,width=3*pitchX,back=glass+.201

function enamel(sign:number){
  return printed(draw(2048,200,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,0,h)
    const main=sign>0?red:inkBlue
    light.addColorStop(0,sign>0?'#dc6650':'#426680')
    light.addColorStop(.33,main);light.addColorStop(1,sign>0?'#932e25':'#122838')
    c.fillStyle=light;c.fillRect(0,0,w,h)
    waves(c,0,0,w,h,58,'#ffeaba1c')
    c.strokeStyle='#ffedcaab';c.lineWidth=4;c.strokeRect(13,12,w-26,h-24)
    logo(c,215,103,62)
    chars(c,sign>0?'コレクション':'おすすめ',731,104,119,747,'#fffbeb')
    round(c,1189,51,3,98,1,'#ffe6bc')
    chars(c,sign>0?'C O L L E C T I O N':'P I C K  U P',1578,106,77,603,'#ffefd2')
    lacquer(c,w,h,49)
  }),.38)
}

function lining(){
  return printed(draw(768,512,(c,w,h)=>{
    const light=c.createLinearGradient(0,0,0,h)
    light.addColorStop(0,'#beb4a2');light.addColorStop(.13,'#f8f3e5')
    light.addColorStop(.38,'#e9e4da');light.addColorStop(.72,'#c6bcb0');light.addColorStop(1,'#998f7c')
    c.fillStyle=light;c.fillRect(0,0,w,h)
    const glow=c.createRadialGradient(w*.5,0,0,w*.5,0,w*.56)
    glow.addColorStop(0,'#fffef1b8');glow.addColorStop(.51,'#fffef124');glow.addColorStop(1,'#411b001a')
    c.fillStyle=glow;c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=18)for(let x=9;x<w;x+=18){
      c.fillStyle='#5d462919';c.fillRect(x,y+1,2,2)
      c.fillStyle='#fffafa58';c.fillRect(x,y,2,1)
    }
    for(let i=0;i<2900;i++){
      c.fillStyle=i%2?'#fdf6dd36':'#1e264111'
      c.fillRect(w*mixSeed(i+404),h*mixSeed(i+312),1,3)
    }
  }),.67)
}

// A single sheet of nameplates. Prices belong to the machines.
function nameplates(s:Sculpt){
  const material=printed(draw(1890,456,c=>{
    for(const [i,item] of samples.entries()){
      const accent=item.x>0?red:inkBlue
      c.save();c.translate(i%3*630,Math.floor(i/3)*76)
      c.fillStyle='#fffdf4';c.fillRect(0,0,630,76)
      for(const side of [-1,1]){
        round(c,308+side*275,32,12,12,6,accent)
        round(c,278+side*226,37,75,2,1,'#b59f74')
      }
      chars(c,catalog[item.line].headline,315,39,45,359,inkBlue)
      c.restore()
    }
  }))
  for(const [i,item] of samples.entries()){
    const g=new T.PlaneGeometry(.254,.029),uv=g.getAttribute('uv')
    for(let j=0;j<uv.count;j++){
      uv.setXY(j,(i%3+.005+.99*uv.getX(j))/3,1-(Math.floor(i/3)+.036+.928*(1-uv.getY(j)))/6)
    }
    s.add(g,material,[item.x,item.y+.001,glass-.012],[0,pi,0])
  }
}

export function exhibits(s:Sculpt,scene:T.Scene,panel:T.Material){
  const metal=coat('#ced1d2',.27,.6),trim=coat('#b59c75',.32,.6)
  const lip=coat('#c5d7db',.245,.23,.46)
  const led=new T.MeshBasicMaterial({color:0xfffff6})
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:ink(draw(128,128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64)
    fade.addColorStop(0,'#3a140dd2');fade.addColorStop(.46,'#43251142');fade.addColorStop(1,'#97653800')
    c.fillStyle=fade;c.fillRect(0,0,128,128)
  }))})
  const backing=lining()
  for(const sign of [-1,1]){
    const x=center*sign,mid=(base+top)/2
    s.block(porcelain,[x,mid,back+.01],[width+.05,top-base+.033,.019],.004)
    s.block(porcelain,[x,top+.053,glass+.101],[width+.069,.126,.245],.012)
    s.block(trim,[x,top+.053,glass-.024],[width+.024,.105,.008],.003)
    s.add(new T.PlaneGeometry(width+.016,.098),enamel(sign),[x,top+.053,glass-.0282],[0,pi,0])
    for(const side of [-1,1]){
      s.block(porcelain,[x+side*(width/2+.012),mid,glass+.102],[.025,top-base+.035,.228],.005)
      s.block(metal,[x+side*(width/2+.012),mid,glass-.01],[.026,top-base+.034,.016],.003)
      s.block(trim,[x+side*(width/2+.022),mid,glass-.019],[.003,top-base+.025,.002],0)
      for(const y of [base+.007,top-.021])s.disk(s.silver,[x+side*(width/2+.012),y,glass-.018],.004,.003,.004,10)
    }
    for(let row=0;row<3;row++){
      const y=base+pitchY*row
      s.block(porcelain,[x,y-.008,glass+.1],[width,.016,.203],.002)
      s.block(metal,[x,y,glass],[width,.033,.018],.002)
      s.block(led,[x,y+pitchY-.021,glass+.032],[width-.019,.005,.016],.001)
      s.block(trim,[x,y+pitchY-.018,glass+.013],[width-.012,.006,.007],.001)
      for(const col of [-1,0,1]){
        const cx=x+col*pitchX
        s.add(new T.PlaneGeometry(pitchX,pitchY),backing,[cx,y+pitchY/2,back],[0,pi,0])
        s.block(porcelain,[cx,y,glass-.008],[.259,.031,.007],.002)
      }
    }
    for(const col of [-1,0,1]){
      s.add(new T.PlaneGeometry(pitchX-.002,top-base),panel,[x+col*pitchX,mid,glass],[0,pi,0])
      if(col){
        s.block(lip,[x+col*pitchX/2,mid,glass],[.005,top-base,.005],0)
        s.block(metal,[x+col*pitchX/2,mid,glass-.01],[.006,.083,.012],.002)
      }
    }
  }
  for(const {x,y,toys} of samples){
    for(const upper of [false,true]){
      const tier=toys.filter(t=>t.upper===upper)
      if(!tier.length)continue
      const first=tier[0],length=tier.length===2?.198:.271
      const h=first.y-y,d=toys.length===4&&!upper?.085:.071
      // Frosted acrylic steps. Their front edges must not hide the tiny feet.
      s.block(porcelain,[x,first.y-.004,first.z],[length,.008,d],.002)
      s.block(lip,[x,first.y-.009,first.z],[length,.003,d+.002],.001)
      for(const side of [-1,1]){
        s.block(lip,[x+side*(length/2-.008),y+(h-.009)/2,first.z],[.005,h-.009,d-.003],.001)
      }
      for(const toy of tier){
        const size=Math.min(.077,toy.length*1.37)
        s.add(new T.PlaneGeometry(size,size*.78),shadow,[toy.x,toy.y+.00022,toy.z],[-pi/2,0,0])
        if(toy.length>.1)s.cyl(lip,[toy.x,toy.y+.01,toy.z],.012,.02,.014,undefined,16)
      }
    }
  }
  nameplates(s)
  return shelfToys(scene)
}

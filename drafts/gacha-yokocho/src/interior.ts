// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {coat,draw,pi,type Sculpt} from './sculpt'
import {mixSeed} from './layout'
import {chars,logo,printed,round} from './graphics'

// Materials are shared across the shop, with grain laid out in metres instead
// of stretching a single board to fit each differently sized piece of joinery.
export function joinery(){
  const oak=printed(draw(768,1024,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,w,0)
    for(let i=0;i<=32;i++){
      const tone=mixSeed(i%32+422)
      gradient.addColorStop(i/32,'hsl('+(31+tone*3)+' 47% '+(64+tone*12)+'%)')
    }
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    for(let i=0;i<1950;i++){
      const x=mixSeed(i+41)*w,y=mixSeed(i+11)*h,strand=mixSeed(i+71)
      c.beginPath()
      for(let j=0;j<=18;j++){
        const t=y+(j-9)*(2+strand**3*64)
        const wave=5*Math.sin(x*.026+t*.007)+2*Math.cos(x*.078+t*.013)
        const knot=22*Math.exp(-(((t-654)/128)**2))*Math.sin((x-234)*.034)*Math.exp(-(((x-234)/87)**2))
        c.lineTo(x+wave+knot,t)
      }
      c.lineWidth=.46+mixSeed(9013+i)*1.31
      c.strokeStyle=i%4?'#56270719':'#fffdec57';c.stroke()
    }
    for(let i=0;i<6;i++){
      c.fillStyle='#511f0534';c.fillRect(i*128,0,1.8,h)
      c.fillStyle='#fff4cfbd';c.fillRect(i*128+2,0,1,h)
    }
  }),.51)
  oak.map!.wrapS=oak.map!.wrapT=T.MirroredRepeatWrapping
  oak.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',()=>`#include <uv_vertex>
      vMapUv=vec2(dot(position.xz,vec2(1.13,1.127)),position.y*.57+position.z*.045);`)
  }
  const ceiling=printed(draw(512,512,(c,w,h)=>{
    c.fillStyle='#fcfcfa';c.fillRect(0,0,w,h)
    for(let i=0;i<21920;i++){
      c.fillStyle=i%4?'#443c3324':'#766a5144'
      c.fillRect(mixSeed(i+1851)*w,mixSeed(i+61347)*h,1+mixSeed(i+23)*2,1)
    }
    for(let y=4;y<h;y+=16)for(let x=4;x<w;x+=16){
      c.fillStyle='#fdfdf7';c.fillRect(x,y+1.6,2.2,2.2)
      c.fillStyle='#665d5369';c.fillRect(x,y,2.2,2.2)
    }
    const edge=c.createLinearGradient(0,0,w,0)
    for(const [p,a] of [[0,.14],[.022,.017],[.45,0],[.96,0],[1,.14]])edge.addColorStop(p,'rgba(40,34,29,'+a+')')
    c.fillStyle=edge;c.fillRect(0,0,w,h)
  }),.88)
  return {oak,ceiling}
}

function enamel(){
  return printed(draw(1800,418,(c,w,h)=>{
    const brass='#af7d46',blue='#11384a'
    const porcelain=c.createLinearGradient(0,0,0,h)
    porcelain.addColorStop(0,'#f8e8c7');porcelain.addColorStop(.21,'#fffdf5')
    porcelain.addColorStop(.89,'#fff6df');porcelain.addColorStop(1,'#e6cba1')
    c.fillStyle=porcelain;c.fillRect(0,0,w,h)
    for(const [i,t] of [[11,6],[23,2]]){
      c.lineWidth=t;c.strokeStyle=brass;c.beginPath();c.roundRect(i,i,w-2*i,h-2*i,18);c.stroke()
    }
    c.shadowColor='#5726086b';c.shadowBlur=6;c.shadowOffsetY=7
    logo(c,212,207,124,blue)
    chars(c,'カプセル横丁',1045,163,205,1240,blue,900)
    c.shadowColor='transparent'
    chars(c,'C A P S U L E     Y O K O C H O',1045,318,49,752,blue)
    for(const side of [-1,1]){
      const x=1045+side*540
      round(c,x-72,316,144,4,1,brass)
      c.save();c.translate(x-side*98,318);c.rotate(pi/4)
      round(c,-9,-9,18,18,1,brass);c.restore()
    }
  }),.31)
}

// Split each original panorama at its printed boundaries, with a small UV
// gutter. A soft cove wash, shelf occlusion and sign shadows stay fixed to it.
function landscape(image:HTMLImageElement){
  const map=new T.Texture(image)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.82,vertexColors:true})
}
function strip(width:number,height:number,row:number,offset:number,centre:boolean,u0=0,u1=1){
  const g=new T.PlaneGeometry(width,height,Math.round(width*22),26)
  const uv=g.getAttribute('uv'),pt=g.getAttribute('position')
  const colours=new T.BufferAttribute(new Float32Array(3*uv.count),3)
  for(let j=0;j<uv.count;j++){
    const x=pt.getX(j)+offset,y=uv.getY(j),u=uv.getX(j)
    uv.setXY(j,u0+(u1-u0)*(.002+.996*u),.5*(1-row)+.006+.488*y)
    const pools=.5+.5*Math.cos(2*pi*(x+.21)/1.83)
    const lip=.26*Math.exp(-y*10)+.22*Math.exp(-(1-y)*28)
    const glow=(.25+.43*pools)*Math.exp(-(((.893-y)*3.1)**2))
    const edge=centre?Math.max(Math.abs(x)-1.222,Math.abs(y-.397)-.31):10
    const exposure=(.904+glow-lip)*(1-.47*Math.exp(-Math.max(0,edge)*14))
    colours.setXYZ(j,exposure*(1+.117*glow),exposure,exposure*(.991-.15*glow))
  }
  return g.setAttribute('color',colours)
}

export function frieze(s:Sculpt,oak:T.Material,forest:HTMLImageElement,seasons:HTMLImageElement){
  const valley=landscape(forest),scenes=landscape(seasons)
  const frame=coat('#8d562c',.48),brass=coat('#d4ac6f',.32,.51)
  const line=new T.MeshBasicMaterial({color:'#fff2c6'})
  const shell=coat('#fff2d8',.33)
  function rail(width:number){
    for(const y of [1.868,2.747]){
      s.block(frame,[0,y,.032],[width,.052,.064],.005)
      s.block(brass,[0,y+.009,.065],[width,.006,.007],0)
    }
    s.block(line,[0,2.717,.054],[width,.014,.012],0)
  }
  s.group([0,0,-4.246],[0,0,0],1,()=>{
    for(const side of [-1,1]){
      const x=side*2.02
      s.add(strip(4.04,.875,side<0?0:1,x,true),valley,[x,2.307,.002])
      s.block(brass,[x,2.308,.007],[.008,.852,.009],0)
      for(const y of [2.116,2.523])s.disk(brass,[side*1.147,y,.142],.015,.014)
    }
    rail(8.08)
    s.block(frame,[0,2.314,.047],[2.468,.622,.083],.026)
    s.block(brass,[0,2.316,.088],[2.421,.593,.041],.021)
    s.block(shell,[0,2.316,.115],[2.39,.561,.039],.015)
    s.add(new T.PlaneGeometry(2.372,.551),enamel(),[0,2.316,.136])
  })
  for(const side of [-1,1]){
    s.group([side*4.036,0,-.145],[0,-side*pi/2,0],1,()=>{
      // Alternate panoramic seasons across the two long walls, joined by
      // natural oak pilasters at the lamp tracks instead of repeated signage.
      for(const k of [-1,1]){
        const x=k*2.044
        const row=(side*k>0)?0:1
        s.add(strip(4.087,.875,row,x,false),scenes,[x,2.307,.002])
        s.block(brass,[x,2.309,.009],[.008,.853,.012],0)
      }
      for(const x of [-3.93,0,3.93]){
        s.block(frame,[x,2.302,.024],[.127,.895,.046],.004)
        for(let n=-1;n<=1;n++)s.block(oak,[x+n*.041,2.309,.058],[.035,.87,.043],.003)
      }
      rail(8.17)
    })
  }
}

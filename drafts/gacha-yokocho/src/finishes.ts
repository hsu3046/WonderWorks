// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {mixSeed} from './layout'
import {round} from './graphics'
import type {Sculpt} from './sculpt'

type Pen=CanvasRenderingContext2D
// Tiny flecks in the enamel, a softly rolled edge and an overhead reflection.
// Use the printed pixel grid so these details disappear in the mip chain.
export function lacquer(c:Pen,w:number,h:number,seed=0){
  c.save()
  const stripe=c.createLinearGradient(0,0,w,h*.67)
  for(const [x,a] of [[0,.09],[.18,0],[.34,.05],[.41,.012],[.66,.01],[.87,.069],[1,.015]])
    stripe.addColorStop(x,'rgba(255,249,223,'+a+')')
  c.fillStyle=stripe;c.fillRect(0,0,w,h)
  const depth=Math.min(19,Math.round(h*.053))
  for(let i=0;i<4;i++){
    const odd=i%2===1,length=odd?w:h
    const shade=c.createLinearGradient(0,0,odd?0:depth,odd?depth:0)
    shade.addColorStop(0,'#100f1f55');shade.addColorStop(.28,'#140a2511')
    shade.addColorStop(.55,i<2?'#fff6da16':'#1312200a');shade.addColorStop(1,'#f7edda00')
    c.save()
    if(i>=2){c.translate(w,h);c.scale(-1,-1)}
    c.fillStyle=shade;c.fillRect(0,0,odd?length:depth,odd?depth:length)
    c.restore()
  }
  const n=Math.min(20000,Math.round(w*h*.019))
  for(let i=0;i<n;i++){
    c.fillStyle=i%2?'#0203101b':'#fffce822'
    c.fillRect(mixSeed(i+774+seed)*w,mixSeed(i+3037+seed)*h,1.5,1.2)
  }
  c.restore()
}
// Low contrast seigaiha, confined to the borders of signs and equipment.
export function waves(c:Pen,x:number,y:number,w:number,h:number,r:number,tint:string){
  c.save()
  c.beginPath();c.rect(x,y,w,h);c.clip()
  c.strokeStyle=tint;c.lineWidth=Math.max(.26,r*.035)
  for(let row=0;row*r*.5<h+r;row++){
    const cy=y+row*r*.5
    c.beginPath()
    for(let j=0;j<w/r+2;j++){
      const cx=x+(j-(row%2)*.5)*r
      for(const scale of [.16,.26,.36,.46]){
        c.moveTo(cx-scale*r,cy);c.arc(cx,cy,r*scale,Math.PI,2*Math.PI)
      }
    }
    c.stroke()
  }
  c.restore()
}
export function rim(c:Pen,w:number,h:number,colour:string,pad=12){
  c.save();c.strokeStyle=colour;c.lineWidth=3
  c.beginPath();c.roundRect(pad,pad,w-pad*2,h-pad*2,pad*.72);c.stroke()
  for(const u of [pad,w-pad])for(const v of [pad,h-pad])
    round(c,u-4,v-4,8,8,4,colour)
  c.restore()
}
export function fastener(s:Sculpt,x:number,y:number,z:number,r=.003){
  s.disk('#424141',[x,y,z],r*1.18,r*.29,r*1.11,12)
  s.disk(s.silver,[x,y,z+r*.17],r,r*.35,r*.86,16)
  for(const a of [.31,1.881])s.block('#353743',[x,y,z+r*.354],[r*1.16,r*.18,r*.068],0,[0,0,a])
}

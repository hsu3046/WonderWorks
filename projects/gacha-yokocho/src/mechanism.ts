// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { capsule, slot } from './cabinets'
import { chars, logo, shellColors } from './graphics'
import { draw, ink, pi } from './sculpt'
import { slide } from './tour'
import type { Target } from './layout'
import {banknote,yen} from './currency'
import {feed,payoutCoin} from './change'

export class Mechanism {
  root=new T.Group()
  private coin=yen()
  private payments=Array.from({length:5},()=>({mesh:this.coin.clone(),time:1}))
  private note:ReturnType<typeof banknote>
  private reverse=false
  paidOut=false
  offer=false
  chamber=capsule()
  coins=Array.from({length:10},()=>this.coin.clone())
  discarded=Array.from({length:6},(_,i)=>{
    const c=capsule(.056,false);c.paint.color.set(shellColors[i]);return c.halves
  })
  falling=-1
  pushing=-1
  changing=-1
  recycling=-1
  turned=0
  door=0
  plunger=0
  constructor(scene:T.Scene,paper:HTMLImageElement){
    this.note=banknote(paper)
    // A folded instruction sheet is visible through the clear hemisphere.
    const wrap=new T.Mesh(new T.CylinderGeometry(.021,.021,.023,30,1,true,-1.82,3.64),new T.MeshStandardMaterial({
      map:ink(draw(288,96,c=>{
        c.fillStyle='#f3ebda';c.fillRect(0,0,288,96)
        logo(c,42,47,32);chars(c,'カプセル横丁',174,37,34,186,'#173e60')
        chars(c,'MINI BOOK',173,74,18,142,'#cb3b2e')
      })),side:T.DoubleSide
    }))
    wrap.position.y=.009;this.chamber.halves.add(wrap)
    this.root.add(...this.payments.map(item=>item.mesh),this.note.mesh,this.chamber.halves,...this.coins,...this.discarded)
    this.root.visible=false;scene.add(this.root)
  }
  aim(t:Target|null){
    this.root.visible=!!t
    for(const part of this.root.children)part.visible=false
    this.offer=this.paidOut=false
    this.door=this.plunger=0
    this.clearCoins()
    this.falling=this.pushing=this.changing=this.recycling=-1
    if(t){
      this.root.position.set(t.x,t.kind==='machine'?t.y:0,t.z)
      this.root.rotation.y=t.yaw
    }
  }
  get busy(){return this.changing>=0||this.recycling>=0}
  get picking(){return this.falling>=0}
  get settled(){return this.falling>=.78}
  get paying(){return this.payments.some(c=>c.time<.437)}
  clearCoins(){
    for(const c of this.payments){c.time=1;c.mesh.visible=false}
  }
  insert(){
    // A burst of taps still feeds individual coins through the gate in order.
    const next=this.payments.find(c=>c.time>=.437)
    if(next)next.time=Math.min(0,...this.payments.map(c=>c.time-.165))
  }
  get active(){return this.busy||this.paying||this.pushing>=0||this.picking&&!this.settled}
  drop(shell:number,instant=false){
    this.falling=instant?1:0
    this.chamber.paint.color.set(shellColors[shell])
  }
  update(dt:number,reduced:boolean){
    const step=reduced?feed.end+1:dt
    const tick=(t:number,d:number)=>t<0||t+step>d?-1:t+step
    this.pushing=tick(this.pushing,.365)
    if(this.changing>=0){
      this.changing=tick(this.changing,feed.end)
      this.paidOut=this.changing<0
      if(this.paidOut)this.reverse=!this.reverse
    }
    this.recycling=tick(this.recycling,1.101)
    for(const c of this.payments){
      const t=c.time+=step
      c.mesh.visible=t>=0&&t<.437
      if(!c.mesh.visible)continue
      const u=slide(0,.437,t),face=slide(.117,.357,t)
      c.mesh.position.set(slot[0]+.022*(1-u),slot[1]-.112*(1-slide(0,.371,t)),-.007+.293*(1-u))
      c.mesh.rotation.set(1.388*(1-face),0,-pi/2*face)
    }
    this.plunger=this.pushing<0?0:Math.sin(pi*this.pushing/.365)
    this.note.mesh.visible=this.changing>=0?this.changing<feed.gone:this.offer&&!this.paidOut
    if(this.note.mesh.visible)this.note.bend(Math.max(this.changing,0),this.reverse)
    this.coins.forEach((m,i)=>{
      const coin=payoutCoin(i,this.paidOut?feed.end:this.changing)
      m.visible=!!coin
      if(!coin)return
      m.position.set(coin.x,coin.y,coin.z)
      m.rotation.set(coin.tilt,coin.spin,0,'XYZ')
    })
    this.discarded.forEach((m,i)=>{
      const v=this.recycling-.117*i
      m.visible=v>0&&v<.441&&i<this.turned
      if(!m.visible)return
      const t=slide(0,.44,v)
      m.position.set((i%2-.5)*.458*(1-t),.816+.313*t+.175*Math.sin(t*pi),.577-.592*t)
      m.rotation.set(.43+4*t,i+.54,i*1.117)
    })
    const cap=this.chamber.halves
    if(this.falling>=0)this.falling=Math.min(1,this.falling+step)
    const t=this.falling
    this.door=slide(.07,.31,t)*(1-.16*slide(.534,.761,t))
    cap.visible=t>=.146
    if(cap.visible){
      const down=clamp01((t-.146)/.218),bounce=Math.max(0,t-.364)
      const impact=.024*Math.abs(Math.sin(bounce*23))*Math.exp(-bounce*7.4)
      const z=-.01+.029*slide(.163,.56,t)
      cap.position.set(-.067+.006*Math.sin(t*15)*(1-t),.128-down*down*.072+impact,z)
      cap.rotation.set(2.083-1.774*slide(.161,.761,t),t*.43,.44*Math.sin(t*2))
    }
  }
}
function clamp01(v:number){return Math.min(1,Math.max(0,v))}

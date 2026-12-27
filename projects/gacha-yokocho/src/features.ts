// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {clamp} from './layout'
import {slide} from './tour'
import {tau} from './sculpt'
import type {Cue} from './sound'

type Joint={part:T.Object3D,home:T.Vector3,k:number}
// Side effects stay within the prize. The little machine's six balls are props
// and never consume virtual coins or add entries to the player's collection.
export class ToyParts{
  private nodes=new Map<string,Joint>()
  private time=9
  private count=0
  private folded=false
  private wrong=false
  private dial=false
  private kind:string
  private button=false
  private isLid=false
  private isBug=false
  private unit=1
  private prompt=''
  private bulbs:T.MeshStandardMaterial[]=[]
  private slide=0
  private pressed=false
  private sequence=0
  readonly judge:boolean
  constructor(model:T.Group,id:string,v:number){
    this.kind=id
    for(const part of model.children)if(part.name)this.nodes.set(part.name,{part,home:part.position.clone(),k:part.scale.x})
    this.unit=this.nodes.values().next().value?.k??1
    this.isLid=this.nodes.has('lid')
    this.isBug=id==='bug'
    this.dial=this.nodes.has('dial')
    this.button=this.nodes.has('key')||id==='button'
    this.judge=id==='quiz'&&v===4
    const led=this.nodes.get('led')
    led?.part.traverse(n=>{
      if(n instanceof T.Mesh&&n.material instanceof T.MeshStandardMaterial){
        n.material.emissiveMap=n.material.map
        n.material.emissive.copy(n.material.color)
        n.material.emissiveIntensity=.02
        this.bulbs.push(n.material)
      }
    })
    this.prompt=this.judge?'정답':id==='quiz'?'버저 누르기':id==='button'?'눌러 보기':id==='station'?'손잡이 돌리기':''
  }
  get active(){return this.button&&this.time<.82}
  get label(){
    if(this.isLid)return this.folded?'뚜껑 닫기':'뚜껑 열기'
    if(this.isBug)return this.folded?'펼치기':'말아 보기'
    if(this.kind==='vintage')return this.count===6?'다시 채우기':'미니 뽑기 '+(6-this.count)
    return this.prompt
  }
  get lift(){return this.isLid?-.482*this.slide:0}
  get scale(){return this.isLid?1-.302*this.slide:1}
  trigger(wrong=false):Cue|null{
    if(this.isLid||this.isBug){
      this.folded=!this.folded
      return this.isLid?'take':'ratchet'
    }
    if(this.dial){
      if(this.time<1.07)return null
      this.time=0
      if(this.count===6){this.count=0;return 'recycle'}
      if(this.kind==='vintage')this.count++
      return 'handle'
    }
    this.time=0
    if(this.button){
      this.wrong=wrong&&this.judge
      return this.judge?this.wrong?'wrong':'right':this.kind==='quiz'?'quiz':'ratchet'
    }
    return null
  }
  update(dt:number,reduce:boolean){
    this.time+=reduce&&!this.button?2:dt
    const t=this.time
    if(this.isLid||this.isBug){
      this.sequence=reduce?Number(this.folded):clamp(this.sequence+(this.folded?dt:-dt)/.56,0,1)
      this.slide=slide(0,1,this.sequence)
      if(this.isLid)this.nodes.get('lid')!.part.rotation.x=-1.78*this.slide
      else{
        // The centres of the eleven tergites follow an arc of constant
        // segment length. The legs tuck towards its centre as the joints bend.
        const theta=this.slide*.485,R=.143/Math.max(.0001,theta)
        for(let i=-5;i<=5;i++){
          const {part,home,k}=this.nodes.get('shell'+i)!
          part.rotation.x=i*theta
          part.position.copy(home)
          if(theta>.0001){
            part.position.y+=(R*(Math.cos(i*theta)-1)+.24*this.slide)*k
            part.position.z+=(R*Math.sin(i*theta)-i*.143)*k
          }
        }
      }
    }
    if(this.dial){
      const u=slide(0,.802,t)
      this.nodes.get('dial')!.part.rotation.z=-tau*u+.042*Math.sin(8*tau*u)
      if(this.kind==='vintage')this.balls()
    }
    if(this.button||this.kind==='cone'){
      const press=reduce?0:slide(0,.065,t)*(1-slide(.104,.31,t))*this.unit
      for(const id of ['key','wrong','cream']){
        const joint=this.nodes.get(id)
        if(!joint)continue
        joint.part.position.copy(joint.home)
        if(id==='wrong'?!this.wrong:this.wrong)continue
        if(this.kind==='button')joint.part.position.z-=.088*press
        else joint.part.position.y-=(this.judge||this.kind==='cone'?.079:.147)*press
      }
      const on=this.time<.81&&(reduce||this.kind==='button'||t<.33||t>.51)
      if(this.pressed!==on){
        for(const mat of this.bulbs)mat.emissiveIntensity=on?2.6:.02
        this.pressed=on
      }
    }
  }
  private balls(){
    const k=this.unit,t=this.time
    const first=this.nodes.get('ball0')!.home,last=this.nodes.get('ball3')!.home
    const tray=first.clone().addScaledVector(new T.Vector3(.032,-.881,.371),k)
    for(let i=0;i<6;i++){
      const {part,home}=this.nodes.get('ball'+i)!
      part.position.copy(home);part.visible=true
      if(this.count===0)continue
      if(i<this.count-1){part.visible=false;continue}
      if(i===this.count-1){
        if(i>=3)part.position.y-=last.y-first.y
        part.position.lerp(tray,slide(.488,.995,t))
        if(t>.953)part.position.y+=.087*k*Math.abs(Math.sin((t-.953)*23))*Math.exp(-(t-.953)*10)
        part.rotation.x=2.1*slide(.32,.993,t)
      }else if(i>=3&&i-3<this.count){
        part.position.y-=(last.y-first.y)*(i-3===this.count-1?slide(.51,.764,t):1)
      }
    }
  }
}

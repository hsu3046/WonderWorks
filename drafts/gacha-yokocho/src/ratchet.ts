// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Drive distance is measured in teeth. A hand stroke or a wheel notch advances
// two teeth. Actual shaft travel is time-limited, even with queued input.
export const teeth=12, strokes=6
const perStroke=teeth/strokes
const load=[.116,.087,.104,.149,.107,.094,.126,.164,.117,.108,.136,.223]
const seat=(x:number)=>x*x*(3-2*x)

export class Ratchet {
  private goal=0
  private travel=0
  private kick=0
  angle=0
  get active(){return this.travel<this.goal||this.kick>0}
  get ending(){return this.goal===teeth}
  get done(){return this.travel===teeth}
  get tooth(){return Math.floor(this.travel+1e-8)}
  get clicks(){return Math.min(strokes,Math.floor((this.travel+1e-8)/perStroke))}
  get requested(){return this.goal/teeth}
  reset(){this.goal=this.travel=this.kick=this.angle=0}
  blocked(){if(!this.goal)this.kick=.155}
  push(turns=1/strokes){
    if(!Number.isFinite(turns)||turns<=0)return
    this.kick=0
    this.goal=Math.min(teeth,this.goal+turns*teeth)
    if(this.goal>teeth-1e-7)this.goal=teeth
  }
  wheel(delta:number,unit:number){
    // Standard wheels report about 100 px or 3 lines per notch.
    // Accept both scroll preferences. A trackpad contributes its actual distance.
    const amount=Math.abs(delta)/(unit===1?3:unit===2?1:100)
    if(amount>.002)this.push(Math.min(1.5,amount)/strokes)
  }
  release(){
    // The pawl pulls the final few degrees through after it clears the crest.
    if(this.goal-Math.floor(this.goal)>.81)this.goal=Math.ceil(this.goal)
  }
  advance(dt:number,reduce=false){
    if(this.kick>0){
      this.kick=Math.max(0,this.kick-dt)
      this.angle=reduce?0:Math.sin(this.kick*35)*-.009*this.kick/.155
      return
    }
    if(reduce)this.travel=this.goal
    // Split at each tooth so low frame rates do not change the release point.
    while(this.travel<this.goal&&dt>1e-10){
      const i=Math.floor(this.travel),duration=load[i],end=Math.min(this.goal,i+1)
      const step=(end-this.travel)*duration
      this.travel=dt>=step?end:this.travel+dt/duration
      dt-=step
    }
    const i=Math.floor(this.travel),f=this.travel-i
    if(reduce||i===teeth||!f){this.angle=this.travel/teeth;return}
    // The moulded cam climbs slowly, sticks, snaps into the next valley and
    // rebounds slightly. The capsule gate takes extra work on the last tooth.
    const crest=i===11?.747:.639,hold=i===11?.392:.504
    const x=f/crest
    const position=f<crest?hold*(1-(1-x)**2):
      f<.9?hold+(1.062-hold)*seat((f-crest)/(.9-crest)):1+.062*seat((1-f)*10)
    this.angle=(i+position)/teeth
  }
}

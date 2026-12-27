// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Integrate angular velocity in real time. One keystroke can start AND
// finish between frames. Give that tap a short pulse, never an OS repeat.
export class KeyAxis {
  private target=0
  private velocity=0
  private pulse=0
  private remaining=0
  get active(){return !!(this.target||this.velocity||this.remaining)}
  clear(){this.target=this.velocity=this.pulse=this.remaining=0}
  set(value:number){
    if(value&&Math.sign(value)!==Math.sign(this.target)){
      this.pulse=value
      this.remaining=.022
    }
    this.target=value
  }
  private advance(target:number,dt:number,instant:boolean){
    // The integral of a first-order response is independent of frame rate,
    // including the frame that straddles the end of a tap.
    if(instant){this.velocity=target;return target*dt}
    const tau=.044
    const difference=this.velocity-target
    const delta=difference*(-Math.expm1(-dt/tau))
    this.velocity-=delta
    if(!target&&Math.abs(this.velocity)<.0004){
      const residual=this.velocity
      this.velocity=0
      return (delta+residual)*tau
    }
    return target*dt+delta*tau
  }
  step(dt:number,instant=false){
    if(!this.active||dt<=0)return 0
    const span=Math.min(dt,this.remaining)
    this.remaining-=span
    const tap=span?this.advance(this.target||this.pulse,span,instant):0
    return tap+this.advance(this.target,dt-span,instant)
  }
}

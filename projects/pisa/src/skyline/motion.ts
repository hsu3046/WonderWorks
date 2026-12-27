// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Critically damped response to accumulated pointer deltas. Solve exactly for
// each frame interval, retaining velocity when the target changes mid-turn.
export class Motion {
  remaining=0
  private speed=0
  get active(){return this.remaining!==0||this.speed!==0}
  clear(){this.remaining=this.speed=0}
  step(dt:number,frequency:number,immediate=false,epsilon=.000035){
    if(!this.active)return 0
    const distance=this.remaining
    if(immediate||Math.abs(distance)+Math.abs(this.speed)/frequency<epsilon){
      this.clear()
      return distance
    }
    const decay=Math.exp(-frequency*dt)
    const correction=frequency*distance-this.speed
    this.remaining=(distance+correction*dt)*decay
    this.speed=(this.speed+frequency*correction*dt)*decay
    return distance-this.remaining
  }
}

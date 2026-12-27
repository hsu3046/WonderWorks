// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Draw without replacement. An explicit choice consumes that track too.
export class Shuffle {
  private remaining:number[]=[]
  private opener=-1
  private count:number
  constructor(count:number){
    if(!Number.isInteger(count)||count<1)throw new RangeError('Empty playlist')
    this.count=count
  }
  take(index:number){
    const slot=this.remaining.indexOf(index)
    if(slot>=0)this.remaining.splice(slot,1)
  }
  next(last:number,random=Math.random){
    const restart=!this.remaining.length
    if(restart)this.remaining=Array.from({length:this.count},(_,i)=>i)
    // A fresh round should neither repeat the last track nor start the
    // same way as the last round when there is a third choice available.
    const choices=restart&&this.count>1
      ? this.remaining.filter(i=>i!==last&&(this.count<3||i!==this.opener))
      : this.remaining
    const index=choices[Math.floor(random()*choices.length)]
    if(restart)this.opener=index
    this.take(index)
    return index
  }
}

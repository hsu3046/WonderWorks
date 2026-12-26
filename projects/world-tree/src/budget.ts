// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Frame pacing for the live canvas. A short run of very slow frames merits
// immediate relief. Returning to full detail requires sustained headroom.
// Initial uploads, resizing and a suspended tab are not evidence of GPU load.
const scales=[1,.902,.806,.707,.612,.54] as const;
export class Budget {
  private level=0;
  private skip=10;
  private count=0;
  private slow=0;
  private severe=0;
  private fast=0;
  private headroom=0;
  get scale(){return scales[this.level]}
  reset(){
    this.skip=8;
    this.count=this.slow=this.severe=this.fast=this.headroom=0;
  }
  frame(ms:number){
    if(!(ms>0&&ms<500))return false;
    if(this.skip){this.skip--;return false}
    this.count++;
    if(ms>23.8)this.slow++;
    if(ms>39)this.severe++;
    if(ms<18.9)this.fast++;
    const urgent=this.count>=14&&this.severe>this.count*.78;
    if(!urgent&&this.count<48)return false;
    if(this.fast>this.count*.93)this.headroom++;else this.headroom=0;
    const step=urgent?2:this.slow>this.count*.37?1:this.headroom>=10?-1:0;
    this.count=this.slow=this.severe=this.fast=0;
    const next=Math.max(0,Math.min(scales.length-1,this.level+step));
    if(next===this.level)return false;
    this.level=next;this.reset();
    return true;
  }
}

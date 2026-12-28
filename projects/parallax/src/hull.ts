// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Contact} from './objects.ts';
import {airDensity} from './entry.ts';

// Fictional craft. Display radii are often exaggerated, especially in the
// passage field. Bound the effective mass participating in the first strike.
export function impactEnergy(c:Contact,speed:number,incidence:number){
  const r=Math.max(.01,Math.min(6,c.r*1000));
  const kg=c.kind==='foil'?.04*r*r:c.kind==='panel'?1.45*r*r:
    c.kind==='rock'?Math.min(7500,8800*r**3):Math.min(4200,45*r*r);
  const joules=.5*kg*(speed*1000)**2;
  return joules*(.06+.94*Math.min(1,Math.abs(incidence))**2)/1000;
}

// Stagnation flux in MW/m². Effective nose radius 1.6 m. Only use the
// approximation in the atmospheric flight corridor, never at cruise speed.
export function heating(height:number,speed:number){
  return height>150||speed<.8?0:1.83e-4*Math.sqrt(airDensity(height)/1.6)*(speed*1000)**3/1e6;
}
export class Hull {
  integrity=100;
  shield=100;
  bumper=100;
  temperature=20;
  flux=0;
  energy=0;
  isolated=false;
  get lost(){return this.integrity<=0}
  get emergencyLimit(){return .035+.145*this.integrity/100}
  get limit(){return this.isolated?this.emergencyLimit:Infinity}
  reset(){
    this.integrity=this.shield=this.bumper=100;
    this.temperature=20;this.flux=this.energy=0;this.isolated=false;
  }
  strike(c:Contact,speed:number,incidence:number){
    this.energy=impactEnergy(c,speed,incidence);
    const absorbed=Math.min(this.bumper*.32,this.energy);
    this.bumper=Math.max(0,this.bumper-absorbed/.32);
    const residual=this.energy-absorbed;
    this.integrity=Math.max(0,this.integrity-residual*.72);
    this.shield=Math.max(0,this.shield-residual*.16);
  }
  // Radiating skin + ablative heat budget. Integrate in simulated
  // seconds, independently of the plasma overlay, pause and display frames.
  expose(height:number,speed:number,seconds:number){
    if(seconds<=0)return;
    this.flux=heating(height,speed);
    if(!this.flux&&this.temperature===20)return;
    // Lumped skin heat capacity 12 kJ/(m² K), emissivity .85. Implicit
    // radiative cooling per step avoids oscillations at large clock scales.
    const ambient=293.15;
    // Integrate the linear cooling term exactly, even when the clock jumps
    // several minutes in one frame on departure.
    const retained=Math.exp(-seconds/85);
    const span=-85*Math.expm1(-seconds/85);
    const total=ambient+(this.temperature-20)*retained+span*this.flux*1e6/12000;
    const emission=span*.85*5.670374419e-8/12000;
    let low=ambient,high=total;
    for(let i=0;i<48&&high-low>.00001;i++){
      const k=(low+high)/2;
      if(k+emission*(k**4-ambient**4)>total)high=k;
      else low=k;
    }
    this.temperature=Math.max(20,low-273.15);
    const demand=Math.max(0,this.flux-.12)*seconds;
    const absorbed=Math.min(this.shield*1.15,demand);
    this.shield=Math.max(0,this.shield-absorbed/1.15);
    const excess=Math.max(0,this.flux-.71)*seconds;
    this.integrity=Math.max(0,this.integrity-3.5*(demand-absorbed)-16*excess);
  }
}

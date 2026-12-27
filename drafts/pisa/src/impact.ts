// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Body} from './physics.ts'
import type {Contact} from './dynamics.ts'

// A visual model of brittle paving, not a prediction for a particular slab.
// The contact impulse is spread through the upper 35 mm of stone. The peak
// indentation of an undamped half-sine gives a conservative contact patch.
const spread=.035,threshold=50e6,initiation=1500
export function fracture(body:Body,hit:Contact,g:number){
  const dwell=hit.release-hit.time
  if(!(dwell>0))return null
  const r=body.diameter/2
  const indentation=Math.min(r,hit.speed*dwell/Math.PI)
  const area=Math.PI*(indentation*(2*r-indentation)+spread**2)
  const impulse=body.kg*(hit.speed+hit.out)
  const pressure=impulse/(dwell*area)
  const energy=.5*body.kg*hit.speed**2
  const lost=energy-.5*body.kg*hit.out**2
  // Only part of the lost vertical kinetic energy drives visible damage.
  // Require BOTH adequate local stress and enough work to initiate a crack.
  if(pressure<=threshold)return null
  const work=lost*(1-threshold/pressure)-initiation
  if(work<=0)return null
  // Energy spreads through a volume. Attenuate long cracks across joints.
  const raw=.76*Math.cbrt(work/26000)
  const radius=raw<2.5?raw:2.5+1.85*(-Math.expm1(-(raw-2.5)/1.85))
  const lifetime=(.52+.15*radius)*Math.sqrt(9.80665/g)
  return {time:hit.time,x:hit.x,z:hit.z,energy,lost,impulse,pressure,work,radius,lifetime}
}
export type Fracture=NonNullable<ReturnType<typeof fracture>>

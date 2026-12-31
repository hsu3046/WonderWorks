// SPDX-License-Identifier: GPL-3.0-only
import { ascent, clamp, offset, LANDING, EYE, RISE, RISERS } from './maze.ts'
import type { Game } from './game.ts'

export const REVEAL=8
function ease(t:number) {
  const u=clamp(t,0,1)
  return u*u*(3-2*u)
}

// Keep the stair light continuous across the handoff from walking to the
// camera glide. Finish the fade before the results dialog starts animating.
export function exitLight(g:Game, reduced:boolean) {
  const t=g.escaped?g.arrival:0
  const approach=g.escaped?1:ease((ascent(g.plan.gate,g)-1)/(LANDING-1))
  const clarity=g.escaped && reduced?1:ease((t-.55)/2.35)
  const glare=reduced?0:ease(t/1.28)*(1-ease((t-1.28)/1.82))
  const fade=ease((t-(REVEAL-1.5))/1.3)
  return {approach,clarity,glare,fade}
}

// Glide out of the stairwell along the gate's local axis. The player's
// position, direction on the map, distance and time stay at the final step.
export function seaView(g:Game, aspect:number, reduced:boolean) {
  const gate=g.plan.gate, t=reduced?REVEAL:g.arrival
  const turn=ease(t/2.55),pan=ease((t-1.05)/6.35)
  const advance=1-(1-clamp(t/7.15,0,1))**2.32
  const lift=ease((t-.85)/5.5)
  const axis=gate.dir*Math.PI/2
  const delta=Math.atan2(Math.sin(axis-g.yaw),Math.cos(axis-g.yaw))
  const target=offset(gate,gate.dir,6.83,-.13+.29*pan)
  const horizon=aspect<.94 ? -.14 : -.087
  return {
    x:g.x+(target.x-g.x)*advance,
    z:g.z+(target.z-g.z)*advance,
    y:EYE+RISE*RISERS+.27*lift,
    yaw:g.yaw+delta*turn-.059*turn+.158*pan,
    pitch:g.pitch*(1-turn)+turn*(horizon-.037+.037*lift),
    steady:1-ease(t/.74)
  }
}

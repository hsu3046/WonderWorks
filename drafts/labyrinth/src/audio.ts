// SPDX-License-Identifier: GPL-3.0-only
import { chance, near, type Mixer, type Score } from '../runtime/sound.ts'
import { length, clamp, leak, ascent, LANDING, elevation, type Point } from './maze.ts'
import { REVEAL } from './arrival.ts'
import { asset } from './assets.ts'
import type { Game } from './game.ts'
import type { Lamp } from './lights'

export function hearing(g: Game, lamps: Lamp[], gems: boolean) {
  let heat=0, pan=0, air=0, drip=0, dripPan=0
  let grille=-1, splash=-1, waterSide=0
  let crystal=0, mineral=-1, cool=false, crystalSide=0
  const ex=Math.cos(g.yaw), ez=Math.sin(g.yaw)
  const azimuth=(p:Point,d=length(p,g))=>clamp(((p.x-g.x)*ex+(p.z-g.z)*ez)/(d+.42),-.92,.92)
  for (const l of lamps) {
    if (!l.fire && l.power>-10) continue
    const d=length(l,g)
    if (d>8) continue
    const side=azimuth(l,d)
    const occluded=g.room!==l.room && !g.plan.rooms[g.room].links.includes(l.room)
    const k=near(d,2.1)*(occluded?.12:1)
    if (l.fire && !l.gem && !gems && k>heat) {heat=k;pan=side}
    if (l.fire && (l.gem || gems) && k>crystal) {
      crystal=k; mineral=l.id; crystalSide=side; cool=l.gem===1
    }
    if (l.power<=-10 && k>air) {
      const water=leak(g.plan.rooms[l.room],l.room)
      grille=l.room
      splash=Math.floor((g.time+water.phase-.96)/water.period)
      air=k
      waterSide=azimuth(water)
    }
    if (l.power<0 && k>drip) {drip=k;dripPan=side}
  }
  // Surf is a local cue near the last arch. Stone screens out the sound
  // in disconnected passages that happen to share the same outer wall.
  const {gate}=g.plan
  const up=Math.min(1,ascent(gate,g)/LANDING)
  const rooms=g.plan.stepsToExit[g.room]
  const sea=rooms>1?0:up>0?.55+.45*up:near(length(g,gate),4.36)*(rooms?.241:.55)
  const recent=g.drops.at(-1)
  const dy=recent ? elevation(gate,recent.from)-elevation(gate,recent,false):0
  return {
    heat,pan,air,drip,dripPan,grille,splash,waterSide,time:g.time,step:g.steps,action:g.actions,last:g.lastSound,
    speed:g.reeling?3.3:Math.hypot(g.vx,g.vz),thread:g.threading||g.reeling,foldedAt:g.foldedAt,seed:g.plan.seed,
    arrival:g.arrival,sea,up,seaSide:azimuth(gate)*(1-Math.min(1,up*5)),crystal,mineral,cool,crystalSide,
    landing:Math.sqrt(.204*Math.max(.944,1.216+dy))+.067,
  }
}
type Ear=ReturnType<typeof hearing>

// The room response is shared by the heel, water, yarn and chalk. Dry
// recordings play on edges of actions and continuous beds follow distance.
export function compose(m:Mixer):Score<Ear> {
  const wind=m.noise({filter:'lowpass',hz:172,q:.48})
  const current=m.noise({hz:396,q:1.68})
  const ember=m.noise({hz:883,q:.83})
  const silk=m.noise({hz:2145,q:1.12})
  const torch=m.loop(asset('sound/torch.m4a'),10)
  const stone=m.loop(asset('sound/stone.m4a'),10)
  const coast=m.loop(asset('sound/coast.m4a'),14)
  const take=(id:string,n=3)=>m.takes(...Array.from({length:n},(_,i)=>asset('sound/'+id+(n===1?'':i+1)+'.wav')))
  const drop=take('drop'), boot=take('step'), heel=take('heel'), chalk=take('chalk')
  const wet=take('wet',5), scratch=take('line'), paper=take('paper'), erase=take('erase',1)
  const pull=take('pull'), snip=take('snip',2), crust=take('crust'), scatter=take('scatter')
  const chip=take('chip',2), grit=take('grit',1), ping=take('ping')
  const gull=take('call',1)
  const variation=()=>.92+Math.random()*.16
  let nextFall=15+Math.random()*16, chime=-5, bird=-16, lastFold=-Infinity, lastTime=0
  return (s,before,dt)=>{
    if(s.time<lastTime || s.seed!==before.seed) {
      nextFall=15+Math.random()*16
      chime=-5; bird=-16; lastFold=-Infinity
    }
    lastTime=s.time
    const air=.67+.26*Math.sin(s.time*.149)+.13*Math.sin(s.time*.69)
    const within=1-s.up*.88
    wind.level((.061+.041*air+.078*s.air)*within)
    wind.tone(142+57*air+144*s.air)
    current.tone(521+143*air)
    current.level((.024+.043*s.air)*within)
    current.pan(.41*Math.sin(s.time*.28))
    ember.level(s.heat*(torch.ready?.039:.134))
    ember.pan(s.pan)
    torch.level(s.heat*.664)
    torch.pan(s.pan)
    torch.tone(1152+s.heat*7920)
    silk.level(s.thread?Math.min(.048,s.speed*.012):0,.094)
    silk.pan(.48)
    stone.level(s.crystal*.224*within)
    stone.tone(441+s.crystal*2380)
    stone.speed(s.cool?1.35:1.026,1.18)
    stone.pan(s.crystalSide,.215)
    coast.level(s.sea*.493*clamp((REVEAL-s.arrival)/1.45,0,1))
    if(s.arrival>=2.4 && before.arrival<2.4 && s.time-bird>3) {
      bird=s.time
      gull({level:.156,pan:-.17,echo:.086,speed:1.047})
    }
    coast.tone(650+s.sea*9730,.24)
    coast.pan(s.seaSide*.83)
    if(s.sea>.392 && before.sea<=.392 && s.time-bird>15) {
      bird=s.time
      gull({level:.247,pan:s.seaSide*.73-.13,echo:.163,speed:.914})
    }
    if(s.foldedAt!==lastFold) {
      if(s.time-s.foldedAt<.22) paper({level:.55,echo:.234,speed:1.12})
      lastFold=s.foldedAt
    }
    if(s.crystal>.676 && (before.crystal<=.676 || before.mineral!==s.mineral) && s.time-chime>4.5) {
      chime=s.time
      ping({level:.241,pan:s.crystalSide,echo:.83,speed:s.cool?.82:.655})
    }
    if(s.time>nextFall && s.sea<.05) {
      nextFall=s.time+23+Math.random()*37
      const pan=.52+Math.random()*.36, side=Math.random()<.5?pan:-pan
      chip({level:.138,echo:.98,pan:side,speed:.63*variation()})
      grit({level:.168,echo:.93,pan:side*.794,delay:.46,speed:.815*variation()})
    }
    const landed=s.grille>=0 && s.grille===before.grille && s.splash>before.splash
    if(landed || chance((.25+s.drip*.39)*within,dt)) {
      const pan=landed?s.waterSide:clamp((Math.random()-.5)*1.1+s.dripPan*.66,-.92,.92)
      const level=landed?.31*s.air:.067+.126*s.drip
      if(!drop({level,pan,echo:.917,speed:.781*variation()})) {
        m.strike({hz:693*variation(),to:1494,length:.065,level:level*.072,pan,echo:1})
      }
    }
    if(chance(s.heat*2.7,dt)) {
      m.burst({hz:2760,to:1740,pan:s.pan,length:.022,level:s.heat*.097,echo:.36})
    }
    if (s.step>before.step) {
      const pan=s.step%2?-.134:.134, speed=s.speed>3.1?1:.914
      const echo=.54*within, level=(.39-.18*s.air)*speed
      if(!heel({level,speed,pan,echo})) {
        m.burst({hz:323*variation(),to:147,pan,level:.284,echo:.46,length:.147})
        m.burst({hz:1282,to:608,pan,level:.123,echo:.43,length:.093,delay:.035})
      }
      const moisture=.25+Math.min(.67,.827*s.air)
      wet({level:(.171+moisture*.56)*within,speed:speed*.92,pan,echo:echo*.687,delay:.008})
      boot({level:level*.68,speed:speed*1.06,pan,echo:echo*.58,delay:.031})
      if(s.thread && s.step%4===1) pull({level:.119,echo:.183,speed:1.188,pan:.56})
      m.strike({hz:98*variation(),to:51,length:.105,attack:.008,pan,level:.041,echo:echo*.82})
    }
    if (s.action===before.action) return
    if (s.last==='bread') {
      if(!crust({level:.58,pan:.27,echo:.27})) m.burst({hz:1615,length:.14,level:.12,pan:.162,echo:.18})
      if(!scatter({level:.513,echo:.628,delay:s.landing,speed:1.155}))
        for(let i=0;i<8;i++)
          m.burst({hz:830+Math.random()*2564,pan:Math.random()*.4-.2,length:.03,level:.16/(1+i*.28),delay:s.landing+i*.024,echo:.354})
    } else if (s.last==='chalk') {
      if(!chalk({level:.451,speed:1.033,pan:.04,echo:.31}))
        m.burst({hz:3715,to:1843,length:.25,level:.243,echo:.37})
      scratch({level:.274,echo:.286,speed:1.128,delay:.064})
    } else if(s.last==='erase') {
      if(!erase({level:.411,echo:.38,speed:1.276}))
        m.burst({hz:1736,to:634,length:.32,level:.19,echo:.34,attack:.056})
    } else if(s.last==='thread' || s.last==='cut') {
      const cut=s.last==='cut'
      const played=cut?snip({level:.31,pan:.35,echo:.28,speed:.773}):pull({level:.471,echo:.285,pan:.41})
      if(!played) m.burst({hz:cut?2400:530,to:cut?740:3100,length:cut?.09:.39,level:.163,echo:.32,pan:.29})
    }
  }
}

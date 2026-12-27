// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {motion} from './dynamics.ts'
import {fracture} from './impact.ts'
// SI throughout. Height is clearance under the body, so equally high
// releases have the same path to first contact, even with different radii.
export const heights = [55.86, 48, 35.4, 22.8, 10.2] as const
export const gravities = [
  {name:'지구', g:9.80665}, {name:'달', g:1.62}, {name:'화성', g:3.71}, {name:'목성', g:24.79},
] as const
export const airDensity = 1.225
export const speeds = [.1, .25, .5, 1, 2, 4] as const
export type Body = Readonly<{
  id:string, name:string, kg:number, diameter:number, cd:number, area:number, halfHeight:number
}>
function sphere(id:string, name:string, kg:number, diameter:number, cd=.47): Body {
  return {id, name, kg, diameter, cd, area:Math.PI*diameter**2/4, halfHeight:diameter/2}
}
// Solid samples share one definition of size for rendering, mass and drag.
// The sports balls below use their measured-scale mass, including the shell.
const ballSize=.24
function solid(id:string,name:string,density:number,diameter=ballSize){
  return sphere(id,name,Number((density*Math.PI*diameter**3/6).toFixed(2)),diameter)
}
export const objects: readonly Body[] = [
  solid('steel','쇠공',7850),
  solid('wood','나무공',650),
  {id:'feather', name:'깃털', kg:.003, diameter:.22, cd:1.1, area:.006, halfHeight:.01},
  sphere('basketball','농구공',.62,ballSize,.5),
  sphere('tennis','테니스공',.058,.067,.55),
  sphere('ping','탁구공',.0027,.04,.5),
  {id:'paper', name:'종이 한 장', kg:.005, diameter:.297, cd:1.17, area:.210*.297, halfHeight:.00006},
  solid('marble','대리석 공',2700,2),
]
export const colours = ['#ee582e','#047d93','#ab61d2','#d68c00'] as const
export type Setup = {bodies:readonly Body[], height:number, g:number, air:boolean}
export const initial:Setup = {bodies:objects.slice(0,3), height:heights[0], g:gravities[0].g, air:false}
export type Sample = {height:number, speed:number, acceleration:number, landed:boolean}
export interface Track {
  body:Body
  duration:number
  impact:number
  terminal:number
  at:(seconds:number)=>Sample
}

// dv/dt = g - k v². Integrate analytically. No timestep or frame-rate error.
// acosh(exp(x)) = x + log(1 + sqrt(1-exp(-2x))). This form works for
// tiny drag and very long falls alike. log(cosh(x)) uses a similar split.
export function trajectory(body:Body, height:number, g:number, air:boolean):Track {
  if (![body.kg,body.cd,body.area,g,height].every(v=>v>0 && Number.isFinite(v))) throw RangeError('잘못된 실험 조건입니다.')
  const k = air ? airDensity*body.cd*body.area/(2*body.kg) : 0
  const terminal = k ? Math.sqrt(g/k) : Infinity
  const rate = Math.sqrt(g*k), x = k*height
  const duration = k ? (x+Math.log1p(Math.sqrt(-Math.expm1(-2*x))))/rate : Math.sqrt(2*height/g)
  const speedAt = (t:number) => k ? terminal*Math.tanh(rate*t) : g*t
  const impact = speedAt(duration)
  return {body, duration, impact, terminal, at(seconds) {
    if (seconds >= duration) return {height:0, speed:0, acceleration:0, landed:true}
    const t = Math.max(0, seconds), u = rate*t
    const fall = k ? (u<1 ? Math.log1p(2*Math.sinh(u/2)**2) : u+Math.log1p(Math.exp(-2*u))-Math.LN2)/k : .5*g*t*t
    const speed = speedAt(t)
    return {height:Math.max(0,height-fall), speed, acceleration:Math.max(0,g-k*speed*speed), landed:false}
  }}
}

export function experiment(setup:Setup) {
  if (setup.bodies.length<1 || setup.bodies.length>colours.length) throw RangeError('물체는 1~4개까지 선택할 수 있습니다.')
  const tracks = setup.bodies.map(b=>{
    const track=trajectory(b,setup.height,setup.g,setup.air)
    const travel=motion(track,setup.height,setup.g,setup.air)
    const damage=fracture(b,travel.contacts[0],setup.g)
    return {...track,motion:travel,damage}
  })
  const duration = Math.max(...tracks.map(t=>t.duration))
  const stop = Math.max(...tracks.map(t=>Math.max(t.motion.stop,t.duration+(t.damage?.lifetime??0))))
  const first = Math.min(...tracks.map(t=>t.duration))
  const vacuum = Math.sqrt(2*setup.height/setup.g)
  return {tracks,duration,stop,first,vacuum,spread:duration-first}
}
export type Experiment = ReturnType<typeof experiment>

export class Trial {
  setup:Setup = initial
  run = experiment(this.setup)
  time = 0
  playing = false
  speed = 1
  get measured(){ return Math.min(this.time,this.run.duration) }
  get landed(){ return this.time>=this.run.duration }
  get ended(){ return this.time>=this.run.stop }
  get state(){ return this.playing ? 'running' : this.ended ? 'done' : this.time>0 ? 'paused' : 'ready' }
  configure(options:Partial<Setup>){
    const next = {...this.setup,...options}
    this.run = experiment(next)
    this.setup = next
    this.reset()
  }
  reset(){ this.playing=false; this.time=0 }
  toggle(){
    if(this.ended) this.reset()
    this.playing = !this.playing
  }
  seek(time:number){
    if(!Number.isFinite(time)) return
    this.playing=false
    this.time=Math.min(this.run.stop,Math.max(0,time))
  }
  advance(dt:number){
    if(!this.playing || dt<=0 || !Number.isFinite(dt)) return
    this.time=Math.min(this.run.stop,this.time+this.speed*dt)
    if(this.ended) this.playing=false
  }
}

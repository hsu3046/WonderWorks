// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { breaks, ceiling, clamp, defaultBeach, insideLip, mix, peakOffset, sectionAt, smooth, surface, tau, type Section } from './swell.ts'
import { gravity, underBarrel } from './current.ts'
import { tangent, waterline, type Waterline } from './hull.ts'
import { endFever, feverState, updateFever } from './fever.ts'
import { aerial, airMove, planAir, spinBy, updateMove } from './tricks.ts'

export const tick = 1 / 120
export const duration = 60
export interface Input { steer: number; pump: boolean; tuck: boolean; air: boolean }
export const neutral = (): Input => ({ steer: 0, pump: false, tuck: false, air: false })
export const damp = (value: number, goal: number, rate: number, dt = tick) =>
  mix(value, goal, 1 - Math.exp(-rate * dt))

export function begin(index = defaultBeach, free = false, seed = 0) {
  if(!breaks[index])index=defaultBeach
  const spot = {...breaks[index],seed:seed>>>0}
  const w = sectionAt(spot, 0, 0), x = w.base + w.width * .348
  const initial={spot,time:0,s:0,x,speed:spot.pace*.93,yaw:.08,lean:0,pump:0,stroke:0}
  const face=tangent(initial)
  const support=waterline(initial,face.pitch,face.roll)
  const future={...initial,time:tick,s:Math.cos(initial.yaw)*initial.speed*tick,x:x+Math.sin(initial.yaw)*initial.speed*tick}
  const velocity=(waterline(future,face.pitch,face.roll).support-support.support)/tick
  return {
    spot, index, free, time:0, s:0, x, y:support.support, vy:velocity, wave:w, u:.348,
    speed:initial.speed, topSpeed:0, yaw:initial.yaw, pitch:face.pitch, roll:face.roll, lean:0, turn:0,
    wet:1, port:1, star:1, portZ:support.portZ, starZ:support.starZ, load:1, waterGap:0,
    face:face, bed:support.support, bedVelocity:velocity, pitchRate:0, rollRate:0,
    plunge:0, plungeRate:0, caught:false,
    drift:0, airX:0, pressure:0, recoil:0, release:0, crestCrossings:0, peakSide:1,
    pump: 0, stroke: 0, crouch: 0, risk: 0, line: '', combo: 1, chain: 0, last: '',
    score: 0, event: '', eventPoints: 0, eventClock: 0, eventCount: 0, turns: 0,
    fever:feverState(), move:airMove(), styles:[] as string[], bestTrick:0, cutback:0, carve:0,
    spin: 0, spinSign: 0, spinStart: 0, airtime: 0, launch: 0, airBuffer: 0,
    hop: 0, flight: 0, aerials: 0, splash: 0, landings: 0, maxAir: 0, bestCombo: 1,
    turning: 0, travel: 0, wipe: 0, falls: 0, barrel: 0, tube: 0, bestTube: 0, inside: false,
    finished: false,
  }
}
export type Ride = ReturnType<typeof begin>

function score(b: Ride, label: string, base: number) {
  b.combo = b.chain > 0 ? Math.min(5, b.combo + (label === b.last ? .25 : .5)) : 1
  b.bestCombo = Math.max(b.bestCombo, b.combo)
  const bonus=b.fever.remaining>0?2:1
  b.eventPoints = Math.round(base * b.combo * bonus * (b.chain > 0 && label === b.last ? .58 : 1))
  if(!b.styles.includes(label))b.styles.push(label)
  b.bestTrick=Math.max(b.bestTrick,b.eventPoints)
  b.score += b.eventPoints
  b.last = b.event = label
  b.eventCount++
  b.chain = 3.6
  b.eventClock = 1.28
}

function wipeout(b: Ride, reason: string) {
  endFever(b)
  b.move=airMove()
  b.cutback=b.carve=0
  b.wipe = 1.64
  b.falls++
  b.event = reason
  b.eventCount++
  b.eventClock = 1.52
  b.combo = 1
  b.chain = b.turning = b.travel = b.eventPoints = b.risk = 0
  b.flight = b.spin = b.spinSign = b.airtime = b.airBuffer = b.barrel = b.hop = 0
  b.vy=Math.min(0,b.vy)
  b.caught=false
  b.release=b.recoil=b.pressure=0
  b.inside = false
  b.wet = b.port = b.star = 0
  b.splash = 1
  b.line = ''
}

// A finite impact pushes the tail through the air/water boundary. The
// displaced volume returns it to its planing line with a damped rebound.
// Keep this displacement separate from the underlying orbital velocity.
function heave(b:Ride) {
  const k=b.wipe?7.6:12.5
  b.plungeRate-=(k*k*b.plunge+1.41*k*b.plungeRate)*tick
  b.plunge+=b.plungeRate*tick
  if(b.plunge<0){
    b.plunge=0
    b.plungeRate=0
  }
  b.y-=b.plunge
}
function enterWater(b:Ride, speed:number) {
  const impulse=b.wipe?clamp(2.13+.26*speed,2.8,4.8):clamp(.196*(speed-1.7),0,2.42)
  b.plungeRate=Math.max(b.plungeRate,impulse)
}

// Buoyancy and hydrodynamic lift act on the hull's motion relative to
// the moving patch of water. A falling patch cannot pull the board down.
function floatHull(b:Ride, line:Waterline) {
  // The support is already one tick ahead of the previous hull position.
  const separation=b.y+b.vy*tick-line.support
  const relative=b.vy-b.bedVelocity
  const previous=b.wet
  const strength=smooth(.039,.006,separation)
  const lift=Math.max(0,(gravity-1910*separation-61*relative)*strength)
  b.load=damp(b.load,clamp(lift/gravity,0,3),17)
  // Limit upward acceleration as the first few centimetres of a rail
  // touch a steepening crest. A small patch cannot lift the entire rider
  // instantly. The unsupported displacement washes over the rail instead.
  const releaseCap=Math.max(0,b.vy)+5.4*gravity*tick
  // At high speed a receding Waimea face can drop a full storey below
  // the free hull. Its broad underside brakes the fall before re-entry.
  const drag=.005*b.vy**2*smooth(5,10,-b.vy)*(1-strength)
  b.vy=Math.min(releaseCap,b.vy+(lift+drag-gravity)*tick)
  b.y+=b.vy*tick
  if(b.y<line.minimum){
    const wash=Math.max(0,line.minimum-b.y-.009)
    if(wash>0){
      b.plunge+=wash
      b.splash=Math.max(b.splash,clamp(wash*7.2))
    }
    b.y=line.minimum
    b.vy=Math.max(b.vy,Math.min(b.bedVelocity,releaseCap))
  }
  const hullY=b.y-b.plunge
  b.hop=Math.max(0,hullY-line.support)
  b.waterGap=hullY-line.keel
  b.wet=smooth(.039,-.005,b.waterGap)
  if(previous<.39&&b.wet>=.39&&relative<-.68){
    b.splash=Math.max(b.splash,clamp(-relative*.177))
    enterWater(b,-relative)
  }
  b.port=smooth(.044,-.015,hullY-line.port)
  b.star=smooth(.044,-.015,hullY-line.star)
  b.portZ=damp(b.portZ,line.portZ,17)
  b.starZ=damp(b.starZ,line.starZ,17)
}

function grounded(b: Ride, input: Input, w: Section, line:Waterline) {
  const u=b.u, floor=line.support
  floatHull(b,line)
  const direction = Math.sign(b.turn)
  b.cutback=Math.max(0,b.cutback-tick)
  // A cutback needs a loaded turn out on the shoulder and an actual
  // return to the pocket. Changing keys in place doesn't complete it.
  if(b.cutback>0&&u<.4&&b.yaw<-.18&&b.wet>.22){
    score(b,'컷백',232)
    b.cutback=0
    b.carve=1
    b.turns++
    b.splash=Math.max(.81,b.splash)
  }
  if (Math.abs(b.turn) > .27) {
    if (direction !== b.turning) {
      if (b.turning && b.travel > .225 && b.speed > 5.8) {
        if (b.turning < 0 && u < .37) { score(b, '스냅', 100 + 54 * (1 - u)); b.turns++ }
        if (b.turning > 0 && u > .46) {
          if(u>.54&&b.travel>.28&&input.tuck)b.cutback=1.7
          else { score(b, '보텀 턴', 90 + 56 * u); b.turns++ }
        }
      }
      b.turning = direction
      b.travel = 0
    }
    b.travel += Math.abs(Math.sin(b.yaw)) * b.speed / w.width * tick
  }

  if(b.peakSide<0&&u+peakOffset-w.bend>.32&&b.wet>.18){
    b.peakSide=1
    if(b.yaw>.1&&b.speed>5.8){
      score(b,'리엔트리',216+8*w.height)
      b.turns++
      b.carve=1
      b.splash=Math.max(.64,b.splash)
    }
  }
  b.inside=underBarrel(b.spot,w,b.x,floor,u)
  if (b.inside && b.crouch > .44) {
    b.barrel += tick
    b.tube += tick
    b.bestTube = Math.max(b.bestTube, b.barrel)
    b.score += tick * 102 * b.combo * (b.fever.remaining>0?2:1)
    if (Math.floor(b.barrel + .45) > Math.floor(b.barrel + .45 - tick)) score(b, '배럴', 178)
  } else {
    if(!b.inside&&b.barrel>1.1&&b.crouch>.44&&b.risk<.25)score(b,'스핏 아웃',208+27*b.barrel)
    b.barrel=0
  }

  if (b.airBuffer > 0 && b.launch <= 0 && b.wet>.18 && b.plunge<.037 && b.speed > 5 && u > -.64+.72*w.shape && u < .97) {
    const ramp = clamp((.6 - u) * 2.2)
    // The wave and board can both be rising. Preserve some of that
    // velocity on release, then add a leg impulse from the loaded rail.
    const climb = clamp(b.vy, -1.2, 4.8)
    const rail=Math.sin(b.yaw)*b.speed*.36+b.drift*.71
    const airX=mix(rail,Math.max(.83,rail),smooth(.44,.14,u)*w.shape)
    const impulse = 4.21 + 1.44*ramp + clamp((b.speed-6)/11)*1.36
    // The underside may be lower near the apex than at take-off. Sample
    // the future crest along a coasting path and solve the ballistic bound.
    let release = impulse + .84*climb
    let sectionS=b.s
    const heading=Math.asin(clamp(airX/b.speed,-.92,.92))
    // Integrate the actual curved horizontal path until touchdown. A high
    // launch can meet a new pitching section two seconds after takeoff.
    if(b.spot.curl>.3)for(let n=1;n<=312;n++){
      const t=n*tick
      const yaw=mix(heading,b.yaw,Math.exp(-5.4*t))
      sectionS+=b.speed*Math.cos(yaw)*tick
      if(n%3!==0)continue
      const section=sectionAt(b.spot,sectionS,b.time+t)
      const x=b.x+airX*t
      if(t>.2&&b.y+release*t-.5*gravity*t*t<surface(section,x))break
      const room=ceiling(section,x,.25)-b.y-1.24
      release=Math.min(release,(room+.5*gravity*t*t)/t)
    }
    // Keep the rail loaded if even the smallest jump would run into a
    // closing pocket. The buffered input can still catch the next opening.
    if(release<1.83)return
    b.airBuffer=0
    b.move=airMove()
    b.move.superman=input.pump&&!input.tuck
    b.cutback=0
    b.airtime=tick
    b.airX=airX
    b.wet=b.port=b.star=0
    b.vy=release
    b.flight = 2 * b.vy / gravity
    planAir(b,tick)
    b.spinStart = 0
    b.spinSign = Math.abs(input.steer) > .22 ? Math.sign(input.steer) : 0
    b.splash = .53
    b.inside = false
    b.barrel = 0
    b.turning = b.travel = 0
  }
}

function flying(b: Ride, input: Input, floor: number, pitch: number, bank: number) {
  b.vy -= gravity * tick
  b.y += b.vy * tick
  b.airtime += tick
  b.hop = Math.max(0, b.y - floor)
  b.maxAir = Math.max(b.maxAir, b.hop)
  if (!b.spinSign && b.airtime < spinBy(b) && Math.abs(input.steer) > .28) {
    b.spinSign = Math.sign(input.steer)
    b.spinStart = b.airtime
  }
  // Correct for a rising or receding landing surface each step.
  const approach=b.vy-clamp(b.bedVelocity,-3,3)*smooth(.9,.08,b.hop)
  const left = (approach + Math.sqrt(approach ** 2 + 2 * gravity * b.hop)) / gravity
  const phase = b.airtime / Math.max(.001, b.airtime + left)
  updateMove(b,input.air,left,input.pump&&!input.tuck)
  const spinTime = b.airtime - b.spinStart
  b.spin = b.spinSign * Math.max(Math.abs(b.spin),tau * smooth(.04,.93,spinTime / Math.max(.001, spinTime + left)))
  // A spinning hull sees the slope rotate below it. Keep both ends clear
  // while the tail releases, then set the correct rail down on approach.
  const oriented=b.hop<1.1&&b.spin ? tangent({...b,yaw:b.yaw-b.spin}) : {pitch,roll:bank}
  const nose=.38-phase*.64+.18*Math.sin(phase*Math.PI)
  const rail=-.46*Math.sin(tau*phase)*(b.spinSign||1)
  const reach=1.18*Math.abs(nose-oriented.pitch)+.31*Math.abs(rail-oriented.roll)
  const available=clamp((b.hop-.016)/Math.max(.38,reach))
  const clear=Math.min(available,smooth(.015,.6,b.hop))*(1-smooth(.68,.98,phase))
  b.pitch=mix(oriented.pitch,nose,clear)
  b.roll=mix(oriented.roll,rail,clear)
  if (b.y <= floor && (approach < 0 || b.airtime>.075)) {
    const impact = Math.max(0,b.bedVelocity-b.vy)
    b.y = floor
    b.pitch=pitch; b.roll=bank; b.pitchRate=b.rollRate=0
    b.wet=b.port=b.star=1
    b.load=2.7
    enterWater(b,impact)
    b.splash = clamp(impact / 5, .4)
    b.landings++
    b.launch = 1.18
    if (b.u < -.82+.87*b.wave.shape || b.u > 1.09 || b.airtime<.21 || b.risk>=1 ||
        (b.move.flipAt&&b.move.flip<tau*.97)) wipeout(b, '착지 실패')
    else {
      const grab = input.tuck || b.crouch > .62
      const trick=aerial(b,grab,true)
      score(b,trick.name,trick.points+b.airtime*85)
      b.aerials++
      b.speed *= .935
    }
    b.airtime = b.flight = b.spin = b.spinSign = b.hop = 0
    b.move=airMove()
    b.vy=b.bedVelocity
  }
}

/** Exactly one fixed step. All decisions including scoring use simulation time. */
export function step(b: Ride, input: Input, allowFever=true) {
  if (b.finished) return
  b.y+=b.plunge
  b.time += tick
  b.finished = !b.free && b.time >= duration - 1e-8
  if (b.finished) b.time = duration
  if(allowFever)updateFever(b,tick)
  b.carve=Math.max(0,b.carve-2.7*tick)
  b.eventClock = Math.max(0, b.eventClock - tick)
  b.chain = Math.max(0, b.chain - tick)
  if (!b.chain) b.combo = 1
  b.splash = Math.max(0, b.splash - 2.12 * tick)
  b.launch -= tick
  b.airBuffer = input.air && !b.airtime ? .16 : Math.max(0, b.airBuffer - tick)
  if (b.wipe > 0) {
    b.s += b.speed * tick
    b.speed = damp(b.speed, 2.6, 2.8)
    b.wave = sectionAt(b.spot, b.s, b.time)
    b.wipe = Math.max(0, b.wipe - tick)
    const recovery=smooth(1.34,.26,b.wipe)
    b.x+=tick*(b.drift+b.speed*Math.sin(b.yaw))*(1-recovery)
    b.x=damp(b.x,b.wave.base+.39*b.wave.width,.76+4.64*recovery)
    b.u = (b.x - b.wave.base) / b.wave.width
    // Losing the rail does not stick the hull to a receding wave. Let the
    // loose board fall until the water actually catches it.
    const face=b.face=tangent(b)
    const catching=surface(b.wave,b.x)+.016
    b.vy-=gravity*tick
    b.y+=b.vy*tick
    if(b.y<=catching){
      if(!b.caught||b.vy<-3.6){
        b.caught=true
        enterWater(b,-b.vy)
        b.splash=Math.max(b.splash,clamp(-b.vy*.155,.74))
      }
      b.y=catching
      b.vy=0
    }
    b.yaw = damp(b.yaw, 0, 3)
    b.pitch=damp(b.pitch,face.pitch+.08*(1-recovery),9)
    b.roll=damp(b.roll,face.roll-.17*(1-recovery),8)
    b.lean = damp(b.lean, 0, 6)
    if (b.wipe === 0) {
      b.speed = .86 * b.spot.pace
      b.turn = b.pump = b.stroke = b.airBuffer = b.drift = 0
      b.face=tangent(b)
      b.pitch=b.face.pitch; b.roll=b.face.roll
      const line=waterline(b,b.pitch,b.roll)
      b.bed=line.support
      // A recovering rider may still be falling with a receding face.
      // Keep the remaining free fall instead of snapping to the new line.
      b.y=Math.max(line.minimum,b.y)
      b.hop=Math.max(0,b.y-b.bed)
      b.wet=smooth(.039,-.005,b.y-line.keel)
      if(b.wet>.65)b.vy=0
      b.bedVelocity=b.pitchRate=b.rollRate=0
      b.launch = .52
    }
    heave(b)
    return
  }
  const air = b.airtime > 0
  const steer = clamp(input.steer, -1, 1)
  b.turn = damp(b.turn, steer, 10)
  b.recoil*=Math.exp(-2.53*tick)
  b.release=damp(b.release,b.recoil,5.45)
  b.lean=damp(b.lean,mix(b.turn,.95,smooth(.075,.53,b.release)),8)
  b.crouch = damp(b.crouch, input.tuck ? 1 : 0, 9)
  b.pump = damp(b.pump, input.pump && !input.tuck ? 1 : 0, 7)
  b.stroke += tick * (6.25 + .17 * b.speed) * b.pump
  const limit = b.spot.pace
  if (!air) {
    const {gradientX:gx,gradientS:gs}=b.face
    const slope=Math.hypot(gx,gs)
    const speedRatio=b.speed/limit
    const pitchForce=-(gx*Math.sin(b.yaw)+gs*Math.cos(b.yaw))/(1+slope*slope)
    const across=-(gx*Math.cos(b.yaw)-gs*Math.sin(b.yaw))/(1+slope*slope)
    const traction=smooth(1,.5,b.u)*smooth(-.95,-.07,b.u)
    const drive=(.32+.35*traction+.21*b.wave.set+.22*clamp(slope))*.442*limit
    const pump=b.pump*(1.93+1.46*Math.sin(b.stroke))*(.48+.52*traction)
    const drag=.405*limit*speedRatio**2*(1+.29*b.turn**2-.083*b.crouch)
    const boost=limit*.98*b.fever.power
    b.speed=clamp(b.speed+(drive+boost+pump+gravity*pitchForce-drag)*b.wet*tick,.44*limit,1.62*limit)
    // The fin turns through the current. Lateral water velocity and the
    // pressure of the approaching lip can both change the board's track.
    const ahead=.414
    const next=sectionAt(b.spot,b.s+ahead*b.speed*Math.cos(b.yaw),b.time+ahead)
    // On Sunset's long reef, trim into the shoreward current *before*
    // the next wall picks the rail up. Waiting for the lip to be overhead
    // can launch a coasting board off a fast-rising shoulder in Fever.
    const driftAhead=(next.base-b.wave.base)/(ahead*b.speed)
    const lead=b.index===1?smooth(.37,.09,b.u)*clamp(driftAhead,0,.36)+
      .16*b.crouch*smooth(.34,.12,b.u)*smooth(.5,2.6,next.height-b.wave.height):0
    const target=.18+.135*b.wave.shape
    const trim=clamp((target-b.u)*.71+lead,-.52,.61)*(1-.86*Math.abs(b.turn))
    const approach=(b.x+ahead*(b.drift+b.speed*Math.sin(b.yaw))-next.base)/next.width
    const rising=smooth(.35,.71,next.shape)
    const curl=smooth(.35,.71,b.wave.shape)
    const edgeKick=Math.max(smooth(.292,-.08,b.u)*curl,smooth(.218,-.159,approach)*rising)
    b.pressure=damp(b.pressure,edgeKick,13)
    // The plunging lip turns an uphill rail back down the face. Release
    // lateral momentum in one decaying impulse instead of balancing the
    // steering force indefinitely at an invisible horizontal coordinate.
    if(b.u<.123&&b.turn<-.64&&b.recoil<.075&&b.wave.shape>.483&&b.wet>.13&&b.airBuffer===0){
      const approachSpeed=Math.max(0,-Math.sin(b.yaw)*b.speed-b.drift)
      b.recoil=clamp(.73+.24*curl+.37*approachSpeed/limit,.74,1.2)
      b.splash=Math.max(b.splash,.42*b.recoil)
    }
    const edge=.979*b.pressure-.22*smooth(.72,1,b.u)
    const steerAngle=b.turn*(.745-.136*b.crouch)*(1-.18*b.fever.power)
    const aim=steerAngle+trim+edge+b.release*(.92-.76*steerAngle)
    // The fin has no authority in the air. While the rail is loaded,
    // resolve the steering impulse along the local tangent to the wave.
    const sx=b.speed*Math.sin(b.yaw)+b.drift, ss=b.speed*Math.cos(b.yaw)
    b.yaw=damp(b.yaw,clamp(aim,-1.03,1.03),(6.42-1.19*speedRatio+1.27*b.crouch)*b.wet)
    const current=.31*Math.cos(b.wave.rack+.12*b.x)+.14*Math.cos(b.wave.cross+.281*b.x)
    b.drift=damp(b.drift,current+1.05*across+limit*(.189*b.pressure+.129*b.release),5.2*b.wet)
    const dh=gx*(b.speed*Math.sin(b.yaw)+b.drift-sx)+gs*(b.speed*Math.cos(b.yaw)-ss)
    b.vy+=dh*b.wet*(.55+.42*clamp(b.pressure+.84*b.release))
  }else b.yaw=damp(b.yaw,Math.asin(clamp(b.airX/b.speed,-.92,.92)),5.4)
  b.topSpeed = Math.max(b.topSpeed, b.speed)
  b.s += Math.cos(b.yaw)*b.speed*tick
  b.x += (air?b.airX:Math.sin(b.yaw)*b.speed+b.drift)*tick
  const w = b.wave = sectionAt(b.spot,b.s,b.time)
  b.u=(b.x-w.base)/w.width
  // There is no lateral clamp. The back of an unbroken swell is rideable.
  const crest=b.u+peakOffset-w.bend
  if(w.bend<=peakOffset*.5&&!air&&crest<-.026&&b.peakSide>0){
    b.peakSide=-1
    b.crestCrossings++
    score(b,'마루 넘기',110+Math.round(7*w.height))
    b.splash=Math.max(b.splash,.19)
  }
  if(crest>.32&&air)b.peakSide=1
  const old=b.face, face=b.face=tangent(b)
  if(!air){
    const rotation=(position:number,rate:number,to:number,from:number)=>{
      const targetSpeed=clamp((to-from)/tick,-3.6,3.6)
      return damp(rate,clamp((to-position)*30+.73*targetSpeed,-5,5),53)
    }
    b.pitchRate=rotation(b.pitch,b.pitchRate,face.pitch,old.pitch)
    b.rollRate=rotation(b.roll,b.rollRate,face.roll,old.roll)
    b.pitch+=b.pitchRate*tick
    b.roll+=b.rollRate*tick
  }
  const line=waterline(b,air?face.pitch:b.pitch,air?face.roll:b.roll)
  const velocity=clamp((line.support-b.bed)/tick,-9,9)
  b.bedVelocity=damp(b.bedVelocity,velocity,46)
  b.bed=line.support
  if (air) flying(b,input,line.support,face.pitch,face.roll)
  else grounded(b,input,w,line)
  if (!b.wipe) {
    const buried = b.time > 4.7 && b.inside && w.curl > .80 && b.crouch < .38 && !air
    const left=b.peakSide<0?-1.01:mix(-1.01,.045,smooth(.36,.75,w.shape))
    const danger=b.u<left||b.u>1.04
    b.risk=clamp(b.risk+(danger?(air?.52:1.37):buried?(b.index===3?.86:.68):-1.86)*tick)
    // Only the solid core of the curl can knock a rider off immediately.
    // No hard boundary at the X coordinate of a steep wave.
    const caught=insideLip(w,b.x,b.y+.78-b.plunge)
    if(caught){
      b.risk=1
      b.splash=Math.max(b.splash,.71)
    }
    b.line=b.u<left+.089?'오른쪽으로 턴  →':b.u>.9?'←  왼쪽으로 턴':buried?'↓  몸을 낮추세요':''
    b.score += (.8 + 1.58 * smooth(.88, .48, b.u)) * b.speed * tick * .57
    // Edge risk may build in flight. Resolve a buried rail on contact only.
    if (b.risk >= 1 && b.airtime === 0) wipeout(b, caught ? '파도에 휩쓸렸어요' : buried ? '배럴에 갇혔어요' : b.u < .5 ? '파도에 휩쓸렸어요' : '파도를 놓쳤어요')
  }
  heave(b)
}

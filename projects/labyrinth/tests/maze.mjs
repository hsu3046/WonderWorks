import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sizes, makePlan, DX, DZ, back, length, towardExit, random, offset, roomAt } from '../src/maze.ts'
import { newGame, step, useTool, wind, canWind, TICK, RADIUS, SPOOL, rayBox } from '../src/game.ts'
import { crumbsFor } from '../src/crumbs.ts'
import { strike } from '../src/treasure.ts'
import { visibleCrumbs } from '../src/visibility.ts'

const moving = {forward: 1, right: 0, fast: true}

test('A long trail reappears on the return walk and remains complete on the chart',()=>{
  const plan=makePlan(7,12)
  const trail=plan.rooms.map(({x,z,id})=>({x,z,id}))
  const origin=plan.rooms[plan.entry]
  const initial=visibleCrumbs(plan,origin,trail)
  assert.ok(initial.length<trail.length/2)
  for(const room of plan.rooms) {
    const drawn=visibleCrumbs(plan,room,trail)
    assert.ok(drawn.includes(trail[room.id]))
    for(const id of room.links) if(id>=0) assert.ok(drawn.includes(trail[id]))
  }
  assert.equal(trail.length,145)
  assert.deepEqual(visibleCrumbs(plan,origin,trail),initial)
})
function walk(g, p) {
  const start = g.distance
  for (let i = 0; length(g, p) > .075 && !g.escaped; ++i) {
    assert.ok(i < 350, 'stuck at ' + JSON.stringify([g.plan.seed, g.plan.size, g.room, g.x, g.z, p]))
    g.yaw = Math.atan2(p.x - g.x, g.z - p.z)
    step(g, moving)
  }
  g.vx = g.vz = 0
  return g.distance - start
}
const still={forward:0,right:0,fast:false}
function checkSpool(g) {
  let laid=0
  for(const trail of g.trails) {
    for(let i=1;i<trail.length;i++) laid+=length(trail[i-1],trail[i])
  }
  assert.ok(g.threadUsed>=0 && g.threadUsed<=SPOOL)
  assert.ok(Math.abs(laid-g.threadUsed)<1e-6)
}
test('Only the attached strand can be retrieved by hand or by backtracking',()=>{
  const g=newGame(makePlan(7,8)), origin={x:g.x,z:g.z}, far={x:0,z:1}
  useTool(g,2)
  walk(g,far)
  assert.ok(g.threadUsed>5.5)
  walk(g,origin)
  checkSpool(g)
  assert.ok(g.threadUsed<.2)
  walk(g,far)
  assert.equal(useTool(g,2),'cut')
  const first=g.threadUsed, old=structuredClone(g.trails[0])
  assert.equal(canWind(g),false)
  assert.equal(wind(g),false)
  assert.equal(g.threadUsed,first)
  assert.equal(g.reeling,false)
  assert.equal(useTool(g,2),'thread')
  walk(g,origin)
  assert.ok(g.threadUsed>first+5.4)
  wind(g)
  assert.ok(g.reeling && !g.threading)
  for(let i=0;i<24;i++) step(g,still)
  checkSpool(g)
  assert.ok(g.threadUsed>first+2 && g.threadUsed<first+4)
  wind(g)
  const paused=g.threadUsed
  for(let i=0;i<90;i++) step(g,still)
  assert.equal(g.threadUsed,paused)
  wind(g)
  for(let i=0;i<90;i++) step(g,still)
  assert.equal(g.threadUsed,first)
  assert.deepEqual(g.trails,[old])
  assert.equal(wind(g),false)
  assert.equal(g.threadUsed,first)
  assert.ok(!g.reeling)
  assert.equal(useTool(g,2),'thread')
  walk(g,far)
  checkSpool(g)
  assert.ok(g.threadUsed>first+5.5)
  walk(g,origin)
  assert.deepEqual(g.trails[0],old)
  assert.ok(g.threadUsed>=first && g.threadUsed<first+.25)
  checkSpool(g)
})

test('The last segment stops at exactly 100 m. Reclaimed length is available to use again',()=>{
  const g=newGame(makePlan(7,8)), origin={x:g.x,z:g.z}, far={x:0,z:.3}
  for(let i=0;i<22 && g.threadUsed<SPOOL;i++) {
    useTool(g,2)
    walk(g,i%2?origin:far)
    if(g.threading) useTool(g,2)
    checkSpool(g)
  }
  assert.equal(g.threadUsed,100)
  assert.ok(!g.threading)
  assert.equal(canWind(g),true)
  assert.equal(wind(g),true)
  for(let i=0;i<18;i++) step(g,still)
  checkSpool(g)
  assert.ok(Math.abs(g.threadUsed-98)<1e-6)
  assert.equal(useTool(g,2),'cut')
  assert.ok(!g.reeling)
  assert.equal(canWind(g),false)
  const permanent=structuredClone(g.trails)
  assert.equal(useTool(g,2),'thread')
  walk(g,g.z>3?far:origin)
  checkSpool(g)
  assert.equal(g.threadUsed,SPOOL)
  assert.ok(!g.threading)
  wind(g)
  for(let i=0;i<150;i++) step(g,still)
  assert.ok(Math.abs(g.threadUsed-98)<1e-6)
  assert.deepEqual(g.trails,permanent)
  useTool(g,2)
  walk(g,g.z>3?far:origin)
  assert.equal(useTool(g,2),'cut')
  assert.equal(wind(g),false)
  assert.equal(useTool(g,2),'empty')
  assert.equal(g.threadUsed,SPOOL)
  assert.equal(g.cutLength,SPOOL)
  checkSpool(g)
})

test('Each toss scatters small, separated crumbs that stay in place on a return visit',()=>{
  const g=newGame(makePlan(7,8))
  const variants=new Set(), counts=new Set()
  for(let i=0;i<40;i++) {
    useTool(g,0)
    const drop=g.drops.at(-1)
    const pieces=crumbsFor(g.plan,drop)
    assert.deepEqual(crumbsFor(g.plan,drop),pieces)
    variants.add(JSON.stringify(pieces))
    counts.add(pieces.length)
    assert.ok(pieces.length>=51 && pieces.length<=73)
    for(let j=0;j<pieces.length;j++) {
      const p=pieces[j]
      assert.ok(p.width<=.018 && p.height<=p.width && p.depth<=p.width)
      assert.ok(length(drop,p)<.36)
      for(let k=0;k<j;k++) assert.ok(length(p,pieces[k])>=p.width+pieces[k].width)
    }
  }
  assert.equal(variants.size,40)
  assert.ok(counts.size>10)
})
for (const size of sizes) {
  test('All rooms connect, exit can be walked · ' + size, () => {
    const unique = new Set()
    for (let seed = 0; seed < 200; seed++) {
      const plan = makePlan(seed, size)
      const g = newGame(plan)
      unique.add(plan.rooms.map(r => r.links.join(',')).join('|'))
      assert.ok(plan.stepsToExit[g.room] >= size)
      for (const r of plan.rooms) {
        assert.equal(roomAt(plan, r), r.id)
        for (let d = 0; d < 4; d++) {
          const next = r.links[d]
          if (next < 0) continue
          assert.equal(plan.rooms[next].links[back(d)], r.id)
          assert.ok((plan.rooms[next].x - r.x) * DX[d] + (plan.rooms[next].z - r.z) * DZ[d] > 0)
        }
      }
      while (g.room !== plan.finish) {
        const to = plan.rooms[g.room].links[towardExit(plan,g.room)]
        walk(g, plan.rooms[to])
        assert.equal(g.room, to)
        assert.equal(g.escaped, false)
      }
      walk(g, offset(plan.gate, plan.gate.dir, 5.14))
      assert.ok(g.escaped)
      assert.equal(g.seen.size, plan.stepsToExit[plan.entry] + 1)
      const stop = g.distance
      step(g, moving)
      assert.equal(g.distance, stop)
    }
    assert.ok(unique.size > 192)
  })
}
test('Room changes require an opening. Player stays inside the walls', () => {
  for (const size of sizes) for (let seed = 0; seed < 18; seed++) {
    const plan = makePlan(seed, size), roll = random(seed + 1), g = newGame(plan)
    for (let i = 0; i < 18000 && !g.escaped; ++i) {
      if (!(i % 143)) g.yaw = roll() * Math.PI * 2
      const from = g.room
      step(g, moving)
      if (g.room !== from) assert.ok(plan.rooms[from].links.includes(g.room))
      for (const b of plan.nearby[g.room]) {
        const closest = Math.hypot(Math.max(0, Math.abs(g.x - b.x) - b.hx), Math.max(0, Math.abs(g.z - b.z) - b.hz))
        if (closest < RADIUS - .00001) assert.fail(JSON.stringify([g.x, g.z, b, closest]))
      }
    }
  }
})
test('Same seed, same plan. Tools respect surfaces and new games start clean', () => {
  const plan = makePlan(30, 5)
  assert.deepEqual(plan, makePlan(30, 5))
  const g = newGame(plan)
  assert.equal(useTool(g, 1), 'no-wall')
  g.yaw = Math.PI / 2
  assert.equal(useTool(g, 0), 'bread')
  assert.ok(g.drops[0].x < 2.86)
  assert.equal(useTool(g, 1), 'chalk')
  assert.equal(g.marks.length, 1)
  g.glyph = 2
  assert.equal(useTool(g), 'chalk')
  assert.equal(g.marks.length, 1)
  assert.equal(useTool(g), 'chalk')
  assert.equal(g.marks.length,1)
  g.erasing=true
  assert.equal(useTool(g), 'erase')
  assert.equal(g.smudges.length,1)
  assert.equal(g.smudges[0].glyph,2)
  const actions=g.actions
  assert.equal(useTool(g),'no-mark')
  assert.equal(g.actions,actions)
  assert.equal(g.marks.length, 0)
  assert.equal(useTool(g, 2), 'thread')
  g.yaw = 0
  for (let i = 0; i < 2 / TICK; ++i) step(g, moving)
  assert.ok(g.trails[0].length > 40)
  assert.equal(useTool(g), 'cut')
  const end = g.trails[0].at(-1)
  for (let i = 0; i < 120; ++i) step(g, moving)
  assert.equal(end, g.trails[0].at(-1))
  const fresh = newGame(plan)
  assert.equal(fresh.trails.length + fresh.drops.length + fresh.marks.length, 0)
})

test('A stroke keeps its own hand after its neighbours are erased, changed or redrawn',()=>{
  const g=newGame(makePlan(7,8))
  g.yaw=Math.PI/2
  g.glyph=1
  g.pitch=-.21
  assert.equal(useTool(g,1),'chalk')
  g.pitch=.18
  assert.equal(useTool(g,1),'chalk')
  assert.equal(g.marks.length,2)
  const first=g.marks[0], second=structuredClone(g.marks[1])
  assert.notEqual(first.hand,second.hand)
  g.pitch=-.21
  g.erasing=true
  assert.equal(useTool(g,1),'erase')
  g.erasing=false
  assert.deepEqual(g.marks,[second])
  assert.equal(useTool(g,1),'chalk')
  assert.notEqual(g.marks[1].hand,first.hand)
  assert.equal(g.smudges.length,0)
  g.glyph=2
  assert.equal(useTool(g,1),'chalk')
  assert.equal(g.marks.length,2)
  assert.deepEqual(g.marks[0],second)
  g.pitch=-1.25
  assert.equal(useTool(g,1),'no-wall')
  g.pitch=0
  g.yaw=Math.PI
  assert.equal(useTool(g,1),'no-wall','cannot mark the brass relief')
  g.z=3.36
  g.yaw=-Math.PI/2
  assert.equal(useTool(g,1),'no-wall','cannot mark the sconce')
})

test('Steps are solid under breadcrumbs. All four approaches lead to the sun terrace.',async()=>{
  const {elevation,ascent,threadHeight,FIRST_RISER,TREAD,RISE,RISERS,LANDING}=await import('../src/maze.ts')
  const near=(p,q)=>assert.ok(Math.abs(p-q)<.000001,p+' != '+q)
  for (const dir of [0,1,2,3]) {
    const seed=Array.from({length:90},(_,i)=>i).find(i=>makePlan(i,5).gate.dir===dir)
    const plan=makePlan(seed,5)
    const {gate}=plan
    assert.equal(gate.dir,dir)
    const g=newGame(plan)
    Object.assign(g,offset(gate,dir,-.48),{room:plan.finish,yaw:dir*Math.PI/2,pitch:-.63})
    for(let d=0;d<LANDING;d+=.004) {
      const p=offset(gate,dir,d)
      const h=threadHeight(gate,p),surface=elevation(gate,p,false)
      assert.ok(h>=surface && h<=surface+RISE+.000001)
    }
    for(let i=0;i<RISERS;i++) {
      const d=FIRST_RISER+TREAD*(.5+i), center=offset(gate,dir,d)
      near(elevation(gate,center),RISE*(i+1))
      near(elevation(gate,center,false),RISE*(i+1))
      near(threadHeight(gate,offset(gate,dir,d-.123)),RISE*(i+1))
      near(elevation(gate,offset(gate,dir,d,2)),0)
      assert.equal(roomAt(plan,center),plan.finish)
      assert.equal(useTool(g,0),'bread')
      const thrown=g.drops.at(-1)
      const landing=ascent(gate,thrown)
      const flakes=crumbsFor(plan,thrown)
      assert.ok(flakes.length>30)
      for(const f of flakes) near(elevation(gate,f,false),elevation(gate,thrown,false))
      assert.ok(landing<=LANDING+.000001)
      near((landing-FIRST_RISER)%TREAD,TREAD*.5)
      Object.assign(g,center)
    }
    assert.equal(g.escaped,false)
    g.pitch=0
    assert.equal(useTool(g,1),'no-wall')
    assert.equal(useTool(g,2),'thread')
    step(g,moving)
    assert.equal(g.escaped,true)
    assert.equal(g.threading,false)
    assert.equal(useTool(g,0),'')
  }
})

test('Looking around never starts the clock.',async()=>{
  const {look}=await import('../src/game.ts')
  const plan=makePlan(7,8),g=newGame(plan)
  const idle={forward:0,right:0,fast:false}
  look(g,-Math.PI/2,2)
  for(let i=0;i<30;i++) step(g,idle)
  assert.equal(g.elapsed,0)
  assert.ok(g.pitch<Math.PI*.5)
  step(g,moving)
  assert.ok(g.elapsed>0)
})

test('Surface clicks aim independently of the view and blocked clicks consume nothing',()=>{
  const g=newGame(makePlan(964591,8))
  const view=[g.yaw,g.pitch]
  const ray={x:g.x,z:g.z,eye:1.58,dx:.6,dz:-.8,slope:-.79}
  for(const slope of [.9,-.1,-.32]) {
    if(slope>0) assert.equal(useTool(g,0,{...ray,slope}),'no-floor')
    assert.equal(useTool(g,2,{...ray,slope}),'no-floor')
  }
  assert.equal(g.actions,0)
  assert.equal(g.trails.length+g.drops.length,0)
  assert.equal(useTool(g,0,ray),'bread')
  assert.ok(length(g.drops[0],{x:1.2,z:6.77-1.6})<1e-6)
  assert.equal(useTool(g,1,{...ray,dx:1,dz:0,slope:.15}),'chalk')
  assert.ok(Math.abs(g.marks[0].y-(1.58+2.86*.15))<1e-6)
  assert.equal(useTool(g,2,ray),'thread')
  assert.ok(length(g.drops[0],g.trails[0][0])<1e-6)
  assert.ok(Math.abs(g.threadUsed-2)<1e-6)
  assert.equal(useTool(g,2,{...ray,dx:-.6}),'cut')
  assert.ok(length(g.trails[0].at(-1),{x:-1.2,z:6.77-1.6})<1e-6)
  assert.ok(Math.abs(g.cutLength-4)<1e-6)
  assert.equal(wind(g),false)
  checkSpool(g)
  assert.deepEqual([g.yaw,g.pitch],view)
})

test('A click lands on the actual visible stair tread',async()=>{
  const {EYE,FIRST_RISER,TREAD,RISE}=await import('../src/maze.ts')
  const g=newGame(makePlan(7,5)),gate=g.plan.gate
  Object.assign(g,offset(gate,gate.dir,-.6),{room:g.plan.finish})
  const depth=FIRST_RISER+2.31*TREAD
  const ray={x:g.x,z:g.z,eye:EYE,dx:DX[gate.dir],dz:DZ[gate.dir],slope:(RISE*3-EYE)/(depth+.6)}
  assert.equal(useTool(g,0,ray),'bread')
  assert.ok(length(g.drops[0],offset(gate,gate.dir,depth))<1e-6)
})

test('Chalk and rubbing attach to the actual stone of round and square supports',()=>{
  for(const [kind,z,yaw] of [['post',-2.4,.698],['column',4.97,Math.PI/2],['entrance',2,.69]]) {
    const g=newGame(makePlan(345515,5))
    Object.assign(g,{z,yaw})
    assert.equal(useTool(g,1),'chalk')
    const mark=g.marks[0]
    assert.equal(mark.pillar.kind,kind)
    g.time+=2
    g.erasing=true
    assert.equal(useTool(g,1),'erase')
    assert.equal(g.marks.length,0)
    assert.deepEqual(g.smudges,[{...mark,time:2}])
    g.erasing=false
    assert.equal(useTool(g,1),'chalk')
    assert.equal(g.smudges.length,0)
    assert.equal(g.marks[0].hand,1)
  }
})

test('The reveal crosses the terrace on all four bearings without changing the score',async()=>{
  const {seaView,REVEAL}=await import('../src/arrival.ts')
  for(const seed of [2,1,0,7]) {
    const g=newGame(makePlan(seed,5)), {gate}=g.plan
    Object.assign(g,offset(gate,gate.dir,4.88,.81),{yaw:-3.1,pitch:-.67,escaped:true})
    const frame=seaView(g,2,false)
    assert.ok(length(g,frame)<1e-6 && frame.yaw===g.yaw && frame.pitch===g.pitch)
    const reduced=seaView(g,2,true)
    for(let i=0;i<=REVEAL*60;i++){
      g.arrival=i/60
      const shot=seaView(g,2,false)
      const dx=shot.x-gate.x,dz=shot.z-gate.z
      assert.ok(Math.abs(dx*DZ[gate.dir]-dz*DX[gate.dir])<.83)
      assert.ok(Math.abs(shot.y-3)<.31)
    }
    assert.deepEqual(seaView(g,2,false),reduced)
    assert.equal(g.distance+g.elapsed,0)
  }
})

test('The stair light carries through the threshold and the fade precedes the menu',async()=>{
  const {exitLight,REVEAL}=await import('../src/arrival.ts')
  const {LANDING}=await import('../src/maze.ts')
  const g=newGame(makePlan(345515,5)), {gate}=g.plan
  Object.assign(g,gate)
  assert.deepEqual(exitLight(g,false),{approach:0,clarity:0,glare:0,fade:0})
  Object.assign(g,offset(gate,gate.dir,LANDING+.001))
  const threshold=exitLight(g,false)
  assert.equal(threshold.approach,1)
  g.escaped=true
  assert.deepEqual(exitLight(g,false),threshold)
  g.arrival=1.28
  assert.equal(exitLight(g,false).glare,1)
  assert.equal(exitLight(g,true).glare,0)
  assert.equal(exitLight(g,true).clarity,1)
  g.arrival=5
  assert.deepEqual(exitLight(g,false),{approach:1,clarity:1,glare:0,fade:0})
  g.arrival=REVEAL-.7
  assert.ok(exitLight(g,false).fade>0 && exitLight(g,false).fade<1)
  g.arrival=REVEAL-.1
  assert.equal(exitLight(g,false).fade,1)
  g.arrival=REVEAL
  assert.equal(exitLight(g,true).fade,1)
})

test('Carrying the lantern leaves a live thread and the other tools untouched',()=>{
  const g=newGame(makePlan(7,8))
  useTool(g,2)
  for(let i=0;i<36;i++) step(g,moving)
  const used=g.threadUsed, count=g.actions
  assert.ok(used>0)
  useTool(g,3)
  useTool(g)
  assert.equal(g.tool,3)
  assert.ok(g.threading && !g.cutLength)
  assert.equal(g.threadUsed,used)
  assert.equal(g.drops.length+g.marks.length,0)
  assert.equal(g.actions,count)
  for(let i=0;i<10;i++) step(g,moving)
  assert.ok(g.threadUsed>used)
})

test('Stores break within reach, free the way and pay into the purse. Chests open by hand.',async()=>{
  const {strike,prizeAt,breakable}=await import('../src/treasure.ts')
  const still={forward:0,right:0,fast:false}
  const totals={chests:0,coins:0,empty:0,broken:0}
  for(let seed=1;seed<=12;seed++) {
    const plan=makePlan(seed,10), g=newGame(plan,seed*31)
    for(const piece of plan.pieces.filter(breakable)) {
      if(piece.room===plan.entry) continue
      const room=plan.rooms[piece.room], d=length(piece,room), k=1.25/d
      Object.assign(g,{room:room.id,x:piece.x+(room.x-piece.x)*k,z:piece.z+(room.z-piece.z)*k,vx:0,vz:0})
      const ray={x:g.x,z:g.z,eye:1.58,dx:(piece.x-room.x)/d,dz:(piece.z-room.z)/d,slope:-.95}
      assert.equal(prizeAt(g,ray)?.piece,piece,piece.kind+' '+seed)
      assert.equal(prizeAt(g,{...ray,dx:-ray.dx,dz:-ray.dz})?.piece===piece,false)
      const coins=g.coins.length, result=strike(g,ray)
      assert.ok(['smash','splinter','found'].includes(result))
      assert.ok(!g.solids.some(b=>b.owner===piece) && plan.solids.some(b=>b.owner===piece))
      assert.ok(g.nearby.every(row=>row.every(b=>b.owner!==piece)))
      totals.broken++
      if(result==='found') {
        totals.chests++
        assert.equal(strike(g,ray),'','a chest must rise before it opens')
        for(let i=0;i<90;i++) step(g,still)
        const gold=g.gold+g.coins.filter(c=>c.taken>=0).reduce((a,c)=>a+c.value,0)
        assert.equal(strike(g,ray),'chest')
        assert.equal(strike(g,ray),'')
        for(let i=0;i<360;i++) step(g,still)
        assert.equal(g.gold-gold,g.chests.at(-1).gold)
      } else if(g.coins.length>coins) totals.coins++
      else totals.empty++
      for(const c of g.coins) assert.ok(g.solids.every(b=>['chest','torch'].includes(b.owner.kind) || Math.abs(c.x-b.x)>=b.hx || Math.abs(c.z-b.z)>=b.hz),'coin inside stone')
    }
  }
  assert.ok(totals.chests/totals.broken>.04 && totals.chests/totals.broken<.16,JSON.stringify(totals))
  assert.ok(totals.coins>totals.broken*.3 && totals.empty>totals.broken*.3,JSON.stringify(totals))
  console.log(totals)
})

test('Bread and chalk reach whatever is in sight, never through stone',()=>{
  const rng=random(91), count={bread:0,chalk:0,far:0,low:0,wall:0}
  for(let seed=1;seed<=8;seed++) {
    const plan=makePlan(seed,10)
    for(let k=0;k<120;k++) {
      const room=plan.rooms[Math.floor(rng()*plan.rooms.length)]
      if(room.id===plan.entry) continue
      const g=newGame(plan), a=rng()*Math.PI*2, dx=Math.sin(a), dz=-Math.cos(a)
      Object.assign(g,{room:room.id,x:room.x,z:room.z})
      const ray={x:g.x,z:g.z,eye:1.58,dx,dz}
      const clear=p=>{
        const d=length(ray,p)
        return d<=12.01 && g.solids.every(b=>b.height<2.6 || rayBox(ray,1/dx,1/dz,b)>d-.01 || !['wall','post'].includes(b.owner.kind))
      }
      count.low++
      if(useTool(g,0,{...ray,slope:-.14-rng()*.5})==='bread') {
        count.bread++
        const p=g.drops[0]
        assert.ok(clear(p),'bread through stone '+seed)
        assert.ok(g.solids.every(b=>Math.abs(p.x-b.x)>=b.hx || Math.abs(p.z-b.z)>=b.hz),'bread inside stone')
        if(length(ray,p)>5.3) count.far++
      }
      count.wall++
      if(useTool(g,1,{...ray,slope:(rng()-.5)*.3})==='chalk') {
        count.chalk++
        const m=g.marks[0]
        assert.ok(m.y>=.6 && m.y<=2.56)
        assert.ok(length(ray,m)<12.5)
        if(m.pillar) continue
        const w=g.solids.find(b=>b.owner.kind==='wall' && Math.abs(m.x-b.x)<=b.hx+.02 && Math.abs(m.z-b.z)<=b.hz+.02)
        assert.ok(w,'chalk off the wall')
      }
    }
  }
  console.log(count)
  assert.ok(count.bread>count.low*.95,JSON.stringify(count))
  assert.ok(count.far>40 && count.chalk>count.wall*.5,JSON.stringify(count))
})

test('Bread on the floor where a jar stood leaves crumbs, and old crumbs never move',()=>{
  const plan=makePlan(7,16), g=newGame(plan)
  const jar=plan.pieces.find(p=>p.kind==='pithos')
  const room=plan.rooms[jar.room]
  Object.assign(g,{room:room.id,x:room.x,z:room.z})
  const d=length(room,jar), dx=(jar.x-room.x)/d, dz=(jar.z-room.z)/d
  assert.equal(useTool(g,0,{x:g.x,z:g.z,eye:1.58,dx,dz,slope:-1.58/d}),'bread')
  const before=crumbsFor(plan,g.drops[0])
  assert.ok(before.length>20)
  const at=Math.max(0,d-1.6)
  g.time=1
  assert.ok(strike(g,{x:g.x+dx*at,z:g.z+dz*at,eye:1.58,dx,dz,slope:-1/(d-at)}))
  assert.deepEqual(crumbsFor(plan,g.drops[0]),before)
  g.chests.length=0
  g.solids=g.solids.filter(b=>b.owner.kind!=='chest')
  g.nearby=g.nearby.map(row=>row.filter(b=>b.owner.kind!=='chest'))
  assert.equal(useTool(g,0,{x:g.x,z:g.z,eye:1.58,dx,dz,slope:-1.58/d}),'bread')
  const drop=g.drops.at(-1)
  assert.ok(length(drop,jar)<.05)
  assert.ok(crumbsFor(plan,drop).length>40)
})

test('The film path walks through maze 16-7 without touching anything',()=>{
  const g=newGame(makePlan(7,16),7)
  const window={test:{g,useTool,pose(){},optics:{draw(){}},renderer:{}}}
  new Function('window',readFileSync(new URL('../tools/tour.js',import.meta.url),'utf8'))(window)
  window.exposeFrame(1799,false)
  assert.equal(g.marks.length,1)
  assert.equal(g.drops.length,1)
})

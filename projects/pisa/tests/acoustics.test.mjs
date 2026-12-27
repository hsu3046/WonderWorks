// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readdirSync,readFileSync} from 'node:fs'
import {Trial,objects,heights,gravities,speeds} from '../src/physics.ts'
import {takes,files,soundFrame,impact} from '../src/acoustics.ts'
import {createSound} from '../runtime/sound.ts'
const ear=()=>({pan:0,gain:1})
const run=(id,options={})=>{
  const trial=new Trial()
  trial.configure({bodies:[objects.find(body=>body.id===id)],...options})
  return trial
}
function at(trial,t,dt=.0001){
  trial.seek(t)
  return soundFrame(trial,trial.time-dt,ear)
}

test('Each contact has its own material, and the embedded 48 kHz PCM bank matches the score',()=>{
  const dir=new URL('../public/sound/',import.meta.url)
  assert.deepEqual(readdirSync(dir).filter(n=>n.endsWith('.wav')).sort(),files.map(n=>n+'.wav').sort())
  for(const name of files){
    const bytes=readFileSync(new URL(name+'.wav',dir))
    assert.equal(bytes.toString('ascii',0,4),'RIFF')
    assert.equal(bytes.readUInt16LE(20),1)
    assert.equal(bytes.readUInt16LE(22),1)
    assert.equal(bytes.readUInt32LE(24),48000)
    assert.equal(bytes.readUInt16LE(34),16)
    const base=bytes.indexOf('data',36)
    assert.ok(base>=36)
    const count=bytes.readUInt32LE(base+4)/2
    const samples=new Int16Array(bytes.buffer,bytes.byteOffset+base+8,count)
    const max=input=>input.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
    const peak=max(samples)
    assert.ok(peak>1200&&peak<30000,name)
    if(name==='roll'){
      assert.equal(count,Math.round(1.16*48000))
      assert.ok(Math.abs(samples[0]-samples.at(-1))<1500)
    }else{
      assert.ok(Math.abs(samples[0])<120&&Math.abs(samples.at(-1))<120,name)
      if(name!=='rush')assert.ok(max(samples.subarray(0,240))>peak*.04,name+' starts within 5 ms')
    }
  }
  const main=objects.map(body=>{
    const t=run(body.id,{air:true}),[cue]=at(t,t.run.first).cues
    assert.ok(takes[cue.voice].length>=2)
    return cue.voice
  })
  assert.deepEqual(main,['iron','oak','plume','rubber','felt','plastic','sheet','stone'])
})

test('Mass, impact speed and restitution change the mix independently',()=>{
  const track=run('steel').run.tracks[0],hit=track.motion.contacts[0]
  const normal=impact(track.body,hit)
  assert.equal(normal.impulse,track.damage.impulse)
  assert.ok(Math.abs(normal.lost-track.damage.lost)<1e-8)
  assert.ok(impact({...track.body,kg:track.body.kg/5},hit).level<normal.level)
  assert.ok(impact(track.body,{...hit,speed:hit.speed*.6}).level<normal.level)
  const levels=['marble','steel','wood','basketball','tennis','ping'].map(id=>{
    const trial=run(id,{air:true})
    return at(trial,trial.run.first).cues[0].level
  })
  assert.deepEqual(levels,[...levels].sort((a,b)=>b-a))
  assert.ok(impact(track.body,{...hit,out:0}).lost>normal.lost)
})

test('For all 320 configurations first fractures make cracks in air and rebounds get softer',()=>{
  for(const body of objects)for(const height of heights)for(const {g} of gravities)for(const air of [false,true]){
    const t=run(body.id,{height,g,air}),track=t.run.tracks[0]
    let prev=Infinity
    for(const hit of track.motion.contacts){
      const {cues}=at(t,hit.time)
      assert.equal(cues.filter(c=>c.voice==='snap').length,Number(air&&track.damage?.time===hit.time))
      for(const cue of cues)assert.equal(cue.voice==='floor',!air)
      if(cues.length){
        assert.ok(cues[0].level<=prev+1e-7,body.id)
        prev=cues[0].level
        for(const cue of cues)assert.ok(cue.speed>0&&cue.level>0&&cue.level<1.15&&cue.pan===0)
      }
      assert.deepEqual(soundFrame(t,hit.time,ear).cues,[])
      assert.deepEqual(soundFrame(t,hit.time+1,ear).cues,[])
    }
    const end=track.motion.contacts.at(-1)
    if(end.release>track.duration){
      assert.equal(at(t,track.motion.contacts[0].apex).roll,0)
      assert.equal(at(t,(track.motion.stop+end.release)*.5).roll>0,air)
    }
    assert.equal(at(t,t.run.stop).roll,0)
  }
})

test('Fast and slow playback retain the first impact. Repeated timestamps never retrigger it',()=>{
  for(const speed of speeds){
    const t=run('steel',{air:true,bodies:[objects[0],objects[1],objects[7]]})
    t.speed=speed
    t.toggle()
    const cues=[]
    let index=0
    while(t.playing){
      const from=t.time
      t.advance(++index%21===0 ? 0.215:1/60)
      cues.push(...soundFrame(t,from,i=>({gain:.72,pan:i*.45-.45})).cues)
      assert.equal(soundFrame(t,t.time,ear).cues.length,0)
    }
    assert.equal(cues.filter(c=>c.voice==='latch').length,1)
    assert.deepEqual(cues.filter(c=>c.voice==='snap').map(c=>c.pan).sort((a,b)=>a-b),[-.45,.45])
  }
})

test('A single rush leads a fast group in air. No wind or flutter in a vacuum',()=>{
  for(const air of [false,true]){
    const t=run('steel',{bodies:[objects[0],objects[1],objects[2],objects[7]],air})
    let wind=false,flutter=false,rushes=0
    t.toggle()
    while(t.playing){
      const from=t.time
      t.advance(1/60)
      const f=soundFrame(t,from,ear)
      wind||=f.flow>0
      flutter||=t.time<t.run.duration&&f.cues.some(c=>c.voice==='plume')
      rushes+=f.cues.filter(c=>c.voice==='rush').length
    }
    assert.equal(wind,air);assert.equal(flutter,air)
    assert.equal(rushes,air?1:0)
  }
})

test('Vacuum keeps the mechanical impact and converts simultaneous shocks to one dry pickup',()=>{
  const vacuum=run('steel'),air=run('steel',{air:true})
  const stone=t=>t.run.tracks[0].damage
  assert.ok(stone(vacuum).impulse>stone(air).impulse)
  assert.ok(stone(vacuum).radius>=stone(air).radius)
  const levels=['marble','steel','wood','basketball','tennis','ping','paper','feather'].map(id=>{
    const t=run(id)
    const f=at(t,t.run.first)
    return f.cues[0]?.level??0
  })
  assert.ok(levels.slice(0,5).every((level,i)=>level>levels[i+1]))
  assert.deepEqual(levels.slice(5),[0,0,0])
  for(const speed of speeds){
    const t=new Trial()
    t.speed=speed
    t.toggle()
    const hits=[]
    while(t.playing){
      const from=t.time
      t.advance(.12)
      const f=soundFrame(t,from,()=>assert.fail('No airborne listener in vacuum'))
      assert.equal(f.accent,false)
      assert.equal(f.flow+f.roll,0)
      assert.ok(f.cues.length<=1)
      if(t.time<t.run.first)assert.deepEqual(f.cues,[])
      for(const cue of f.cues){
        assert.equal(cue.voice,'floor')
        assert.equal(cue.pan,0)
        hits.push(cue)
      }
    }
    assert.ok(hits[0].level>levels[1]&&hits[0].level<levels[0])
  }
})

test('Default-on is opt-in and lazy. Turning effects off before unlock keeps them silent',()=>{
  const host=new EventTarget()
  globalThis.window=globalThis.document=host
  try{
    for(const defaultOn of [false,true]){
      const button=new EventTarget()
      const attrs=new Map()
      button.setAttribute=(k,v)=>attrs.set(k,v)
      const sound=createSound(button,()=>assert.fail('should not start'),defaultOn?{defaultOn}:undefined)
      assert.equal(attrs.get('aria-pressed'),String(defaultOn))
      sound.update(true,()=>assert.fail('should not read before a gesture'))
      if(defaultOn)button.dispatchEvent(new Event('click'))
      sound.unlock()
      assert.equal(attrs.get('aria-pressed'),'false')
      assert.equal(button.title,undefined)
    }
  }finally{
    delete globalThis.window
    delete globalThis.document
  }
})

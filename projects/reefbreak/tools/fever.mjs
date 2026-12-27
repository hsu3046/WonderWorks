// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Replay the same tide with real keys and touch events in WebGL.
import {browser,open,path} from './shot.mjs'
import assert from 'node:assert/strict'
const run=await browser()
const errors=[]
try{
  for(const touch of [false,true]){
    const page=await open(run,'?manual&seed=13',touch?390:1440,touch?844:900,touch)
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(['error','warn'].includes(m.type()))errors.push(m.text().slice(0,270))})
    const shot=async name=>page.screenshot({path:path('fever-'+(touch?'phone-':'')+name+'.png')})
    const tick=async ticks=>page.evaluate(n=>{for(;n>0;n-=4)sim.measure(Math.min(n,4))},ticks)
    const read=()=>page.evaluate(()=>({
      count:sim.b.fever.count,charge:sim.b.fever.charge,power:sim.b.fever.power,
      time:sim.b.time,left:sim.b.fever.remaining,view:sim.camera.fov,
      move:sim.b.event,status:document.getElementById('status').textContent,
      speed:Math.round(sim.b.speed*3.6),label:document.getElementById('chargeLabel').textContent,
      jump:document.getElementById('jump').textContent,points:sim.b.eventPoints,
      hidden:document.getElementById('rush').hidden,
    }))
    const press=key=>touch?page.tap(key==='Space'?'#jump':'#pause'):page.keyboard.press(key)
    const initial=await read()
    assert.equal(initial.count,0)
    assert.equal(initial.power,0)
    await shot('sunset')
    if(touch)await page.tap('#start')
    else await page.keyboard.press('Enter')
    await tick(64)
    assert.equal((await read()).label,'BIG WAVE')
    await shot('wave')
    await tick(156)
    const live=await read()
    assert.equal(live.label,'FEVER')
    assert.ok(live.power>.99&&live.speed>41)
    await shot('live')
    await press('KeyP')
    await tick(28)
    assert.deepEqual(await read(),live)
    await page.click('#helpPaused')
    await shot('guide')
    await page.click('#closeGuide')
    await page.click('#resume')
    // The Sunset launch is now under a pitching arch. Use the open
    // shoulder after it passes for the 360 / grab / flip matrix.
    await tick(230)
    await press('Space')
    await tick(22)
    assert.equal((await read()).jump,'플립')
    await shot('takeoff')
    await press('Space')
    await tick(39)
    await shot('backflip')
    assert.equal((await read()).status,'백플립')
    await tick(124)
    const landed=await read()
    assert.equal(landed.move,'백플립')
    assert.ok(landed.points>860)
    await shot('landed')
    if(touch){
      for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[360,800]]){
        await page.setViewport({width,height,deviceScaleFactor:1,hasTouch:true,isMobile:true})
        await tick(2)
        await shot(width)
        const overlap=await page.evaluate(()=>{
          const a=document.querySelector('#rush').getBoundingClientRect()
          const b=document.querySelector('#points').getBoundingClientRect()
          return a.top<b.bottom||a.right>innerWidth*.5||a.left<0
        })
        assert.equal(overlap,false,width+'px')
      }
    }
    console.log(touch?'touch':'keyboard',live.speed,landed.move,landed.points,landed.speed)
    await page.keyboard.down('ArrowDown')
    await tick(290)
    // Seed 13 has two consecutive outside peaks. The timer must run
    // out, display BIG WAVE again and refill on the next wave only.
    const between=await read()
    assert.equal(between.left,0)
    assert.equal(between.label,'BIG WAVE')
    assert.ok(between.charge>0&&between.charge<1)
    await tick(80)
    assert.equal((await read()).count,2)
    await page.keyboard.up('ArrowDown')
    if(!touch){
      for(const [mode,name] of [['rodeo','로데오 플립'],['super','슈퍼맨'],['spin','슈퍼맨 360°'],['tail','테일 그랩']]){
        const extension=mode==='super'||mode==='spin'
        const turn=mode==='spin'||mode==='rodeo'
        const key=page.keyboard
        await key.press('KeyR')
        assert.equal((await read()).count,0)
        await tick(414)
        if(extension)await key.down('ArrowUp')
        await tick(34)
        if(turn)await key.down('ArrowLeft')
        await tick(2)
        await key.press('Space')
        await tick(12)
        if(extension)await key.up('ArrowUp')
        await tick(10)
        if(mode==='rodeo')await key.press('Space')
        if(turn)await key.up('ArrowLeft')
        for(let f=0;f<8;f++){
          await tick(14)
          // The open Sunset takeoff peaks at tick 69. Reach for the
          // tail on descent and check before the landing release begins.
          if(f===3&&mode==='tail')await key.press('Space')
          await shot(mode+f)
          if(f===2&&extension||f===5&&mode==='tail'){
            const [left,right,heel,toe]=await page.evaluate(()=>{
              const {bones}=sim.surfer
              return ['hand_l','hand_r','foot_l','foot_r'].map(k=>bones[k].position.toArray())
            })
            assert.ok(left[1]<.135&&left[0]<-.18)
            if(extension){
              assert.ok(right[0]>.2&&right[1]<.12&&heel[2]>1.28&&toe[2]>1.28)
            }else assert.ok(left[2]>.65&&Math.abs(heel[2]-.446)<.001)
            console.log(mode,'wrist and ankle positions', [left,right,heel,toe].map(p=>p.map(x=>x.toFixed(2)).join(',')))
          }
        }
        await tick(54)
        const state=await read()
        console.log(mode,state.move,state.points)
        assert.equal(state.move,name)
      }
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
      await page.keyboard.press('KeyR')
      await tick(220)
      const reduced=await read()
      assert.ok(reduced.view<live.view-5&&reduced.power>.9)
      await shot('reduced')
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS · default, charge, acceleration, pause, flips, grabs, reduced motion, touch and rotation')
}finally{await run.close()}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run the live coaching clock and issue the indicated keys or real taps.
// Only the approach to the shoulder is fast-forwarded between attempts.
import assert from 'node:assert/strict'
import {browser,open,path} from './shot.mjs'
import {course} from '../src/coach.ts'

const run=await browser()
const errors=[]
try{
  for(const touch of [false,true]){
    const page=await open(run,'?manual&seed=13',touch?390:1360,touch?844:830,touch)
    const key=page.keyboard
    const cdp=await page.createCDPSession()
    const tag=touch?'mobile':'keys'
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,140))})
    const shot=name=>page.screenshot({path:path('lesson-'+tag+'-'+name+'.png')})
    const tap=()=>touch?page.tap('#jump'):key.press('Space')
    const tick=n=>page.evaluate(n=>{for(;n>0;n-=15)sim.measure(Math.min(n,15))},n)
    const play=n=>page.evaluate(n=>{for(let i=0;i<n;i++)sim.realtime(1/30)},n)
    const state=()=>page.evaluate(()=>{
      const el=id=>document.getElementById(id)
      const card=el('lesson'),r=card.getBoundingClientRect()
      const overlaps=other=>{
        const box=el(other).getBoundingClientRect()
        return box.width>0&&box.height>0&&r.left<box.right&&r.right>box.left&&r.bottom>box.top&&r.top<box.bottom
      }
      return {name:el('lessonName').innerText,action:card.hidden?'':card.dataset.action,keys:el('lessonKeys').innerText,
        success:el('lessonCount').innerText,button:el('jump').innerText,time:sim.b.time,event:sim.b.event,
        inside:sim.b.inside,barrel:sim.b.barrel,alert:el('danger').hidden?'':el('warning').innerText,
        fits:card.scrollWidth<=card.clientWidth+1&&r.left>=0&&r.right<=innerWidth&&r.bottom<innerHeight*.36&&
          !['points','timer','view','rush','jump','stunt','danger','stance'].some(overlaps),
        flight:sim.b.airtime,landings:sim.b.landings,falls:sim.b.falls}
    })
    const press=async(action,code,hold=false)=>{
      if(!touch){if(hold)await key.down(code);else await key.press(code);return}
      const selector='[data-input='+action+']'
      if(!hold){await page.tap(selector);return}
      const point=await page.$eval(selector,node=>{
        const r=node.getBoundingClientRect()
        return {x:r.x+r.width/2,y:r.y+r.height/2,id:2}
      })
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
    }
    const release=()=>touch?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):key.up('KeyS')
    if(touch)await page.tap('#start')
    else await key.press('Enter')
    await tick(70)
    const approach=await state()
    assert.ok(approach.inside&&approach.alert.includes(touch?'숙이기':'↓'))
    await shot('entry')
    await press('tuck','KeyS',true)
    await tick(170)
    assert.ok((await state()).barrel>1.1)
    await shot('tube')
    await tick(156)
    await release()
    await tick(54)
    for(const [i,goal] of course.entries()){
      if(i){
        await key.press('KeyR')
        await tick(450)
      }
      await tap()
      await play(12)
      let cue=await state()
      assert.equal(cue.name,goal.name)
      assert.ok(cue.flight>0&&cue.flight<.35)
      assert.ok(cue.fits,JSON.stringify(cue))
      if(!i){
        assert.ok(cue.keys.includes(touch?'플립':'SPACE'))
        if(touch){
          for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[390,844]]){
            await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true})
            await page.evaluate(()=>sim.draw())
            assert.ok((await state()).fits,width+'px during ascent')
            await shot('size-'+width)
          }
        }
        // Pause while slowed. Neither the attempt nor the window expires.
        if(touch)await page.tap('#pause');else await key.press('KeyP')
        await play(22)
        assert.deepEqual(await state(),cue)
        await page.click('#resume')
      }
      let held=false
      for(let phase=0;phase<4&&cue.action&&cue.action!=='landed';phase++){
        assert.ok(cue.fits,JSON.stringify(cue))
        await shot(i+'-'+cue.action)
        if(cue.action==='wait'){
          await page.evaluate(()=>{for(let k=0;k<75&&document.getElementById('lesson').dataset.action==='wait';k++)sim.realtime(1/30)})
          await play(6)
        }else{
          if(cue.action==='turn')await press('left','KeyA')
          if(cue.action==='extend')await press('pump','KeyW')
          if(cue.action==='grab'){await press('tuck','KeyS',true);held=true}
          if(cue.action==='tail'||cue.action==='flip'){
            if(touch)assert.equal(cue.button,cue.action==='flip'?'플립':'그랩')
            await tap()
          }
          await play(6)
        }
        cue=await state()
      }
      await page.evaluate(()=>{for(let j=0;j<80&&!sim.b.landings;j++)sim.realtime(1/30)})
      if(held)await release()
      const result=await state()
      assert.equal(result.landings,1)
      assert.equal(result.falls,0)
      assert.equal(result.event,goal.name)
      assert.equal(result.action,'landed')
      assert.ok(result.fits)
      assert.equal(result.success,(i+1)+' / 9')
      if(i===0||i===8)await shot('landed-'+i)
      console.log('PASS',tag,goal.name,result.success)
    }
    await key.press('KeyR')
    await tick(450)
    await tap()
    await play(12)
    const complete=await state()
    assert.equal(complete.action,'')
    assert.ok(complete.flight>.37)
    await page.reload({waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.documentElement.dataset.ready)
    await page.click('#guide')
    await page.click('#coach')
    await page.click('#closeGuide')
    await page.click('#start')
    await tick(450)
    await tap()
    await play(12)
    const off=await state()
    assert.equal(off.action,'')
    assert.ok(off.flight>.37)
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS · real taps, key presses, pause, 9/9, full-speed play and opt-out')
}finally{await run.close()}

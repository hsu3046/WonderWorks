// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {run} from './session.mjs'

await run(async({page,browser,errors,open,idle,file})=>{
  const report={browser:await browser.version(),checks:[],errors}
  const pass=name=>{console.log('PASS',name);report.checks.push(name)}
  const state=()=>page.evaluate(()=>{
    const w=window.testScene,r=w.rig,s=r.street,c=r.current
    return {...document.body.dataset,position:c.position.toArray(),aim:c.quaternion.toArray(),
      light:w.phaseIndex,lookingUp:s.lookingUp,moving:r.moving,playing:w.playing,held:s.keys.size,
      markers:document.querySelectorAll('.marker:not([hidden])').length,detail:w.target,peaks:w.peaks}
  })
  const key=async k=>{await page.keyboard.press(k);await idle()}
  const click=async s=>{await page.click(s);await idle()}
  const meters=(a,b)=>Math.hypot(...a.position.map((v,i)=>v-b.position[i]))
  const drag=async(dx,dy)=>{
    await page.mouse.move(610,396)
    await page.mouse.down();await page.mouse.move(610+dx,396+dy,{steps:5})
    await page.mouse.up();await idle()
  }
  const reduced=value=>page.emulateMediaFeatures([{name:'prefers-reduced-motion',value}])
  await page.setViewport({width:1280,height:800})
  await open()
  const base=await state()
  assert.equal(base.view,'perspective')
  assert.equal(base.models.split(',').length,20)
  assert.equal(base.markers,0)
  await click('#street')
  const start=await state()
  assert.equal(start.view,'street')
  assert.equal(start.street,'lotte')
  assert.equal(start.markers,0)
  assert.ok(await page.$eval('#featured',e=>e.hidden))
  assert.match(await page.$eval('#scene-no',e=>e.textContent),/1\.65 m/)
  pass('20 models on entry, separate street camera, model labels hidden')
  await page.click('#gaze')
  await page.waitForFunction(()=>window.testScene.rig.street.moving)
  await idle()
  const top=await state()
  assert.deepEqual(start.position,top.position)
  assert.notDeepEqual(start.aim,top.aim)
  assert.ok(top.lookingUp&&!top.moving)
  await drag(70,-120)
  const turned=await state()
  assert.deepEqual(turned.position,start.position)
  assert.notDeepEqual(turned.aim,top.aim)
  assert.ok(!turned.lookingUp)
  assert.equal(await page.$eval('#gaze-label',el=>el.textContent),'꼭대기')
  await key('t');assert.deepEqual((await state()).position,start.position)
  await key('t');assert.equal((await state()).lookingUp,false)
  pass('gaze, free drag and recenter keep the same eye position')
  await key('r')
  assert.deepEqual((await state()).position,start.position)
  await page.mouse.move(600,380);await page.mouse.wheel({deltaY:-180});await idle()
  const wheel=await state()
  assert.ok(meters(wheel,start)>3&&wheel.position[2]<start.position[2])
  await click('#farther')
  assert.ok((await state()).position[2]>wheel.position[2])
  await click('#home')
  await page.keyboard.down('Shift');await drag(76,0);await page.keyboard.up('Shift')
  const shifted=await state()
  assert.ok(meters(start,shifted)>5)
  assert.deepEqual(start.aim,shifted.aim)
  await key('r');await page.keyboard.down('w')
  await page.waitForFunction(z=>window.testScene.rig.current.position.z<z-1.4,{},start.position[2])
  await page.keyboard.up('w');await idle()
  const walked=await state()
  assert.ok(!walked.held&&meters(walked,start)>1.4)
  await page.keyboard.down('d')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await idle();assert.equal((await state()).held,0);await page.keyboard.up('d')
  await key('Escape')
  assert.deepEqual((await state()).position,base.position)
  assert.deepEqual((await state()).aim,base.aim)
  pass('wheel, step buttons, Shift-drag, held keys, blur, reset and exact orbit return')
  await key('g')
  await page.keyboard.down('a')
  await page.click('#scenes')
  await page.waitForFunction(()=>document.querySelector('#shelf').open&&window.testScene.freeze)
  assert.equal((await state()).held,0)
  await page.keyboard.up('a')
  await page.click('[data-model="skytree"]')
  await page.waitForFunction(()=>!window.testScene.freeze)
  await idle()
  assert.equal((await state()).street,'skytree')
  await click('#previous')
  assert.equal((await state()).street,'shanghai')
  await key(']')
  assert.equal((await state()).street,'skytree')
  await key('h');await key('Escape');assert.equal((await state()).street,'skytree')
  await page.click('[data-phase="2"]')
  await page.waitForFunction(()=>window.testScene.dissolve.moving)
  await page.keyboard.press('t')
  await idle()
  const dark=await state()
  assert.ok(dark.lookingUp&&dark.light===2)
  await key('s')
  assert.equal(await page.evaluate(()=>window.testScene.constellations),false)
  await page.keyboard.down('Shift');await key('S');await page.keyboard.up('Shift')
  assert.equal(await page.evaluate(()=>window.testScene.constellations),true)
  pass('site list, stop stepping, hidden HUD, moving night fade and separate star shortcut')
  await reduced('reduce')
  await click('#compare')
  assert.equal((await state()).markers,20)
  await key('g')
  assert.equal((await state()).markers,0)
  await key('g')
  assert.equal((await state()).markers,20)
  await click('.marker[data-id="lotte"]')
  await click('[data-height="541"]')
  const focus=await state()
  assert.equal(focus.detail,541)
  await key('g');assert.equal((await state()).street,'lotte')
  await key('Escape')
  const back=await state()
  assert.equal(back.view,focus.view)
  assert.equal(back.focus,focus.focus)
  assert.equal(back.detail,focus.detail)
  assert.deepEqual(back.position,focus.position)
  await page.evaluate(async()=>{
    const w=window.testScene
    await w.select(['lotte','skytree'],2)
    w.compareTips()
  })
  await idle();assert.ok((await state()).peaks)
  await key('g');await key('g');assert.ok((await state()).peaks)
  await page.evaluate(async()=>{
    const w=window.testScene
    w.toggleStreet()
    await w.select(['liberty'])
  })
  await idle();assert.equal((await state()).street,'liberty')
  assert.ok(await page.$eval('#next',e=>e.hidden))
  await key('Escape');assert.equal((await state()).focus,'liberty')
  pass('comparison, named detail, paired tips and a single-site selection all restore correctly')
  await open('?view=street&focus=eiffel&light=0');await idle()
  assert.equal((await state()).street,'eiffel')
  // Independent vertical ray against the actual mesh. A copy of the terrain
  // interpolation formula would also pass if both contained the same bug.
  const geometry=await page.evaluate(()=>{
    const w=window.testScene,r=w.rig,s=r.street,ray=r.ray
    let seed=124933
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    const sites=[],wrong=[],count=240
    let maxY=0,rays=0,minClearance=Infinity
    const checkFloor=()=>{
      const p=s.camera.position
      ray.ray.origin.set(p.x,p.y+5,p.z)
      ray.ray.direction.set(0,-1,0)
      const hit=ray.intersectObject(w.desert.ground,false)[0]
      if(!hit)throw Error('No sand under '+s.stop.meta.id)
      const dy=p.y-hit.point.y
      maxY=Math.max(maxY,Math.abs(dy-1.65))
      rays++
      return dy
    }
    const clearance=()=>{
      const {x,z}=s.camera.position
      for(const b of w.visible){
        const sep=Math.max(Math.abs(x-b.origin.value)-b.size.x*.5,Math.abs(z)-b.size.z*.5)
        minClearance=Math.min(sep,minClearance)
        if(sep<2.24999)wrong.push([s.stop.meta.id,b.meta.id,x,z,sep])
      }
    }
    for(const m of w.visible){
      s.start(w.visible,m)
      const dy=checkFloor(),p=s.camera.position.toArray()
      clearance()
      s.aim();s.advance(.05,false)
      const pt=r.point(m.origin.value+m.tip.x,m.tip.y,m.tip.z)
      const tipX=pt.x/w.width,tipY=pt.y/w.height
      if(pt.behind||Math.abs(tipX-.5)>1e-5||tipY<=.15||tipY>=.43)wrong.push([m.meta.id,'tip',pt])
      if(s.camera.position.toArray().some((v,i)=>v!==p[i]))wrong.push([m.meta.id,'camera drift'])
      sites.push({id:m.meta.id,eyeAboveGround:dy,tipX,tipY,position:p})
      s.reset()
      for(let i=0;i<count;i++){
        if(i>=8)s.look((random()-.5)*740,(random()-.5)*352,false)
        s.move(i>=8?(random()-.5)*147:0,i>=8?(random()-.5)*141:72)
        s.advance(1/30,false)
        clearance()
        if(i===10||i===127||i===count-1)checkFloor()
      }
    }
    s.start(w.visible,w.visible.find(m=>m.meta.id==='empire'))
    w.ui.change();w.wake()
    return {sites,wrong:wrong.slice(0,5),steps:count*sites.length,maxHeightErrorMetres:maxY,groundRays:rays,minClearance}
  })
  report.geometry=geometry
  writeFileSync(file('geometry.json'),JSON.stringify(geometry,null,2))
  assert.deepEqual(geometry.wrong,[])
  assert.equal(geometry.sites.length,20)
  assert.ok(geometry.maxHeightErrorMetres<.000001&&geometry.minClearance>=2.24999)
  pass('20 projected tips, 80 independent sand intersections and 4800 collision-checked steps')
  const sizes=[[1440,900],[1121,780],[1100,740],[1024,768],[896,740],[850,720],[768,1024],[672,740],[671,430],[666,410],[568,320],[620,540],[480,790],[410,830],[393,852],[376,710],[360,740],[320,568],[852,393]]
  const layout=[]
  for(const [width,height] of sizes){
    await page.setViewport({width,height})
    await idle()
    const b=await page.evaluate(()=>{
      const w=window.testScene
      const issues=[]
      const keys=['#scene-picker','#dock','#actions']
      const ids=['#street','#compare','#gaze','#select','#previous','#next','#scenes']
      const rect=s=>document.querySelector(s).getBoundingClientRect()
      for(const s of [...keys,...ids]){
        const r=rect(s)
        if(!r.width&&keys.includes(s))continue
        const x=r.left+r.width/2,y=r.top+r.height/2
        if(r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.width<3)issues.push([s,'outside',Math.round(r.left),Math.round(r.right)])
        if(!keys.includes(s)&&!document.elementFromPoint(x,y)?.closest(s))issues.push([s,'covered'])
      }
      let gap=1024
      const a=rect('#scene-picker'),d=rect('#dock')
      if(a.bottom>d.top&&a.top<d.bottom)gap=d.left-a.right
      if(gap<0)issues.push(['overlapping dock',gap])
      const text=document.querySelector('#gaze-label')
      if(!text.offsetWidth||text.offsetHeight>23)issues.push(['gaze',text.offsetWidth,text.offsetHeight])
      if(!w.rig.street.stop||document.querySelector('.marker:not([hidden])'))issues.push(['view mode'])
      return {width:innerWidth,height:innerHeight,gap:Math.round(gap),issues}
    })
    layout.push(b)
    if(b.issues.length||[320,393,1440,852].includes(width))await page.screenshot({path:file('layout-'+width+'.png')})
  }
  writeFileSync(file('layout.json'),JSON.stringify(layout,null,2))
  console.log('Layout issues',JSON.stringify(layout.filter(b=>b.issues.length)))
  report.layout=layout
  assert.deepEqual(layout.filter(b=>b.issues.length),[])
  pass('no covered, clipped or inaccessible dock controls at '+layout.length+' screen sizes')
  await page.setViewport({width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true})
  await open('?view=street&focus=skytree&light=2');await idle()
  const mobile=await state()
  assert.equal(mobile.street,'skytree');assert.equal(mobile.light,2)
  await page.tap('#gaze');await idle()
  assert.ok((await state()).lookingUp)
  await page.screenshot({path:file('mobile-top.png')})
  await page.tap('#home-compact');await idle()
  assert.deepEqual((await state()).position,mobile.position)
  const cdp=await page.createCDPSession()
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))})
  await touch('touchStart',[[140,370],[250,370]])
  for(let k=1;k<=4;k++)await touch('touchMove',[[140-7*k,370],[250+7*k,370]])
  await touch('touchEnd',[[112,370]])
  await idle()
  const pinched=await state()
  assert.ok(meters(pinched,mobile)>5&&pinched.position[2]<mobile.position[2])
  await touch('touchMove',[[150,419]])
  await touch('touchEnd',[]);await idle()
  assert.deepEqual((await state()).aim,pinched.aim)
  await touch('touchStart',[[218,390]]);await touch('touchMove',[[252,438]]);await touch('touchEnd',[])
  await idle()
  const dragMobile=await state()
  assert.notDeepEqual(dragMobile.aim,pinched.aim)
  assert.deepEqual(dragMobile.position,pinched.position)
  await page.setViewport({width:844,height:390,deviceScaleFactor:2,hasTouch:true,isMobile:true})
  await idle()
  const landscape=await state()
  assert.equal(landscape.street,mobile.street)
  assert.equal(landscape.position[2],pinched.position[2])
  await page.tap('#street');await idle()
  assert.equal((await state()).focus,'skytree')
  pass('touchscreen pinch, staggered release, single-finger look, rotation and direct entry')
  report.idle=await page.evaluate(async()=>{
    const w=window.testScene,frame=w.renderer.info.render.frame
    await new Promise(r=>setTimeout(r,460))
    return {renders:w.renderer.info.render.frame-frame,pending:w.pending}
  })
  assert.equal(report.idle.renders+report.idle.pending,0)
  assert.deepEqual(errors,[])
  pass('no idle draw loop or WebGL errors')
  writeFileSync(file('street.json'),JSON.stringify(report,null,2)+'\n')
})

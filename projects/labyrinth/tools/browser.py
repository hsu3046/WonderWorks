# SPDX-License-Identifier: GPL-3.0-only
"""Browser checks for the built game, served from a local static server.
For a standalone build supply --html instead. Only that one HTML response
is served from memory. Any network request then fails the test.
"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--html',type=Path)
parser.add_argument('--port',type=int,default=4179)
parser.add_argument('--only',choices=['desktop','touch','graphics','video'])
parser.add_argument('--binary',default='/usr/bin/chromium')
parser.add_argument('--screens',type=Path)
parser.add_argument('--recording-seconds',type=float,default=30,help='Expected duration of the embedded fallback clip')
args=parser.parse_args()
if args.screens: args.screens.mkdir(parents=True,exist_ok=True)

def play(pw,kind):
    touch=kind=='touch'
    graphics=kind=='graphics'
    video=kind=='video'
    flags=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
    browser=pw.chromium.launch(executable_path=args.binary,headless=True,
        args=flags+(['--disable-webgl'] if video else []))
    try:
        w,h=(390,844) if touch else (732,380) if graphics else (1100,752)
        ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=touch,
            is_mobile=touch,offline=bool(args.html),reduced_motion='reduce' if touch or graphics else 'no-preference')
        url=f'http://127.0.0.1:{args.port}/'
        if args.html:
            url+='Minos.html'
            ctx.route(url+"*",lambda r:r.fulfill(path=args.html.resolve(),content_type="text/html"))
        pg=ctx.new_page()
        pg.set_default_timeout(120000)
        errors=[]
        pg.add_init_script("""window.clips={ok:0,fail:0};
        const decode=AudioContext.prototype.decodeAudioData;
        AudioContext.prototype.decodeAudioData=function(...args){
          window.speaker=this
          const r=decode.apply(this,args); r.then(()=>clips.ok++).catch(()=>clips.fail++); return r
        };""")
        pg.on('pageerror',lambda e:errors.append(str(e)[:350]))
        pg.on('console',lambda m:errors.append(m.text[:350]) if m.type in ['warning','error'] and 'KHR_parallel_shader_compile' not in m.text else None)
        pg.on('requestfailed',lambda r:errors.append('request failed '+r.url[:125]))
        pg.on('request',lambda r:errors.append('unexpected '+r.url[:125]) if r.url.startswith('http') and not r.url.startswith(url) else None)
        ev,wait=pg.evaluate,pg.wait_for_function
        def shot(label):
            if args.screens: pg.screenshot(path=str(args.screens/(kind+'-'+label+'.png')))
        press=pg.keyboard.press
        tap=pg.tap if touch else pg.click
        def until(state):
            if state: wait('s=>test.ui.page()===s',arg=state)
            else: wait('!test.ui.page()')
        def fresh(seed,size):
            wait('([n,s])=>document.documentElement.dataset.ready==="live" && test.g.plan.seed===n && test.g.plan.size===s',arg=[seed,size])
            assert ev('test.g.tool===3 && test.world.lantern.value.w===1 && document.querySelector("#lantern").ariaPressed==="true"')
            assert ev('test.g.actions===0 && test.g.marks.length+test.g.drops.length+test.g.trails.length===0 && !test.g.escaped && !test.ui.page()')
        pg.goto(url+('?test&seed=7&gems' if graphics else '?test&manual&fast&seed=7'))
        wait('document.documentElement.dataset.ready')
        print(kind,ev('document.documentElement.dataset.ready'),errors)
        if video:
            assert ev('document.documentElement.dataset.ready')=='recording'
            ev('async()=>{const v=document.querySelector("video");await v.play()}')
            wait('document.querySelector("video").currentTime>.2')
            assert ev('()=>{let v=document.querySelector("video");return [v.videoWidth,v.videoHeight,v.duration,v.muted]}')==[1200,800,args.recording_seconds,True]
            ev('()=>{const v=document.querySelector("video");v.currentTime=v.duration-.5}')
            wait('document.querySelector("video").ended')
            shot('fallback')
            assert not errors,errors
            return
        fresh(7,16)
        assert ev('Array.from(document.images,im=>im.naturalWidth>0).every(Boolean)')
        assert ev('Array.from(document.fonts,f=>f.status).every(s=>s==="loaded")')
        assert not pg.locator('#hud .instructions,#hud .touch-notes,#tap-note').count()
        assert '마우스 드래그' in pg.text_content('#guide')
        assert not pg.locator('#tools button > span,#chalk-picker > span').count()
        assert pg.locator('#chalk-picker button').count()==5
        assert pg.get_attribute('#sound','aria-pressed')=='false'
        assert ev('Array.from(document.querySelectorAll("#tools button"),b=>[b.id,b.querySelector("kbd").textContent])')==[
            ['lantern','1'],['bread','2'],['chalk','3'],['thread','4'],['map','5']]
        shot('begin')
        if graphics:
            # A small desktop viewport has the same pixel dimensions in
            # all three modes. Changing MSAA still needs new attachments.
            assert ev('test.world.gems.value===1')
            press('p')
            until('paused')
            for i,mode in enumerate(['high','fast','auto']):
                pg.select_option('#quality',mode)
                ev('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
                info=ev('''()=>{
                  const {renderer}=test, gl=renderer.getContext()
                  return [renderer.domElement.width,renderer.domElement.height,gl.getError(),renderer.info.memory.textures]
                }''')
                assert info[:3]==[w,h,0] and not errors,(info,errors)
                if not i: initial=info[3]
                else: assert info[3]==initial,info
            print('Quality changes OK',info)
            press('p')
            until(None)
            # Bring the player to a wall and inscribe a mark through the
            # standard input. Test both live recovery and a loss during load.
            ev('()=>{test.g.yaw=Math.PI/2;test.g.glyph=1;test.input.act(1)}')
            wait('test.g.marks.length===1 && test.g.time-test.g.lastAction>1 && !test.world.inMotion.value')
            shot('before-loss')
            if ev('!!test.renderer.getContext().getExtension("WEBGL_lose_context")'):
                ev('''()=>{
                  window.restoreTest=()=>{
                    const gl=test.renderer.getContext(), ext=gl.getExtension("WEBGL_lose_context")
                    gl.canvas.addEventListener("webglcontextlost",()=>{
                      window.hadLoss=true
                      setTimeout(()=>ext.restoreContext(),350)
                    },{once:true})
                    window.hadLoss=false
                    ext.loseContext()
                  }
                  restoreTest()
                }''')
                wait('window.hadLoss && !document.getElementById("hud").hidden')
                wait('test.renderer.info.memory.geometries>5')
                assert ev('test.g.marks[0].glyph===1 && test.renderer.getContext().getError()===0')
                shot('restored')
                tap('#pause')
                tap('#paused [data-open=generate]')
                pg.fill('#seed','154')
                ev('''()=>{
                  document.getElementById('make').click()
                  requestAnimationFrame(restoreTest)
                }''')
                fresh(154,16)
                assert ev('window.hadLoss && test.renderer.getContext().getError()===0')
                print('Recovery during play and maze generation OK')
            else: print('Forced context loss unavailable')
            assert not errors,errors
            return
        if touch:
            assert ev('test.env.motion.matches && !document.querySelector("#bob").checked')
            client=ctx.new_cdp_session(pg)
            def dispatch(phase,points):
                client.send('Input.dispatchTouchEvent',{'type':'touch'+phase,
                  'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in points]})
            # Keep the stick held while aiming with a second finger.
            dispatch('Start',[(1,80,460)])
            dispatch('Start',[(1,80,460),(2,182,370)])
            dispatch('Move',[(1,80,404),(2,238,370)])
            dispatch('Move',[(1,80,404),(2,308,370)])
            dispatch('Move',[(1,80,404),(2,378,370)])
            wait('test.input.move().forward>.97 && test.g.yaw>1.4')
            assert ev('test.g.yaw<1.7 && !document.querySelector("#stick").hidden')
            ev('test.tick(.123,test.input.move())')
            assert ev('test.g.distance>.13')
            dispatch('End',[])
            wait('test.input.move().forward===0 && document.querySelector("#stick").hidden')
            wait('document.getElementById("sound").ariaPressed==="true"')
            tap('#lantern')
            assert ev('test.g.tool===0')
            tap('#lantern')
            ev('test.pose()')
            assert ev('test.g.tool===3 && test.world.lantern.value.w===1 && !test.g.threading')
            tap('#run')
            assert ev('test.input.move().fast')
            tap('#run')
            assert not ev('test.input.move().fast')
            tap('#chalk')
            tap('#chalk-picker button:nth-of-type(2)')
            assert ev('test.g.marks.length===1 && test.g.glyph===1')
            pg.touchscreen.tap(282,384)
        else:
            assert ev('document.querySelector("#bob").checked')
            press('a')
            wait('()=>{test.changed();return clips.ok+clips.fail===48 && speaker.state==="running"}')
            tap('#sound')
            press('d')
            assert pg.get_attribute('#sound','aria-pressed')=='false'
            tap('#sound')
            assert ev('clips.ok')==48
            # Free aiming steers the light without steering the camera.
            press('1')
            assert ev('test.g.tool===0 && test.g.actions===0')
            press('1')
            pg.mouse.move(765,215)
            ev('test.frame()')
            assert ev('''()=>{
              const {g,world,camera}=test
              const v=world.lantern.value
              const p=camera.position.clone().add(v).project(camera)
              const aim=document.getElementById('aim'),icon=document.getElementById('tip').getBoundingClientRect()
              return getComputedStyle(aim,'::before').display==='none' &&
                [...aim.querySelectorAll('i,canvas')].every(el=>getComputedStyle(el).display==='none') &&
                icon.width>=40 && Math.abs(icon.x+icon.width/2-765)<.1 && Math.abs(icon.y+icon.height/2-215)<.1 &&
                v.w===1 && g.tool===3 && g.yaw===0 && !test.ui.page() &&
                Math.abs((p.x+1)*innerWidth/2-765)<.01 && Math.abs((1-p.y)*innerHeight/2-215)<.01
            }''')
            shot('lantern')
            wait('getComputedStyle(document.getElementById("aim")).opacity==="0"')
            pg.mouse.click(310,325)
            assert ev('test.g.actions===0 && test.g.tool===3 && test.world.lantern.value.w===1')
            tap('#lantern')
            ev('test.pose()')
            assert ev('test.g.tool===0 && test.world.lantern.value.w===0')
            if ev('document.fullscreenEnabled'):
                tap('#expand')
                wait('!!document.fullscreenElement && document.querySelector("#expand").ariaPressed==="true"')
                tap('#expand')
                wait('!document.fullscreenElement && document.querySelector("#expand").ariaPressed==="false"')
            # Click well away from the centre. Reproject the actual marker
            # with the renderer, independent of the input's inverse projection.
            def projection(point):
                return ev(f'''()=>{{
                  const {{camera,g}}=test,p={point}
                  const ndc=camera.position.clone().set(p.x,p.y??0,p.z).project(camera)
                  return [(1+ndc.x)*innerWidth/2,(1-ndc.y)*innerHeight/2]
                }}''')
            def hit(point,x,y):
                u,v=projection(point)
                assert abs(u-x)<1 and abs(v-y)<1,(point,u,v)
            tap('#bread')
            pg.mouse.click(743,632)
            assert ev('test.g.drops.length===1')
            hit('g.drops[0]',743,632)
            pg.mouse.click(255,230)
            assert ev('test.g.actions===1 && test.g.drops.length===1')
            tap('#thread')
            pg.mouse.click(235,667)  # blocked edge of the urn
            assert ev('!test.g.threading && test.g.threadUsed===0')
            pg.mouse.click(322,689)
            assert ev('test.g.threading && test.g.threadUsed>2')
            hit('g.trails[0][0]',322,689)
            press('r')
            ev('()=>{test.tick(.7,test.input.move());test.pose()}')
            assert ev('test.g.threadUsed===0 && !test.g.trails.length')
            tap('#chalk')
            assert ev('test.g.tool===1 && !test.g.marks.length')
            actions=ev('test.g.actions')
            pg.mouse.move(208,325)
            pg.mouse.move(268,300,steps=3)
            pg.mouse.move(w-1,300)
            ev('test.tick(.3,test.input.move(),test.input.turn)')
            assert ev('test.g.yaw===0 && test.g.pitch===.054') and ev('test.g.actions')==actions
            pg.mouse.move(208,325,steps=3)
            assert ev('Math.abs(test.g.yaw)<1e-6')
            pg.mouse.down()
            pg.mouse.move(582,325,steps=5)
            pg.mouse.up()
            assert ev('Math.abs(test.g.yaw-Math.PI/2)<.01') and ev('test.g.actions')==actions
            ev('test.frame()')
            pg.mouse.click(410,483)
            hit('g.marks[0]',410,483)
            pg.mouse.click(410,483)
            assert ev('test.g.marks.length===1 && !test.g.smudges.length')
            tap('#eraser')
            pg.mouse.click(410,483)
            assert ev('!test.g.marks.length && test.g.smudges.length===1')
            press('x')
            press('3')
            press('q')
            assert ev('document.querySelector("#place-hint").textContent')=='기호 덧쓰기'
            press('e')
        assert ev('test.g.marks.length===1 && test.g.marks[0].glyph===1')
        assert ev('document.querySelector("#place-hint").textContent')=='기호 덧쓰기'
        ev('()=>{test.tick(.9,{forward:0,right:0,fast:false});test.frame()}')
        shot('mark')
        if touch: tap('#map')
        else:
            press('m')
            assert not ev('test.ui.page()')
            press('5')
        until('chart')
        assert pg.is_visible('#close') and not pg.locator('#chart [data-back]').count()
        assert ev('''()=>{
            const symbol=document.getElementById('chalk-symbol')
            const hand=symbol.getContext('2d').getImageData(0,0,symbol.width,symbol.height).data
            const ink=hand.filter((n,i)=>i%4===3 && n>128).length
            return symbol.style.transform==='rotate(90deg)' && ink>200 && ink<2000
        }''')
        shot('mark-chart')
        tap('#close')
        until(None)
        tap('#eraser')
        assert ev('document.querySelector("#place-hint").textContent')=='표식 지우기'
        if touch: tap('#chalk')
        else: press('3')
        assert ev('test.g.marks.length===0 && test.g.smudges.length>0')
        ev('()=>{test.tick(.82,test.input.move());test.frame()}')
        shot('wiped')
        tap('#bread')
        if not touch:
            assert ev('test.g.tool===0 && test.g.drops.length===1')
            press('e')
        tap('#thread')
        if not touch:
            assert ev('test.g.tool===2 && !test.g.threading')
            press('e')
        assert ev('test.g.drops.length')==(1 if touch else 2) and ev('test.g.threading')
        assert pg.inner_text('#remaining')=='100 m' and not pg.is_visible('#wind')
        ev('()=>{test.g.yaw=0;test.tick(.8,{forward:1,right:0,fast:false});test.frame()}')
        assert pg.is_visible('#wind') and 97.7<float(pg.inner_text('#remaining').split()[0])<98.2
        shot('thread')
        if touch: tap('#wind')
        else: press('r')
        assert ev('test.g.reeling && !test.g.threading')
        ev('()=>{test.tick(.11,test.input.move());test.pose()}')
        assert 98.6<float(pg.inner_text('#remaining').split()[0])<99.4
        tap('#wind')
        assert ev('!test.g.reeling && test.g.threadUsed>0')
        tap('#wind')
        ev('()=>{test.tick(.45,test.input.move());test.frame()}')
        assert ev('!test.g.reeling && !test.g.trails.length && test.g.threadUsed===0')
        assert pg.inner_text('#remaining')=='100 m' and not pg.is_visible('#wind')
        if touch: tap('#thread')
        else: press('4')
        assert ev('test.g.threading')
        ev('()=>{test.tick(.6,{forward:1,right:0,fast:false});test.tick(.5,test.input.move());test.pose()}')
        assert pg.is_visible('#wind')
        tap('#thread')
        used=ev('test.g.threadUsed')
        assert used>1 and not pg.is_visible('#wind')
        press('r')
        ev('()=>{test.tick(.6,test.input.move());test.pose()}')
        assert ev('test.g.threadUsed')==used and ev('!test.g.reeling && test.g.trails.length===1')
        if touch: tap('#thread')
        else: press('4')
        assert ev('test.g.threading')
        if not touch:
            press('Shift')
            assert ev('test.input.move().fast')
            press('Shift')
            assert not ev('test.input.move().fast')
            pg.keyboard.down('w')
            assert ev('test.input.move().forward===1')
            ev("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))")
            assert not ev('test.input.move().forward')
            pg.keyboard.up('w')
            press('2')
            assert ev('test.g.drops.length===2 && test.g.tool===2')
            ev("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
        tap('#pause')
        until('paused')
        tap('#paused [data-open=guide]')
        until('guide')
        shot('help')
        if touch: tap('#guide [data-back]')
        else: press('Escape')
        until('paused')
        if not touch: wait('speaker.state==="suspended"')
        tap('#gems')
        wait('test.world.gems.value===1')
        shot('settings')
        tap('#paused [data-back]')
        until(None)
        # Manual capture has no animation loop. A software render can outlast
        # the audio watchdog, so resume the normal frame updates while
        # checking that the mixer wakes up again after leaving settings.
        if not touch:
            wait('()=>{test.frame();return speaker.state==="running"}')
        if touch: tap('#map')
        else:
            press('m')
            assert not ev('test.ui.page()')
            press('5')
        until('chart')
        assert not pg.locator('#hint,#hint-message,#end-hints').count()
        assert '미궁 번호 16-7' in pg.inner_text('#chart .code')
        shot('chart')
        if touch: tap('#close')
        else: press('5')
        until(None)
        assert ev('test.g.foldedAt===test.g.time')
        print(kind,'inputs, sound, pause, settings and chart OK',errors)
        # Walk the actual controller all the way through the plan. The test
        # turns to the centre of the next open room and uses the same 90 Hz ticks.
        pg.keyboard.down('w')
        ev("""()=>{
          const {g,tick,input,frame}=test
          const {gate,rooms,stepsToExit,finish}=g.plan
          function go(x,z) {
            for(let n=0;n<420;n++) {
              if(g.escaped || Math.hypot(x-g.x,z-g.z)<.087) return
              g.yaw=Math.atan2(x-g.x,g.z-z)
              tick(1/90,input.move())
            }
            throw Error('Stalled at '+g.room)
          }
          g.pitch=.01
          for(let n=0;g.room!==finish && n<rooms.length;n++) {
            const next=rooms[g.room].links.find(i=>i>=0&&stepsToExit[i]<stepsToExit[g.room])
            go(rooms[next].x,rooms[next].z)
            if(g.room!==next) throw Error('Wrong turn')
          }
          go(gate.x+5.2*[0,1,0,-1][gate.dir],gate.z+5.2*[-1,0,1,0][gate.dir])
          frame()
        }""")
        pg.keyboard.up('w')
        assert ev('test.g.escaped && !test.ui.page() && document.getElementById("hud").inert')
        score=ev('[test.g.distance,test.g.elapsed]')
        ev('()=>{test.tick(4.1,test.input.move());test.frame()}')
        assert not ev('test.ui.page()')
        shot('bay')
        ev('()=>{test.tick(4.1,test.input.move());test.frame()}')
        assert ev('[test.g.distance,test.g.elapsed]')==score
        until('done')
        wait('getComputedStyle(document.querySelector("#panel")).opacity==="1" && !document.querySelector("#panel").getAnimations().some(a=>a.playState==="running")')
        assert ev('test.g.escaped && !test.g.threading && test.g.trails.length===2 && test.g.trails[1].length>120 && test.g.distance>30')
        assert pg.locator('#done .stats div').count()==2
        assert '미궁 번호 16-7' in pg.inner_text('#done .code')
        shot('exit')
        tap('#review')
        until('chart')
        shot('review')
        tap('#close')
        until('done')
        if touch:
            pg.set_viewport_size({'width':844,'height':390})
            wait('test.renderer.domElement.width===844')
            shot('wide-end')
            tap('#review')
            shot('wide-chart')
            tap('#close')
            pg.set_viewport_size({'width':568,'height':320})
            wait('test.renderer.domElement.width===568')
        print(kind,'escaped',ev('[test.g.distance,test.g.seen.size,test.renderer.info.memory]'))
        if not touch:
            tap('#again')
            fresh(7,16)
            print('Replay OK')
            tap('#pause')
            tap('#paused [data-open=generate]')
        else:
            tap('#done [data-open=generate]')
        until('generate')
        if touch:
            assert ev('document.getElementById("make").getBoundingClientRect().bottom <= innerHeight')
            shot('wide-generate')
        tap('[data-size="10"]')
        pg.fill('#seed','4294967296')
        tap('#make')
        assert ev('test.ui.page()==="generate" && document.querySelector("#seed").ariaInvalid==="true"')
        pg.fill('#seed','0' if touch else '#0')
        press('Enter')
        fresh(0,10)
        assert ev('test.world.gems.value===1')
        shot('small')
        if touch:
            ev('()=>{test.g.yaw=Math.PI/2;test.g.tool=1;test.g.glyph=2;test.frame()}')
            assert ev('''()=>{const r=id=>document.getElementById(id).getBoundingClientRect()
              return r('place-hint').height>0 && r('place-hint').bottom<r('aim').top && r('aim').bottom<r('chalk-picker').top
            }''')
            shot('wide-aim')
            tap('#pause')
            for key in ['paused','guide']:
                if key=='guide': tap('#paused [data-open=guide]')
                until(key)
                assert ev('()=>{const panel=document.getElementById("panel");return panel.scrollHeight<=panel.clientHeight+1}')
                shot('wide-'+key)
        if not touch:
            tap('#pause')
            tap('#paused [data-open=generate]')
            tap('[data-size="24"]')
            tap('#make')
            wait('test.g.plan.size===24 && document.documentElement.dataset.ready==="live"')
            seed=ev('test.g.plan.seed')
            assert 100000<=seed<=999999
            fresh(seed,24)
            print('Random 24 x 24 OK',seed,ev('test.renderer.info.memory'))
            pg.emulate_media(reduced_motion='reduce')
            wait('!document.querySelector("#bob").checked')
            tap('#sound')
            wait('speaker.state==="suspended"')
            # Only opt-in pointer lock follows unbuttoned mouse movements.
            ev("document.querySelector('#lock').checked=true")
            pg.mouse.click(300,200)
            wait('document.pointerLockElement===document.querySelector("#view")')
            yaw=ev('test.g.yaw')
            pg.mouse.move(320,210)
            pg.mouse.move(360,220)
            assert ev('test.g.yaw')!=yaw
            pg.mouse.down()
            pg.mouse.move(420,240)
            pg.mouse.up()
            yaw=ev('test.g.yaw')
            pg.mouse.move(490,240)
            assert ev('test.g.yaw')!=yaw and ev('test.g.actions')==0
            ev('document.exitPointerLock()')
            until('paused')
            print('Pointer lock OK')
        assert not errors,errors
        print(kind,'complete')
    finally:
        browser.close()
with sync_playwright() as pw:
    for kind in ([args.only] if args.only else ['desktop','touch','graphics','video']):
        play(pw,kind)

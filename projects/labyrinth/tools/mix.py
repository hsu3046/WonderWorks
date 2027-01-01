# SPDX-License-Identifier: GPL-3.0-only
"""Render the sound heard along tour.js with the game's Web Audio mixer.
Use a running local Vite server. No recording of a microphone or system output.
The output is 30 s of interleaved 48 kHz stereo floating point PCM.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import base64
import subprocess

parser=argparse.ArgumentParser()
parser.add_argument('output', type=Path)
parser.add_argument('--port', type=int, default=4178)
parser.add_argument('--binary', default='/usr/bin/chromium')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
runtime=subprocess.check_output(['node','--input-type=module','-e',r"""
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
process.stdout.write(stripTypeScriptTypes(readFileSync('runtime/sound.ts','utf8')).replace(/^export /gm,''))
"""],cwd=root,text=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.binary,headless=True)
    pg=b.new_page()
    errors=[]
    pg.on("pageerror",lambda e: errors.append(str(e)))
    pg.on("console",lambda m: errors.append(m.text[:450]) if m.type in ['error','warning'] else None)
    origin=f'http://127.0.0.1:{args.port}/'
    pg.route(origin,lambda route:route.fulfill(content_type='text/html',body='<!doctype html><title>Mix</title>'))
    pg.goto(origin)
    pg.evaluate('() => {\n'+runtime+"""
    // Keep variation choices repeatable even when downloads finish out of order.
    const read = recording, pending = []
    recording = (ac,url) => new Promise((resolve,reject) => {
      pending.push(read(ac,url).then(buffer => () => resolve(buffer), e => {reject(e);throw e}))
    })
    window.openMixer = createMixer
    window.loaded = async () => {
      const done = await Promise.all(pending)
      done.forEach(f => f())
      return done.length
    }
    }""")
    count=pg.evaluate("""async () => {
      const {hearing,compose}=await import('/src/audio.ts')
      const {makePlan,random,roomAt}=await import('/src/maze.ts')
      const {newGame,useTool}=await import('/src/game.ts')
      const {lighting}=await import('/src/lights.ts')
      const plan=makePlan(7,16), g=newGame(plan), {lamps}=lighting(plan)
      window.test={g,useTool}
      Math.random=random(4444)
      let clock=0
      const ac=new OfflineAudioContext(2,48000*30,48000)
      const virtual=new Proxy(ac,{get:(a,p)=>p==='currentTime'?clock:typeof a[p]==='function'?a[p].bind(a):a[p]})
      const master=ac.createGain(), limiter=ac.createDynamicsCompressor()
      master.gain.value=.87
      limiter.threshold.value=-9
      limiter.knee.value=6
      limiter.ratio.value=14
      limiter.attack.value=.003
      limiter.release.value=.2
      master.connect(limiter).connect(ac.destination)
      const desk=openMixer(virtual,master,2.42), score=compose(desk.mixer)
      const count=await loaded()
      desk.layers(1,.25)
      window.mix=async () => {
        let before
        for (let n=0;n<1800;n++) {
          clock=n/60
          const {x,z}=g
          exposeFrame(n,false)
          const cut=n===0 || n===1020 || n===1380
          g.room=roomAt(plan,g)
          g.vx=cut?0:(g.x-x)*60
          g.vz=cut?0:(g.z-z)*60
          g.distance+=Math.hypot(g.vx,g.vz)/60
          g.steps=Math.floor(g.distance/.93)
          const now=hearing(g,lamps,false,0)
          score(now,before??now,n?1/60:0)
          before=now
        }
        if(g.marks.length!==1 || g.drops.length!==1 || g.threading || g.actions!==4) throw Error('Unexpected tool state')
        const buffer=await ac.startRendering()
        const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
        const stereo=new Float32Array(left.length*2)
        for (let i=0;i<left.length;i++) { stereo[i*2]=left[i];stereo[i*2+1]=right[i] }
        const data=new Uint8Array(stereo.buffer)
        let s=''
        for(let i=0;i<data.length;i+=16384) s+=String.fromCharCode(...data.subarray(i,i+16384))
        return btoa(s)
      }
      return count
    }""")
    # 45 effects and the two coin sounds. The film goes without the music.
    assert count==47,(count,errors)
    print('Loaded',count,'clips')
    pg.evaluate(Path(__file__).with_name('tour.js').read_text())
    result=base64.b64decode(pg.evaluate("() => mix()"))
    assert len(result)==30*48000*8,len(result)
    assert not errors,errors
    args.output.write_bytes(result)
    print('Wrote',args.output,len(result),'bytes')
    b.close()

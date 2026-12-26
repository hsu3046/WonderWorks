// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Local, fixed-step camera plan for the private draft. No public registry change.
import {createRequire} from 'node:module'
import {mkdir,writeFile,rename} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [port,output,mode]=process.argv.slice(2)
assert.ok(Number(port)&&output,'node tools/film.mjs DEV_PORT OUTPUT_DIR [proof]')
const dir=resolve(output)
await mkdir(dir,{recursive:true})
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const browser=await puppeteer.launch({executablePath:chrome,args:['--window-size=1200,800','--enable-gpu','--mute-audio','--disable-background-networking']})
const errors=[]
try{
  const page=await browser.newPage()
  page.setDefaultTimeout(90000)
  await page.setViewport({width:1200,height:800,deviceScaleFactor:1.5})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,430))})
  await page.goto('http://127.0.0.1:'+Number(port)+'/?scene=9',{waitUntil:'load'})
  await page.waitForFunction(()=>document.body.dataset.state==='ready',{timeout:90000})
  await page.evaluate(async()=>{
    await document.fonts.ready
    const entry=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/main.ts'))
    const {studio:w}=await import(entry.name)
    const {presets,metres}=await import('/src/atlas.ts')
    if(!w?.compiled||w.busy||w.ids.length!==20)throw Error('Live renderer not ready')
    w.freeze=true
    const rig=w.rig
    const paper=document.createElement('canvas')
    const W=paper.width=1800,H=paper.height=1200
    const g=paper.getContext('2d',{alpha:false})
    w.renderer.setDrawingBufferSize(1200,800,1.5)
    const ids=i=>presets[i].ids
    const shots=[
      [0,9,1,'','world'],
      [86,9,1,'','plazas'],
      [172,9,0,'liberty','torch'],
      [221,9,0,'giza','courses'],
      [268,9,1,'eiffel','iron'],
      [311,2,0,'','compare'],
      [421,2,0,'lotte','atrium'],
      [502,2,1,'lotte','bridge'],
      [579,2,2,'skytree','galleria'],
      [660,9,1,'makkah','dial'],
      [736,9,2,'one','nightfall'],
      [818,9,2,'','skyline']
    ]
    const font=(s,w=580)=>w+' '+s+'px -apple-system, BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif'
    const mix=(a,b,t)=>a+(b-a)*t
    const clamp=n=>Math.max(0,Math.min(1,n))
    const ease=t=>t*t*(3-2*t)
    let current=-1
    window.direct=async function(frame){
      const i=shots.findLastIndex(s=>s[0]<=frame)
      const [first,preset,light,focus,view]=shots[i],last=(shots[i+1]?.[0]??900)-1
      const t=(frame-first)/(last-first),f=.41*t+.59*ease(t)
      if(current!==i){
        w.light(light)
        rig.surveyMode=view==='compare'
        await w.select(ids(preset),preset,focus)
        if(w.busy||w.failedShader)throw Error('Scene failed to assemble')
        current=i
      }
      rig.reset(true)
      const cam=rig.frame
      const shot=(height,span,yaw,tilt,shift=0,x=0,z=0)=>Object.assign(cam,{x,y:height,z,span,yaw,tilt,shift})
      if(view==='world')shot(430,mix(2180,2010,f),mix(-.066,.036,f),mix(-.04,.043,f))
      if(view==='plazas'){
        const x=w.visible.find(m=>m.meta.id==='one').origin.value
        shot(mix(35,21,f),mix(424,314,f),mix(-2.40,-2.60,f),mix(.423,.28,f),0,x-67)
      }
      if(view==='torch')shot(mix(62.9,72.1,f),mix(82,54,f),mix(-.41,.24,f),mix(.08,-.123,f),.033)
      if(view==='courses')shot(mix(34,61,f),mix(146,273,f),mix(-.52,-.21,f),mix(.197,.256,f))
      if(view==='iron')shot(mix(121,155,f),mix(321,407,f),mix(.166,-.193,f),mix(-.12,-.185,f),.085)
      if(view==='compare')shot(330,mix(996,907,f),0,0)
      if(view==='atrium')shot(mix(12,26,f),mix(101,129,f),mix(-.31,.12,f),mix(.156,.26,f))
      if(view==='bridge')shot(mix(538.8,541.44,f),mix(48,16.5,f),mix(-.16,.174,f),mix(.007,.162,f),0,0,.29)
      if(view==='galleria')shot(mix(431,447.9,f),mix(91,49,f),mix(-.24,.53,f),mix(.024,.21,f))
      if(view==='dial')shot(mix(453,460,f),mix(163,124,f),mix(-.32,.30,f),mix(-.07,.022,f))
      if(view==='nightfall')shot(mix(6.5,8.5,f),mix(37,57,f),mix(-.18,.26,f),mix(.18,.31,f),0,0,36)
      if(view==='skyline')shot(418,mix(1953,2112,f),mix(-.046,.02,f),mix(-.023,-.072,f))
      rig.advance(0,false)
      w.desert.draw(rig.current,frame/30)
      g.setTransform(1,0,0,1,0,0)
      g.drawImage(w.canvas,0,0,W,H)
      g.scale(W/1200,H/800)
      // The one orthographic comparison is the only annotated shot.
      if(view==='compare'){
        const tips=w.visible.map(m=>rig.point(m.origin.value+m.tip.x,m.meta.height,m.tip.z))
        g.save()
        g.textAlign='center';g.lineWidth=1
        g.fillStyle=g.strokeStyle='#fff8ed'
        g.shadowColor='#0b142a99';g.shadowBlur=5
        for(const [j,m] of w.visible.entries()){
          const {x,y}=tips[j]
          g.beginPath();g.arc(x,y-6,2.8,0,Math.PI*2);g.fill()
          g.beginPath();g.moveTo(x,y-6);g.lineTo(x,y-25);g.stroke()
          g.font=font(17,620);g.fillText(m.meta.name,x,y-56)
          g.font=font(19,520);g.fillText(metres(m.meta.height)+' m',x,y-34)
        }
        {
          const [a,b]=tips,x=(a.x+b.x)*.5,d=ease(clamp(t*3.6))
          g.setLineDash([4,4])
          g.beginPath();g.moveTo(a.x+5,a.y);g.lineTo(mix(a.x+5,x,d),a.y)
          g.moveTo(b.x-5,b.y);g.lineTo(mix(b.x-5,x,d),b.y);g.stroke()
          g.setLineDash([])
          g.globalAlpha=ease(clamp((t-.26)*4.5))
          g.lineWidth=1.4
          g.beginPath();g.moveTo(x,a.y);g.lineTo(x,b.y)
          for(const y of [a.y,b.y]){g.moveTo(x-6,y);g.lineTo(x+6,y)}
          g.stroke();g.font=font(19,600);g.fillText(metres(w.visible[1].meta.height-w.visible[0].meta.height)+' m',x+52,(a.y+b.y)*.5+6)
        }
        g.restore()
      }
      if(!Number.isFinite(cam.span)||w.canvas.width!==1800||w.canvas.height!==1200||document.body.dataset.state!=='ready')throw Error('Capture interrupted')
      return paper.toDataURL('image/jpeg',.976).split(',')[1]
    }
    // Warm the actual materials before writing any frames.
    for(const s of shots)await window.direct(s[0])
  })
  const render=async i=>Buffer.from(await page.evaluate(i=>window.direct(i),i),'base64')
  const proof=[0,85,86,171,172,220,221,267,268,310,311,420,421,501,502,578,579,659,660,735,736,817,818,899]
  if(mode==='proof'){
    for(const i of proof)await writeFile(resolve(dir,'shot-'+String(i).padStart(3,'0')+'.jpg'),await render(i))
  }else{
    const tmp=resolve(dir,'capture.partial.mp4')
    const ff=spawn('ffmpeg',['-loglevel','error','-y','-framerate','30','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-an',
      '-vf','scale=1800:1200:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','medium','-threads','4','-crf','16','-movflags','+faststart',tmp],
      {stdio:['pipe','ignore','inherit']})
    const closed=once(ff,'close')
    ff.stdin.on('error',e=>errors.push(e.message))
    try {
      for(let i=0;i<900;i++){
        const buffer=await render(i)
        assert.equal(errors.length,0,errors[0])
        if(!ff.stdin.write(buffer))await once(ff.stdin,'drain')
        if(i%60===0)console.log('Rendered',i,'/ 900')
      }
    }finally{ff.stdin.end()}
    assert.equal((await closed)[0],0)
    await rename(tmp,resolve(dir,'skyline.mp4'))
    console.log('Complete · 900 frames')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}


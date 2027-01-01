// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

// Import the reviewed player once at build time, keeping the whole scene in
// this document so the gallery can reach its canvas, input and audio graph.
const source = readFileSync(new URL('./source/Jiwon-cafe.html', import.meta.url))
if (createHash('sha256').update(source).digest('hex') !== '282ec242605ebc969f1afeb154c850b878003587eb4539fdc5eb6f6cb96f03d2')
  throw Error('Unexpected portrait build. Check the adapter before updating the pinned version.')
const html = source.toString()
const body = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'))
const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>') + 8)

function once(text, anchor, value) {
  if (!text.includes(anchor) || text.indexOf(anchor) !== text.lastIndexOf(anchor))
    throw Error('Café template changed at ' + anchor.slice(0, 65))
  return text.replace(anchor, () => value)
}

// Keep the authoring controls in the pinned source only. Remove both the
// inspection UI and its pointer, wheel and keyboard handlers in this build.
function fixedPortrait(page) {
  const section = (from, to, replacement) => {
    const start = page.indexOf(from), end = page.indexOf(to, start)
    if (start < 0 || end < 0) throw Error('Missing inspection section: ' + from)
    page = once(page, page.slice(start, end), replacement)
  }
  // Retain adaptive frame pacing without the diagnostic readout.
  page = once(page, '<footer><span>기기 부하에 따라 자동 조절</span><span id="metric">준비 중</span></footer>', '')
  page = once(page, ",metric=$('metric')", '')
  section('    function label(){', '    function progressBar(){', '')
  page = page.replace(/^ +label\(\)\n/gm, '')
  section('<canvas id="face"', '<div id="status"', '<canvas id="face" tabindex="-1" aria-label="카페 창가의 지원"></canvas>\n')
  section('    function angleLabel()', "    on(window,'blur',clearInputs)", `    function clearInputs(){resume=false;endScrub()}
    const releaseGaze=()=>window.cafeEyes?.clear()
    on(canvas,'pointermove',e=>{
        if(e.pointerType!=='mouse'||e.buttons||reduced.matches||scrubbing)return
        window.cafeEyes?.move(e,view)
        if(!running)invalidate()
    })
    for(const event of ['pointerdown','pointerleave','pointercancel','wheel'])on(canvas,event,releaseGaze)
    on(window,'blur',releaseGaze)
    on(document,'study-visibility',releaseGaze)
`)
  page = once(page, 'let bald=false,drag=null,needSize=true', 'const bald=false\n    let needSize=true')
  page = once(page, '    const active=new Set()\n', '')
  page = once(page, '    let pan=false,viewChanged=false,wheelTimer=0\n', '')
  section('            angleLabel()','        if(needSize||detailed!==still)', '        }\n')
  page = once(page, '!running&&!drag?.locked&&!wheelTimer&&!scrubbing', '!running&&!scrubbing')
  return once(page, 'drag?.locked||wheelTimer||scrubbing', 'scrubbing||window.cafeEyes?.active()')
}

// Keep the source mouth curves on their recorded clock. Speech, captions,
// gestures and all three sound layers share the longer performance clock.
function paceDialogue(page) {
  const start = page.indexOf('    const gap = Math.round(.4 * rate)')
  const end = page.indexOf('    const {levels} = await analyse', start)
  if (start < 0 || end < 0) throw Error('Missing café take assembly')
  page = once(page, page.slice(start,end), `    const gaps = [1,1.05,1.65,1.15,1.3,1.12,1.55,1.22,1.34].map(s=>Math.round(s*rate))
    const silence = gaps.reduce((sum,n)=>sum+n,0)
    const length = decoded.reduce((sum,audio)=>sum+audio.length,silence)
    const full = new AudioBuffer({length, sampleRate:rate, numberOfChannels:1})
    const lines = []
    let write = 0
    for (const [i,audio] of decoded.entries()) {
        const mouth = cafeMouth(takes[i].speech,0,audio.duration,[...motionData.keys,'tongueBody'])
        const cues = takes[i].cues
        for (const [j,cue] of cues.entries()) {
            const cut = Math.round(cue.cut*rate)
            const stop = cues[j+1] ? Math.round(cues[j+1].cut*rate) : audio.length
            if (stop<=cut || stop>audio.length || cue.beats.at(-1)[0]>=stop/rate)
                throw Error('카페 대사 구간이 음성 길이와 맞지 않습니다.')
            const first = write, last = first+stop-cut
            full.copyToChannel(audio.getChannelData(0).subarray(cut,stop),0,first)
            const shift = (first-cut)/rate
            const beats = cue.beats.map(([t,text])=>[t+shift,text])
            lines.push({first,last,mouth,shift,beats})
            write = last + (gaps[lines.length-1] || 0)
        }
    }
    if (lines.length!==gaps.length+1 || write!==length)
        throw Error('카페 대사 수와 쉼 구간이 맞지 않습니다.')
`)
  page = once(page, 'mouths.findLast(mouth=>time>=mouth.start).sample(time,pose)', `const line = part || lines[lineAt(time)]
            line.mouth.sample(Math.min(time,line.last/rate)-line.shift,pose)`)
  // Ease the procedural focus changes on the prepared track. A centred
  // kernel keeps seeking deterministic and leaves the spoken beats intact.
  page = once(page, 'const perform = gestureSampler(points,motionData.rate,[])', `const perform = gestureSampler(points,motionData.rate,[])
    for(const key of ['yaw','roll','gx','gz','lagX','torso','lean','sway']){
        const values=points.map(p=>p[key])
        const at=i=>values[clamp(i,0,values.length-1)]
        for(let i=0;i<points.length;i++){
            points[i][key]=(at(i-2)+4*at(i-1)+6*at(i)+4*at(i+1)+at(i+2))/16
        }
    }`)
  page = once(page, 'const act = cafeActing(', `const restingMouth={
        mouthClose:.009, mouthSmile_L:.247, mouthSmile_R:.232,
        mouthStretch_L:.076, mouthStretch_R:.076
    }
    const mouthKeys=motionData.keys.filter(key=>/^(jaw|mouth|tongue)/.test(key))
    const act = cafeActing(`)
  page = once(page, 'act(time, pose, matchReduced.matches)', `act(time, pose, matchReduced.matches)
            // Ease into the listening smile between cues. Let the gestures,
            // blinks and breathing continue across the silent PCM samples.
            const elapsed = time-line.first/rate
            const silence = time-line.last/rate
            const u = silence>0 ? 1-clamp(silence/.22) : clamp(elapsed/(line.first===0 ? .13 : .085))
            if(u<1){
                const speech=u*u*(3-2*u)
                for(const key of mouthKeys){
                    const rest=restingMouth[key] || 0
                    pose[key]=rest+(pose[key]-rest)*speech
                }
                pose.tongueBody*=speech
            }`)
  // Keep every cue and its depth. Idle and speech share one lid curve.
  page = once(page, `                // Allow both rims to meet even at the 15 fps setting.
                // The shared rig applies its own final seal in softenEyes.
                blink=Math.max(blink,depth*ease((d+.128)/.106)*ease((.225-d)/.194))`,
    '                blink=Math.max(blink,depth*window.cafeBlink(d))')
  // Use the performance score's default blink depth for listening beats.
  return once(page, '    const smiles=[], blinks=[], nods=[]', `    for(const [line,lead,scale] of [[3,.95,.95],[5,.78,1.04],[7,.91,.88],[9,.83,.98]]){
        score[line][1].push([-lead,scale])
    }
    const smiles=[], blinks=[], nods=[]`)
}

// Keep the pinned model intact. Filter only the shirt, using the projected
// spacing in the current framebuffer (including adaptive resolution changes).
function softenPoplin(page) {
  page = once(page, 'texture(poplin,uv,-.45)', 'texture(poplin,uv,.48)')
  page = once(page, '35.2/988.),-.32)', '35.2/988.),.58)')
  page = once(page, 'texture(yarn,cloth/5.18,-.36)', 'texture(yarn,cloth/5.18,.46)')
  page = once(page, 'texture(yarn,cloth/13.55+.29,-.18)', 'texture(yarn,cloth/13.55+.29,.38)')
  const start = page.indexOf('    float phase=cloth.x*3.16')
  const end = page.indexOf('    float pattern=mix(yarns,', start)
  if (start < 0 || end < 0) throw Error('Missing poplin pinstripes')
  return once(page, page.slice(start,end), `    // A thin pulse and its cross threads used to beat against the pixel grid.
    // Reconstruct a soft pinstripe at the original pitch with zero mean.
    // Roll off each harmonic separately before it reaches Nyquist.
    float phase=cloth.x*3.16+.026*sin(cloth.y*2.1+.69*cloth.x);
    float freq=length(vec2(dFdx(phase),dFdy(phase)));
    vec3 gain=1.-smoothstep(vec3(.21),vec3(.49),freq*vec3(1.,2.,3.));
    float a=-cos(6.2831853*(phase+.018*flecks.b));
    float b=2.*a*a-1.;
    float yarns=dot(vec3(a,b,a*(2.*b-1.)),gain*vec3(.032,.024,.016))
               *(1.+.32*flecks.a+.24*weave.b);
`)
}

// Scale the posed head about its own joint before rotation. The weights
// taper to zero at the collar. Lash and card widths are added after motion.
function fitPortrait(page) {
  page = once(page, 'uniform float orbitLift;', 'uniform float orbitLift;\nconst float headScale=.97;')
  page = once(page, '    p=pivot(p,upper,headPivot);', `    p-=(p-headPivot)*((1.-headScale)*skull);
    p.x-=(p.x-neckPivot.x)*.01*neck;
    p=pivot(p,upper,headPivot);`)
  page = once(page, 'uv.x*length(base)', 'uv.x*headScale*length(base)')
  return once(page, 'span*halfSpan);', 'span*halfSpan*headScale);')
}

function softenNeck(page) {
  page = once(page, 'float relief=(muscle+collarbone', 'float relief=(.18*muscle+collarbone')
  return once(page, '            // The side of the stand blocks', `            // Diffuse subsurface tint in rest coordinates, with different
            // paths on each side. Fade before the jaw and collar contacts.
            float h=z+15.36;
            float path=x-(2.58+.27*h+.31*side+.15*sin(1.46*h+.91*side));
            float vein=exp(-sq(path/.24)-sq((h+.36*side)/2.13));
            vein+=.35*exp(-sq((path-.24)/.47)-sq((h+.56)/1.54));
            c+=vec3(-.013,-.016,.010)*vein*(.81-.19*side)
              *ramp(-1.15,-2.65,y)*(1.-contact)*ramp(-11.6,-13.,z);
            // The side of the stand blocks`)
}

function scene(gallery) {
  let page = once(body, 'source.connect(context.destination)', 'source.connect(window.cafeOutput(context, listeners.signal))')
  page = once(page, "on(window,'blur',clearInputs)", `on(window,'blur',clearInputs)
    on(canvas,'ww-redraw',()=>{ if (!lost && !disposed) draw() })
    let interrupted = false
    on(document,'study-visibility',()=>{
        if (document.querySelector('#ww-guide[open]')) {
            interrupted ||= running
            clearInputs()
            if(running)pause()
        } else if (interrupted) {
            interrupted = false
            void start()
        } else invalidate()
    })`)
  page = once(page, 'if(loading||running||disposed||document.hidden||lost)return',
    "if(loading||running||disposed||document.hidden||lost||document.querySelector('#ww-guide[open]'))return")
  page = once(page, '<h1>지원</h1>', '<strong>지원</strong>')
  page = once(page, 'if(autoplay)void start()', `if(autoplay){
            const menu = document.querySelector('#ww-guide[open]')
            if(menu){ interrupted = true; menu.close() }
            else void start()
        }`)
  page = once(page, 'source.start(0,offset)', `source.start(0,offset)
            window.cafeRoom(context, offset + (cafeTrack?.origin || 0))`)
  page = once(page, 'function stop(){', 'function stop(){ window.stopRoom?.()')
  page = once(page, 'let target=20,level=0', 'let target=24,level=0')
  page = once(page, 'data-fps="20" aria-pressed="true"', 'data-fps="20" aria-pressed="false"')
  page = once(page, 'data-fps="24" aria-pressed="false"', 'data-fps="24" aria-pressed="true"')
  page = once(page, '<figure class="stage">', '<figure class="stage"><img id="cafe-chair" hidden alt="" src="data:image/webp;base64,' + chair + '">')
  page = fixedPortrait(page)
  page = paceDialogue(page)
  page = softenPoplin(page)
  page = softenNeck(page)
  page = fitPortrait(page)
  // Sample the upper, middle and lower parts of a tall window. Evaluate the
  // surface response on the rotated mesh so it follows the head and shirt.
  const sun = `
const vec3 paneTop=normalize(vec3(-1.,-.37,1.12));
const vec3 paneMid=normalize(vec3(-1.,-.54,.47));
const vec3 paneLow=normalize(vec3(-1.,-.63,-.15));
const vec3 paneWeights=vec3(.25,.55,.20);
vec3 windowDots(vec3 axis) {
    return vec3(dot(axis,paneTop),dot(axis,paneMid),dot(axis,paneLow));
}`
  page = once(page, 'vec2 lipMargin(int layer)', sun + '\nvec2 lipMargin(int layer)')
  page = once(page, 'result=vec4(c,1.);', `bool fabric=kind==5 || kind==11 || kind==12 || kind==13;
    vec3 surfaceN=fabric && dot(n,v)<0.?-n:n;
    float direct=dot(paneWeights,smoothstep(vec3(-.19),vec3(.98),windowDots(surfaceN)));
    float edge=smoothstep(2.,9.,-V.x);
    float opening=.35+.65*smoothstep(-16.,-.5,V.z);
    float exposure=opening*(.87*direct+.13*edge)*(1.-.63*clamp(shade,0.,1.));
    c*=vec3(.875,.872,.88)+vec3(.19,.158,.117)*exposure;
    if(kind<=1 || fabric){
        c+=vec3(.075,.061,.043)*edge*opening*(.26+.74*rim)*direct;
    }
    if(fabric){
        float shoulder=smoothstep(3.,14.,-V.x)*smoothstep(-26.,-15.,V.z);
        float fuzz=smoothstep(.55,.97,1.-abs(dot(surfaceN,v)));
        float sun=shoulder*(.23+.59*direct+.27*fuzz)*(1.-.42*clamp(shade,0.,1.));
        c+=vec3(.351,.248,.145)*sun*(c+.26);
        // Roll off the highlights to preserve the weave.
        vec3 excess=max(c-.89,vec3(0.));
        c-=excess-excess/(1.+8.*excess);
    }
    result=vec4(c,1.);`)
  page = once(page,'ivec2 address(int k)',sun + `
vec3 sunOnHair(vec3 colour, vec3 world, vec3 tangent) {
    float side=smoothstep(.2,9.6,-world.x);
    vec3 incidence=windowDots(tangent);
    float across=max(0.,1.-dot(paneWeights,incidence*incidence));
    float spread=.57+.43*smoothstep(-12.,1.,world.z);
    float sheen=across*side*spread;
    float halo=smoothstep(6.6,10.4,-world.x)*(.44+.56*across)*spread;
    return colour*(.89+vec3(.51,.378,.226)*sheen)
        +vec3(.145,.103,.065)*sheen*side+vec3(.211,.146,.077)*halo;
}
ivec2 address(int k)`)
  page = once(page,'        return;\n    }\n    float melanin=',`        tone=sunOnHair(tone,world,tangent);
        return;
    }
    float melanin=`)
  page = once(page,'opacity=min(.96,opacity*(1.+.59*temple*frontal));',`tone=sunOnHair(tone,world,tangent);
    opacity=min(.96,opacity*(1.+.59*temple*frontal));`)

  // The imported scene shares its motion function across skin, hair and cloth.
  page = once(page, 'bald, neckLean;', 'bald; uniform vec2 neckLean;')
  page = once(page, 'vec3 lean=vec3(0.,neckLean,0.);', 'vec3 lean=vec3(neckLean.y,neckLean.x,0.);')
  page = once(page, 'vec3(0.,upperBody.y,upperBody.x)', 'vec3(.52*neckLean.y,upperBody.y,upperBody.x)')
  page = once(page, 'gl.uniform1f(u.neckLean,x.neckLean*rad)',
    'gl.uniform2f(u.neckLean,(x.neckLean+x.neckShift)*rad,x.advance*rad)')
  page = once(page, 'motion(t,pose)\n            if(!cafeTrack)', `pose.advance=pose.neckShift=0
            motion(t,pose)
            if(!cafeTrack)`)
  page = once(page, 'p.torso-=1.13*turn', `p.torso-=1.13*turn
            window.cafePosture?.(p,t,starts,turn,tilt,dip(t-.17))`)

  // Share the adaptive frame budget with speech. Explicit pauses and
  // scrubbing preserve the selected frame, including its mouth shape.
  page = once(page, '    function draw(){', `    function listening(){
        return !running && !!cafeTrack && !loading && !scrubbing && !reduced.matches &&
            (offset===0 || offset>=buffer.duration) && !$('ww-guide')?.open
    }
    function draw(){`)
  page = once(page, 'const still=!running&&!scrubbing', `const idle=listening()
        const still=!running&&!idle&&!scrubbing`)
  page = once(page, 'if(!running){\n            if((scrubbing', 'if(!running&&!listening()){\n            if((scrubbing')
  page = once(page, 'function framePose(p,t,reduced=false)', 'function framePose(p,t,reduced,idle,playTime)')
  page = once(page, 'framePose(pose,t+(cafeTrack?.origin||0),reduced.matches)',
    'framePose(pose,t+(cafeTrack?.origin||0),reduced.matches,idle,running&&!reduced.matches?t:-1)')
  page = once(page, '    softenEyes(p,t,reduced)', `    window.cafeIdle?.(p,idle,playTime)
    window.cafeEyes?.apply(p,reduced)
    softenEyes(p,t,reduced)`)
  page = once(page, 'const update=lastT!==t||poseChanged', 'const update=idle||lastT!==t||poseChanged||window.cafeEyes?.active()')
  page = once(page, '            lastT=t\n            progress(t)', `            if(lastT!==t||paintedRatio<0)progress(t)
            lastT=t`)
  page = once(page, 'draw();next=now+1000/fps();return', `draw();next=now+1000/fps()
            if(window.cafeEyes?.active())invalidate()
            return`)
  // The gallery supplies one loader and observes the player's status element.
  if (gallery) return once(page, "const retry=document.getElementById('retry')", `const retry=document.getElementById('retry')
    new MutationObserver(()=>retry.parentElement.classList.toggle('error',!retry.hidden))
      .observe(retry,{attributes:true,attributeFilter:['hidden']})`)
  // Mirror actual startup steps and expose the native retry UI on timeout.
  // The player calls finishStartup on first draw or on failure.
  page = once(page, '    window.finishStartup=()=>{', `    const poster=document.getElementById('ww-loading')
    const dismiss=()=>{watch.disconnect();poster.remove()}
    const showStep=()=>{
        if(!retry.hidden){dismiss();return}
        poster.querySelector('[role=status]').textContent=message.textContent
    }
    const watch=new MutationObserver(showStep)
    watch.observe(message,{childList:true})
    watch.observe(retry,{attributes:true,attributeFilter:['hidden']})
    showStep()
    window.finishStartup=()=>{
        dismiss()`)
  return page
}

const asset = file => readFileSync(new URL(file, import.meta.url))
const poster = 'data:image/webp;base64,' + asset('./source/arrival.webp').toString('base64')
const chair = asset('./source/backrest.webp').toString('base64')
const room = asset('./source/cafe-room.mp3').toString('base64')
const music = asset('./source/brisk-cafe-groove.mp3').toString('base64')
const mark = asset('./source/mark.svg').toString('base64')
function menuCSS(){
  const styles = ['loading','work-controls','scene-panel','session-tools'].map(name =>
    asset('../../projects/shared/' + name + '.css').toString()).join('\n')
  const symbols = asset('../../projects/shared/controls.svg').toString()
  const icons = [...symbols.matchAll(/<symbol viewBox="([^"]+)" id="([^"]+)">(.+?)<\/symbol>/g)]
    .map(([,box,id,paths]) => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'">'+paths+'</svg>'
      return '[data-ww-icon="'+id+'"]{--ww-icon:url("data:image/svg+xml,'+encodeURIComponent(svg)+'")}'
    })
  return styles + icons.join('\n') + '#ww-brand:before{content:"";background:url(data:image/svg+xml;base64,'+mark+') center/contain no-repeat}'
}

let gallery = false
export default {
  build: { modulePreload: false, rolldownOptions: {output: {codeSplitting: false}} },
  server: {fs:{allow:[import.meta.dirname, resolve(import.meta.dirname,'../../projects/shared')]}},
  plugins: [{
    name: 'jiwon-cafe',
    configResolved(config) { gallery = config.mode === 'gallery' },
    // Gallery builds use the shared header, settings, styles and loading scene.
    // Omit the offline frame module before bundling so it cannot mount twice.
    load(id) {
      if (gallery && id.endsWith('/jiwon-cafe/src/frame.js')) return 'export {}'
    },
    // The shared frame's film-only adapters depend on unrelated gallery works.
    transform(code, id) {
      if (id.endsWith('/shared/work-controls.js')) {
        return once(code, "import('./film-controls.js')", 'void 0')
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(index) {
        const skin = readFileSync(new URL('./src/portrait.css', import.meta.url), 'utf8')
        const arrival = '<link rel="preload" as="image" href="' + poster + '"><style>#ww-loading{--ww-scene:url("' + poster + '");--ww-focus:50% 28%}</style>'
        if (gallery) {
          const start = index.indexOf('<body data-ww-work="jiwon-cafe">')
          const end = index.indexOf('</template>', start)
          if (start < 0 || end < 0) throw Error('Missing offline café frame')
          index = index.slice(0,start) + '<body>' + index.slice(end + '</template>'.length)
        }
        const theme = gallery ? style + '<style>' + skin + '</style>' :
          arrival + style + '<style>' + menuCSS() + skin + '</style>'
        const themed = once(index, '<meta name="jiwon-theme">', theme)
        return once(themed, '<div id="jiwon-scene"></div>', scene(gallery) + '<script type="text/plain" id="room-audio">' + room + '</script><script type="text/plain" id="music-audio">' + music + '</script>')
      }
    },
    // A local file should also work from Finder with no development server.
    writeBundle(options, bundle) {
      if (gallery) return
      const entry = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry)
      // Rolldown may report an inlined dynamic import as a self-reference.
      if (!entry || Object.values(bundle).filter(item => item.type === 'chunk').length !== 1 ||
          [...entry.imports, ...entry.dynamicImports].some(file => file !== entry.fileName) ||
          /\bimport\s*\(/.test(entry.code)) throw Error('Expected a self-contained session module')
      const file = resolve(options.dir, 'index.html')
      const index = readFileSync(file, 'utf8')
      const tag = index.match(/<script type="module"[^>]* src="[^"]+"><\/script>/)?.[0]
      if (!tag?.includes(entry.fileName)) throw Error('Missing session module in the built HTML')
      writeFileSync(file, once(index, tag, '<script type="module">' + entry.code + '</script>'))
    }
  }]
}

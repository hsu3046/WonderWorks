// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Assemble an offline contact sheet using verified, unmodified Cycles renders.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const [source,dest]=process.argv.slice(2)
assert(source&&dest,'node tools/render_gallery.mjs RENDER_DIRECTORY OUTPUT_DIRECTORY')
const report=JSON.parse(readFileSync(resolve(source,'studio-check.json'),'utf8'))
const frames=[
 ['Q','Paris-Tokyo','에펠탑과 도쿄 타워','scene=4&light=2'],
 ['O','Orion','오리온자리 아래의 스무 건축물','scene=9&light=2'],
 ['P','Tokyo-Night','도쿄 스카이트리의 밤','scene=9&light=2&focus=skytree'],
 ['R','Stone-Copper','자유의 여신상과 대피라미드','scene=9&light=2&focus=liberty'],
 ['A','Golden-Hour','노을 속 다섯 건축물','scene=0&light=1'],
 ['F','World','사막 위의 스무 건축물','scene=9&light=1'],
 ['G','West','서쪽에서 바라본 스카이라인','scene=9&light=1'],
 ['I','Seoul-Tokyo','서울과 도쿄의 높이 차이, 78.3m','scene=2&view=compare&light=0'],
 ['B','Sky-Bridge','롯데월드타워 스카이브리지','scene=9&light=1&focus=lotte'],
 ['K','Seoul-Entry','롯데월드타워 입구','scene=9&light=1&focus=lotte'],
 ['C','Tokyo-Skytree','도쿄 스카이트리 전망회랑','scene=9&light=1&focus=skytree'],
 ['L','Sky-Arena','도쿄 스카이트리 광장','scene=9&light=1&focus=skytree'],
 ['E','Eiffel','에펠탑의 철골 구조','scene=9&light=1&focus=eiffel'],
 ['D','Liberty','자유의 여신상','scene=9&light=1&focus=liberty'],
 ['N','Khufu','쿠푸왕의 대피라미드','scene=9&light=1&focus=giza'],
 ['H','Makkah','메카 로열 클록 타워','scene=9&light=1&focus=makkah'],
 ['J','Plazas','사막 위에 놓인 광장들','scene=9&light=1'],
 ['M','Petronas','페트로나스 트윈 타워 외벽','scene=9&light=1&focus=petronas']
]
assert.deepEqual(frames.map(f=>f[0]).sort(),Object.keys(report.renders).sort())
assert.equal(new Set(frames.map(f=>f[0])).size,18)
mkdirSync(dest,{recursive:true})
const hasWeb=existsSync(resolve(dest,'../Skyline.html'))
const photos=frames.map(([id,name,title,params])=>{
  const item=report.renders[id]
  const {file,width,height,sha256,camera,scene,percent}=item
  assert(/^(0[1-4]|[A-R])\.png$/.test(file)&&camera.startsWith(id+' ')&&percent===100)
  const input=resolve(source,file),png=readFileSync(input)
  assert.equal(createHash('sha256').update(png).digest('hex'),sha256)
  assert.equal(png.readUInt32BE(16),width)
  assert.equal(png.readUInt32BE(20),height)
  const src=id+'-'+name+'.png'
  writeFileSync(resolve(dest,src),png)
  const jpeg=execFileSync('ffmpeg',['-v','error','-threads','1','-i',input,'-frames:v','1',
    '-vf','scale=384:-2:flags=lanczos','-q:v','3','-c:v','mjpeg','-f','image2pipe','-'])
  return {id,src,title,width,height,scene,camera,file,sha256,
    view:hasWeb?'../Skyline.html?'+params:null,thumb:'data:image/jpeg;base64,'+jpeg.toString('base64')}
})
const template=readFileSync(new URL('album.html',import.meta.url),'utf8')
assert.equal(template.split('/*FRAMES*/[]').length,2)
const html=template.replace('/*FRAMES*/[]',()=>JSON.stringify(photos).replaceAll('<','\\u003c'))
writeFileSync(resolve(dest,'index.html'),html)
const manifest={studio:report.sha256,photos:photos.map(({thumb,...record})=>record)}
writeFileSync(resolve(dest,'photos.json'),JSON.stringify(manifest,null,2)+'\n')
console.log(photos.length,'original PNGs verified. 3D links enabled:',hasWeb)

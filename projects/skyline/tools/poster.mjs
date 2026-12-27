// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Render the live meshes at two pixels per metre with a labelled elevation for print.
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {delivery} from './paths.mjs'

const [port,output,report]=process.argv.slice(2)
assert.ok(Number(port),'Expected the port of the local Skyline dev server')
const file=resolve(output||resolve(delivery,'Skyline-20.png'))
const workspace=resolve(process.env.SKYLINE_CAPTURE_KIT??'../../projects/golden-temple')
const require=createRequire(pathToFileURL(resolve(workspace,'package.json')))
const {default:puppeteer}=await import(require.resolve('puppeteer-core'))
const chrome=process.env.CHROME_PATH||(await import(pathToFileURL(resolve(workspace,'tools/lib/chrome.mjs')))).findChrome()
const browser=await puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking']})
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await page.setViewport({width:1500,height:800})
  await page.goto('http://127.0.0.1:'+Number(port)+'/?scene=9&view=compare')
  await page.waitForFunction(()=>document.body.dataset.state==='ready',{timeout:45000})
  const result=await page.evaluate(async()=>{
    await document.fonts.ready
    const entry=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/main.ts'))
    const {studio:w}=await import(entry.name)
    if(!w?.compiled||w.busy||w.visible.length!==20)throw Error('Live renderer not ready')
    w.freeze=true
    const W=7200,H=2280,ground=1960,k=2
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const g=canvas.getContext('2d',{alpha:false}),list=w.visible
    const rig=w.rig
    rig.surveyMode=true
    rig.resize(W,H);rig.reset(true)
    Object.assign(rig.frame,{x:0,y:(ground-H/2)/k,z:0,tilt:0,shift:0,span:H/k,yaw:0})
    // Extra room for the pyramid, twins and other wide footprints. Do not scale meshes.
    const columns=list.map(m=>Math.max(230,(m.size.x+20)*k))
    const start=202,end=W-105,extra=(end-start-columns.reduce((a,b)=>a+b,0))/columns.length
    if(extra<0)throw Error('Unexpected model widths')
    let left=start
    const sections=list.map((m,i)=>{
      const width=columns[i]+extra,x=left+width/2
      m.place((x-W/2)/k)
      left+=width
      return {x,width}
    })
    rig.advance(0,false)
    w.desert.fields.sun.value.set(-.411,.133,-.942).normalize()
    w.desert.layout(list.map(b=>[b.origin.value,b.size.x,b.size.z]),0,(end-start)/k,829.8)
    w.renderer.setDrawingBufferSize(W,H,1)
    w.desert.draw(rig.current,8.4)
    if(w.canvas.width!==W||w.canvas.height!==H)throw Error('Unsupported drawing buffer size')
    g.drawImage(w.canvas,0,0)
    const sans=(size,weight=550)=>weight+' '+size+'px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif'
    const white='#fff9eb',ink='#152834'
    const stroke=(x,y,u,v,color,width=1)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
      g.lineWidth=width;g.strokeStyle=color;g.stroke()
    }
    const print=(s,x,y,f,color,anchor='center',tracking=0)=>{
      g.font=f;g.textAlign=anchor;g.fillStyle=color
      g.letterSpacing=tracking+'px'
      g.fillText(s,x,y)
      g.letterSpacing='0px'
    }
    const fade=(top,bottom,colors)=>{
      const grad=g.createLinearGradient(0,top,0,bottom)
      colors.forEach(([p,c])=>grad.addColorStop(p,c))
      g.fillStyle=grad;g.fillRect(0,top,W,bottom-top)
    }
    fade(0,485,[[0,'#0b202d69'],[1,'#0b202d00']])
    fade(ground,H,[[0,'#170e0800'],[.43,'#2218168f'],[1,'#171619ec']])
    // A horizontal register across the field. Tip markers are taken from actual projected vertices.
    const ruler=147
    for(let h=0;h<=800;h+=20){
      const y=ground-k*h
      const major=h%100===0
      const color=h>580?white:ink
      stroke(ruler,y,ruler+(major?32:14),y,color,major?2.4:1.3)
      if(major){
        g.save()
        if(h)g.setLineDash([4,10])
        stroke(ruler+32,y,W-93,y,h?(h>580?'#fff6e35c':'#26394142'):'#352b238c',h?1.6:2.7)
        g.restore()
        print(String(h),ruler-16,y+11,sans(31,480),color,'right')
      }
    }
    stroke(ruler,ground,ruler,ground-1660,'#27333a8a',2)
    print('m',ruler-14,ground-1659,'italic 40px Georgia,serif',white,'right')
    print('Skyline',112,205,'italic 158px Georgia,serif',white,'left',-5)
    stroke(704,106,704,205,'#fff9eb97',2)
    print('세계 건축물 높이 비교',753,159,sans(60,630),white,'left',-1.4)
    print('20  LANDMARKS     /     6  CONTINENTS',756,211,sans(26,540),white,'left',4.1)
    stroke(1517,106,1517,205,'#fff9eb97',2)
    print('정면 투영    /    1 m = 2 px',1569,146,sans(32,540),white,'left')
    stroke(1570,194,1770,194,white,2.5)
    for(let j=0;j<=10;j++)stroke(1570+20*j,194-(j%5?11:24),1570+20*j,194,white,j%5?1.4:2.5)
    print('100 m',1796,200,sans(30,490),white,'left')
    const short={
      giza:['쿠푸왕의 대피라미드'],empire:['엠파이어','스테이트 빌딩'],
      tokyo:['도쿄 타워'],ben:['엘리자베스','타워'],santiago:['그란 토레','산티아고'],
      petronas:['페트로나스','트윈 타워'],one:['원 월드','트레이드 센터'],
      makkah:['메카 로열','클록 타워'],skytree:['도쿄','스카이트리']
    }
    const marks=[]
    for(const [i,m] of list.entries()){
      const b=m.meta,{x,width}=sections[i]
      const tip=rig.point(m.origin.value+m.tip.x,m.tip.y,m.tip.z)
      const rows=short[b.id]??[b.name]
      const h=tip.y,py=h-66-(['ben','liberty'].includes(b.id)?58:0)
      if(Math.abs(ground-k*b.height-h)>.001)throw Error('Elevation error at '+b.id)
      const light=b.height>=590||b.id==='rio'
      const color=light?white:ink
      g.save()
      g.shadowColor=light?'#15242cd3':'#fff4dbce';g.shadowBlur=10
      g.font=sans(34,680)
      const vs=Math.min(34,Math.floor((width-12)*34/Math.max(...rows.map(s=>g.measureText(s).width))))
      const top=py-(rows.length-1)*40-55
      for(const [j,row] of rows.entries())print(row,x,top+j*40,sans(vs,680),color,'center',-.42)
      print(b.height+' m',x,py,sans(41,540),color,'center',-.32)
      const y1=py+16,y2=h-13
      stroke(x,y1,tip.x,y2,color,2.2)
      g.beginPath();g.arc(tip.x,y2,5.5,0,Math.PI*2);g.fillStyle=color;g.fill()
      g.restore()
      if(i)stroke(x-width/2,ground+72,x-width/2,ground+157,'#fff8ed64',1.4)
      print(b.city,x,ground+101,sans(32,680),white)
      print(b.country,x,ground+147,sans(26,490),'#ffefcf')
      marks.push({id:b.id,city:b.city,name:b.name,height:b.height,base:ground,tip:[tip.x,tip.y],label:[x,top],fontSize:vs})
    }
    stroke(111,ground+205,W-112,ground+205,'#fff8ed60',1.8)
    print('지면에서 안테나와 첨탑을 포함한 최고점까지 비교했습니다. 조각상은 받침대를 포함하며, 산의 높이는 제외합니다.',115,H-48,sans(30,510),white,'left')
    print('© 2026 AIB Inc.    /    www.aib.vote         ·         모델 출처와 개별 저작자 표기는 SOURCE_NOTICE.md 참고',W-114,H-48,sans(27,460),white,'right')
    return {png:canvas.toDataURL('image/png').split(',')[1],proof:{width:W,height:H,pixelsPerMetre:k,models:marks}}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.proof.models.length,20)
  const bytes=Buffer.from(result.png,'base64')
  await mkdir(dirname(file),{recursive:true})
  await writeFile(file,bytes)
  if(report)await writeFile(report,JSON.stringify(result.proof,null,2)+'\n')
  console.log('Poster ·',file,bytes.length,'bytes',result.proof.models.length,'labels')
}finally{await browser.close()}

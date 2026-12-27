// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {launch} from './camera.mjs'
import assert from 'node:assert/strict'
const sizes=[[320,568],[360,640],[375,667],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[820,1180],[1024,768],[1130,612],[1280,720],[1440,900],[1920,1080],[2560,1440],[3440,1440]]
const browser=await launch()
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||4238)+'/?studio')
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  let mismatches=0,clipped=0
  for(const [width,height] of sizes){
    await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<900,hasTouch:width<900})
    await page.waitForFunction(()=>document.body.dataset.ready==='true')
    const report=await page.evaluate(async()=>{
      const {rig,trial,drop,resize,desk,markers}=window.pisaStudio
      const {objects,heights}=await import('/src/physics.ts')
      markers.guides.flags.pins=true
      const failures={},count={}
      const layout=new Set()
      const set=new Set(['square','top','follow','ground','sky'])
      const groups=[...[1,2,3,4].map(n=>objects.slice(0,n)),
        [objects[7]],[objects[0],objects[1],objects[7]],[objects[7],objects[1],objects[2],objects[0]]]
      for(const bodies of groups)for(const height of heights)for(const air of [false,true]){
        const size=bodies.length
        trial.configure({bodies,height,air})
        if(height===heights[0]&&!air){
          drop.place(trial);desk.configure();resize()
          // Only projected coordinates are inspected in this sweep.
          markers.resize(1,1,1)
        }
        for(const sel of ['#desk','#tools','#views','.chamber','.launch','#medium','#roster','.reading','#play','#more','#choose']){
          for(const el of document.querySelectorAll(sel)){
            const rect=el.getBoundingClientRect()
            if(rect.left<-.2||rect.right>innerWidth+.2||rect.bottom>innerHeight+.2||el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+3)layout.add(sel)
          }
        }
        for(const view of set){
          rig.select(view,true)
          const observer=view==='top'||view==='ground'
          // In addition to the common shots, check each individual impact
          // and the ground fracture immediately following it.
          const arrivals=observer?trial.run.tracks.flatMap(t=>[t.duration,t.duration+.08]):[]
          for(const time of new Set([0,trial.run.first*.86,trial.run.first,trial.run.duration*.6,trial.run.duration,trial.run.tracks[0].motion.contacts[0].apex,trial.run.tracks.at(-1).motion.contacts[0].apex,trial.run.stop,...arrivals])){
            trial.seek(time);drop.move(trial);rig.update(.016)
            const point=rig.frame
            markers.draw(rig,drop,trial)
            for(const {x,y} of markers.pins){
              const radius=innerWidth<730?10:12,key='marker-'+view
              const margin=Math.min(x-point.left,innerWidth-x,y-point.top,point.bottom-y)
              if(margin<radius-.1){
                count[key]=(count[key]||0)+1
                if(!failures[key]||failures[key].margin>margin)failures[key]={margin:Math.round(margin),x:Math.round(x),y:Math.round(y),size,height,t:time.toFixed(2)}
              }
            }
            // The fixed observers can see a limited arc. A high bounce or
            // a drifting feather can be outside it while the striking body
            // fills the frame. The floating views must show the whole group.
            const eye=rig.lens.position
            const angles=drop.bodies.map(({position:p})=>Math.asin((eye.y-p.y)/eye.distanceTo(p)))
            const together=Math.max(...angles)-Math.min(...angles)<.16
            const leading=Math.max(...angles)
            for(const [i,{position}] of drop.bodies.entries()){
              // Once the other subjects have come to rest, the standard
              // lens centres on the only body still flying.
              if(rig.optical>0&&i!==rig.subject)continue
              if(observer&&!rig.optical&&!together&&time>0&&time<trial.run.stop){
                const t=trial.run.tracks[i]
                const impact=Math.abs(time-t.duration)<.1
                const descent=time<=trial.run.first&&t.duration<=trial.run.first+.12
                const late=time>trial.run.first+3.5&&time<=t.duration
                const ground=leading-angles[i]<.075&&time<trial.run.first+1.35
                if(!impact&&!descent&&!late&&!ground)continue
              }
              const p=position.clone().project(rig.lens),x=(1+p.x)*innerWidth/2,y=(1-p.y)*innerHeight/2
              const margin=Math.min(x-point.left,innerWidth-x,y-point.top,point.bottom-y)
              if(bodies[i].id==='marble'){
                const v=drop.bodies[i].geometry.attributes.position
                for(let n=0;n<v.count;n+=11){
                  p.fromBufferAttribute(v,n).applyMatrix4(drop.bodies[i].matrix).project(rig.lens)
                  const edgeX=(1+p.x)*innerWidth/2,edgeY=(1-p.y)*innerHeight/2
                  if(Math.min(edgeX-point.left,innerWidth-edgeX,edgeY-point.top,point.bottom-edgeY)<0||Math.abs(p.z)>1){
                    const key=view+'-marble'
                    count[key]=(count[key]||0)+1
                    failures[key]??={edgeX,edgeY,size,height,t:time.toFixed(3)}
                    break
                  }
                }
              }
              if(margin<10||Math.abs(p.z)>1){
                count[view]=(count[view]||0)+1
                if(!failures[view]||failures[view].margin>margin)failures[view]={margin:Math.round(margin),x:Math.round(x),y:Math.round(y),size,height,t:time.toFixed(2)}
              }
            }
          }
        }
      }
      // Real HUD bounds and the deforming mesh, both at the start and
      // after the time slider and the result card have appeared.
      trial.configure({air:true,bodies:objects.slice(0,3),height:heights[0]})
      drop.place(trial);desk.configure()
      for(const view of ['top','ground']){
        rig.select(view,true,2);desk.sync()
        const feather=drop.bodies[2],pos=feather.geometry.attributes.position,p=feather.position.clone()
        const rect=id=>document.getElementById(id).getBoundingClientRect()
        for(let i=0;i<=40;i++){
          trial.seek(i*trial.run.stop/40);drop.move(trial);desk.paint()
          if(!i||i===1||i===40)resize()
          rig.update(0)
          const pad=rect('walkPad')
          if(!!pad.width!==(view==='ground'))layout.add('pad-visibility')
          if(pad.width){
            if(pad.left<0||pad.right>innerWidth||pad.top<0||pad.bottom>innerHeight)layout.add('pad-bounds')
            for(const id of ['desk','views','result','tools']){
              const b=rect(id)
              if(b.width&&b.left<pad.right&&b.right>pad.left&&b.top<pad.bottom&&b.bottom>pad.top)layout.add('pad-'+id)
            }
          }
          const {left,top,bottom}=rig.frame
          for(let j=0;j<pos.count;j+=7){
            p.fromBufferAttribute(pos,j).applyMatrix4(feather.matrix).project(rig.lens)
            const x=(1+p.x)*innerWidth/2,y=(1-p.y)*innerHeight/2
            if(x<=left||x>=innerWidth||y<=top||y>=bottom||Math.abs(p.z)>1
                ||pad.width&&x>=pad.left&&x<=pad.right&&y>=pad.top&&y<=pad.bottom){
              layout.add(view+'-feather')
              break
            }
          }
        }
      }
      return {layout:[...layout],count,failures}
    })
    if(report.layout.length||Object.keys(report.count).length)console.log(width+'x'+height,JSON.stringify(report))
    mismatches+=report.layout.length
    clipped+=Object.values(report.count).reduce((a,b)=>a+b,0)
  }
  console.log(sizes.length,'viewports,',mismatches,'layout faults,',clipped,'clipped centres or markers')
  assert.equal(mismatches+clipped,0)
}finally{await browser.close()}

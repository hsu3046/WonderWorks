// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reconstruct the same meshes and projection matrices that the artwork uses.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Box3,Vector3} from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {workflow} from './assemble.mjs'
globalThis.matchMedia=()=>({matches:true})
const api=await workflow(),{atlas,presets,assemble,Rig}=api
const records=JSON.parse(readFileSync('tools/models.json','utf8'))
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const rig=new Rig(),models=[],report={files:0,models:[],pairs:0,projections:0,peakPixelError:0}
try{
  assert.equal(atlas.length,20)
  assert.equal(api.sceneOrder[0],api.startScene)
  assert.equal(new Set(api.sceneOrder).size,presets.length)
  assert.deepEqual(presets[api.startScene].ids,atlas.map(m=>m.id))
  const plates=new Set()
  assert.equal(records.length,14)
  assert.equal(new Set(atlas.map(b=>b.id)).size,20)
  for(const a of records){
    assert.equal(a.license,'CC BY 4.0')
    assert.equal(hash('public/models/'+a.id+'.glb'),a.outputSha256,a.id)
    report.files++
  }
  assert.equal(hash('public/models/makkah.glb'),'81c9305bd8b5f7219b4a9a1e7da2c4c000f3a8dfdb56d045530422873637a267')
  assert.equal(hash('public/sand.jpg'),'e72144f9d7b81bdb7bbdb34222b53431738dcef79346dd89412d2abd541e4d30')
  assert.equal(readFileSync('public/skyline.mp4').toString('ascii',4,8),'ftyp')
  report.files+=3
  const sky=JSON.parse(readFileSync('tools/night.json','utf8'))
  for(const [path,digest] of Object.entries(sky.data)){
    assert.equal(hash('public/night/'+path),digest,path)
    report.files++
  }
  const rigs=JSON.parse(readFileSync('tools/lighting.json','utf8'))
  report.floodlights={}
  for(const [id,n] of Object.entries({eiffel:112,tokyo:64,skytree:78})){
    const r=rigs[id],bytes=readFileSync('public/night/'+r.file)
    assert.equal(r.list.length,n)
    assert.equal(r.sha256,sky.data[r.file])
    assert.equal(bytes.readUInt32BE(16),r.width)
    assert.equal(bytes.readUInt32BE(20),r.height)
    assert.equal(r.width,r.cols*r.tile)
    assert.equal(r.height,Math.ceil(n/r.cols)*r.tile)
    const rows=new Uint16Array(320)
    for(const b of r.list){
      const [x,h,z]=b.axis,dy=Math.hypot(x,z)*b.slope
      assert.ok(Math.abs(Math.hypot(...b.axis)-1)<.00001)
      assert.ok(b.p.every(Number.isFinite)&&b.extent>0&&b.slope>0&&b.output>0)
      for(let y=0;y<rows.length;y++){
        if(2*y+2>b.p[1]+Math.min(0,h-dy)*b.extent&&2*y<b.p[1]+(h+dy)*b.extent)rows[y]++
      }
    }
    const maxPerRow=Math.max(...rows)
    assert.ok(maxPerRow<=80)
    report.floodlights[id]={count:n,maxPerRow}
  }
  const packed=readFileSync('public/night/catalogue.bin')
  assert.equal(packed.toString('ascii',0,4),'SKY3')
  const sizes=[4,8,12].map(i=>packed.readUInt32LE(i))
  assert.deepEqual(sizes,[5044,743,88])
  assert.deepEqual(sizes,[sky.stars,sky.segments,new Set(sky.figures).size])
  assert.ok(['Ori','Tau','UMa','Cas','Cyg','Cru'].every(c=>sky.figures.includes(c)))
  assert.equal(packed.length,16+sky.stars*12+sky.segments*16)
  const matrix=api.equatorialToWorld()
  assert.ok(Math.abs(matrix.determinant()-1)<1e-9)
  const seen=new Set(),anchors=new Set(),belt=[]
  for(let i=0;i<sky.stars+sky.segments*2;i++){
    const at=i<sky.stars?16+12*i:16+sky.stars*12+8*(i-sky.stars)
    const ra=packed.readInt32LE(at)/1e4,dec=packed.readInt32LE(at+4)/1e4
    assert.ok(Math.abs(ra)<=180&&Math.abs(dec)<=90)
    const key=ra+','+dec
    if(i<sky.stars){
      seen.add(key)
      const mag=packed.readInt16LE(at+8)/100
      assert.ok(mag>=-1.5&&mag<=6)
      if([85.1897,84.0534,83.0017].includes(ra)){
        const h=ra*Math.PI/180,l=dec*Math.PI/180
        const v=new Vector3(Math.cos(h)*Math.cos(l),Math.sin(h)*Math.cos(l),Math.sin(l)).applyMatrix3(matrix)
        assert.ok(v.y>.12&&v.z<-.80&&v.x<0)
        belt.push({ra,dec,mag,altitude:Math.asin(v.y)*180/Math.PI})
      }
    }else anchors.add(key)
  }
  assert.equal(belt.length,3)
  assert.equal(anchors.size,757)
  const common=[...anchors].filter(k=>seen.has(k)).length
  assert.equal(common,754)
  report.sky={stars:sky.stars,figures:sky.figures.length,segments:sky.segments,anchors:anchors.size,inCatalogue:common,belt}
  const layers=JSON.parse(readFileSync('tools/courses.json','utf8')).millimetres
  assert.equal(layers.length,203)
  assert.ok(layers.every(v=>Number.isInteger(v)&&v>=300&&v<2000))
  report.layers={courses:layers.length,sum:layers.reduce((a,b)=>a+b),units:'mm'}
  const scans=JSON.parse(readFileSync('tools/surfaces.json','utf8'))
  assert.equal(Object.keys(scans).length,18)
  for(const [path,scan] of Object.entries(scans)){
    assert.equal(hash('public/surfaces/'+path),scan.sha256,path)
    report.files++
  }
  const distances=JSON.parse(readFileSync('tools/distance.json','utf8'))
  const indices=readFileSync('public/distance.bin')
  assert.equal(hash('public/distance.bin'),distances.sha256)
  assert.equal(indices.length,distances.bytes)
  assert.equal(distances.version,1)
  assert.deepEqual(Object.keys(distances.models),atlas.map(m=>m.id))
  await MeshoptDecoder.ready
  report.files++
  const geom=report.distance={bytes:indices.length,parts:0,fullTriangles:0,farTriangles:0,maxExtentErrorMetres:0}
  let head=0
  for(const meta of atlas){
    const {model}=await assemble(meta)
    for(const mesh of model.group.children){
      const g=mesh.geometry,triangles=(g.index?.count??g.attributes.position.count)/3
      geom.fullTriangles+=triangles;geom.farTriangles+=triangles
    }
    const entries=distances.models[meta.id]
    assert.equal(new Set(entries.map(s=>s.part)).size,entries.length)
    for(const {part,material,vertices,full,far,start,length} of entries){
      const mesh=model.group.children[part],g=mesh.geometry,p=g.attributes.position
      assert.equal(mesh.name,material)
      assert.equal(p.count,vertices)
      assert.equal(g.index.count,full)
      assert.ok(far>0&&far<full&&far%3===0)
      assert.equal(start,head)
      head+=length
      const Index=vertices<65535?Uint16Array:Uint32Array
      const decoded=new Index(far)
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(decoded.buffer),far,Index.BYTES_PER_ELEMENT,indices.subarray(start,head))
      let low=Infinity,high=-Infinity
      for(const i of decoded){
        assert.ok(i<vertices)
        const y=p.getY(i)
        low=Math.min(low,y);high=Math.max(high,y)
      }
      const extentError=Math.max(Math.abs(low-g.boundingBox.min.y),Math.abs(high-g.boundingBox.max.y))
      assert.ok(extentError<=.0005,meta.id+' '+material+' changed its height')
      geom.maxExtentErrorMetres=Math.max(geom.maxExtentErrorMetres,extentError)
      geom.parts++;geom.farTriangles-=(full-far)/3
    }
    const bounds=new Box3().setFromObject(model.group,true)
    const v=meta.height,err=Math.max(Math.abs(bounds.min.y),Math.abs(bounds.max.y-v))
    assert.ok(err<.0001,meta.name+' has erroneous bounds')
    assert.ok(meta.levels.every(([h])=>h>=0&&h<=v))
    assert.ok(new URL(meta.ref).protocol==='https:')
    assert.ok(!models.length||models.at(-1).meta.height<v)
    const png=readFileSync('public/plates/'+meta.id+'.png')
    plates.add(createHash('sha256').update(png).digest('hex'))
    assert.equal(png.readUInt32BE(16),120)
    assert.equal(png.readUInt32BE(20),180)
    report.files++
    const parts=new Set(model.group.children.map(c=>c.name))
    for(const k of parts)assert.ok(api.palette[k],meta.name+' has no finish for '+k)
    assert.ok(meta.id==='giza'?parts.has('khufu')&&parts.has('core'):parts.has('paving')&&parts.has('bedrock'))
    if(meta.id==='giza'){
      const rock=model.group.children.find(m=>m.name==='khufu').geometry
      const color=rock.attributes.color
      assert.ok(color.normalized&&color.count===rock.attributes.position.count)
      assert.ok(new Set(color.array.subarray(0,800)).size>20)
      assert.ok(rock.index.count>900000*3&&parts.has('outcrop')&&parts.has('recess'))
      assert.ok(meta.levels.some(([h])=>h===17))
      report.layers.reliefTriangles=rock.index.count/3
      report.layers.displayHeightMetres=v
    }
    assert.ok(Math.abs(model.group.position.y)<.001,meta.name+' site datum')
    model.bounds=bounds
    model.limits=[bounds.min.x,bounds.max.x]
    report.models.push({id:meta.id,metres:v,baseline:bounds.min.y,tip:bounds.max.y,parts:model.group.children.length})
    models.push(model)
  }
  assert.equal(head,indices.length)
  assert.ok(geom.farTriangles<geom.fullTriangles*.5)
  assert.equal(plates.size,20)
  for(const p of presets){
    assert.equal(p.ids.length,new Set(p.ids).size)
    assert.deepEqual(atlas.filter(b=>p.ids.includes(b.id)).map(b=>b.id),p.ids)
  }
  const screens=[[1440,900],[1920,1080],[1024,768],[390,844],[320,568],[852,393]]
  const errors=[]
  // Test the default perspective, including every rotated plaza corner.
  // Tip labels and a correct count in the DOM alone cannot detect cropping.
  report.opening=[]
  for(const [w,h] of [...screens,[3440,1440],[768,1024],[393,852],[320,840]]){
    rig.resize(w,h)
    rig.surveyMode=false
    rig.arrange(models,null,true)
    rig.advance(0,false)
    let minX=w,maxX=0,minY=h,maxY=0
    for(const m of models){
      const {min,max}=m.bounds
      for(const x of [min.x,max.x])for(const z of [min.z,max.z])for(const y of [0,max.y]){
        const p=rig.point(m.origin.value+x,y,z)
        if(p.behind||p.x<0||p.x>w||p.y<0||p.y>h)errors.push(['opening',m.meta.id,w,h,p])
        minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y)
      }
    }
    report.opening.push({w,h,count:models.length,minX,maxX,minY,maxY})
  }
  report.drag=[]
  for(const hz of [30,60,120]){
    const r=new Rig()
    r.reduced={matches:false}
    r.resize(1440,900)
    r.arrange(models,null,true)
    r.advance(0,false)
    const begin=r.frame.yaw
    for(let i=0;i<hz;i++){
      if(i<hz/2)r.drag(240/hz,0,false)
      r.advance(1/hz,false)
    }
    assert.equal(r.moving,false)
    assert.ok(Math.abs(r.frame.yaw-begin+.00252*120)<1e-8)
    report.drag.push({hz,degrees:(r.frame.yaw-begin)*180/Math.PI})
  }
  const project=(group,w,h,tips)=>{
    rig.resize(w,h)
    rig.surveyMode=true
    rig.arrange(group,null,true,tips)
    rig.advance(0,false)
    const ground=rig.point(0,0).y,ppm=h/rig.span
    let prev=-Infinity
    for(const b of group){
      const x=b.origin.value
      const projected=rig.point(x+b.tip.x,b.tip.y,b.tip.z)
      const delta=Math.abs((ground-projected.y)-ppm*b.meta.height)
      report.peakPixelError=Math.max(report.peakPixelError,delta)
      if(x+b.limits[0]<prev-.001)errors.push(['overlap',group.map(b=>b.meta.id),prev-x-b.limits[0],w,h,tips])
      prev=x+b.limits[1]
      if(projected.x<0||projected.x>w||projected.y<0||projected.y>h||projected.behind)
        errors.push(['framing',group.map(b=>b.meta.id),projected,w,h,tips])
      assert.ok(delta<.001,b.meta.id+' scale')
    }
    report.projections++
  }
  for(let i=0;i<models.length;i++)for(let j=i+1;j<models.length;j++){
    report.pairs++
    for(const [w,h] of screens)for(const zoom of [false,true])project([models[i],models[j]],w,h,zoom)
  }
  for(const p of presets)for(const [w,h] of screens)project(models.filter(m=>p.ids.includes(m.meta.id)),w,h,false)
  report.screens=screens
  if(errors.length)console.log('Failed',errors.length,errors.slice(0,10))
  assert.equal(errors.length,0)
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n')
  console.log('PASS',report.files,'assets',models.length,'landmarks',report.pairs,'pairs',report.projections,'view tests')
} finally {
  models.forEach(b=>b.dispose())
  await api.close()
}


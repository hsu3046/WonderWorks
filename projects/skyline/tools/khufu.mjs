// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Re-profile the outer surface of ianicolo's CC BY scan using the measured
// NE course intervals. The individual stone boundaries are reconstructed.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {BufferGeometry,Float32BufferAttribute} from 'three'
const {millimetres}=JSON.parse(readFileSync(new URL('./courses.json',import.meta.url),'utf8'))
const clamp=(a,b,x)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const height=138.8,base=115.18
const radius=h=>base*(1-h/146.55)
const step=height/millimetres.reduce((a,b)=>a+b,0)
const rotate=(k,x,z)=>[[x,z],[z,-x],[-x,-z],[-z,x]][k]

// Sample the original UV colours once at conversion time. Discard photographed
// illumination and shadows but retain broad, non-repeating mineral variation.
function survey(parts,raw){
  const j=raw.readUInt32LE(12)
  const gltf=JSON.parse(raw.subarray(20,j+20).toString())
  const bytes=gltf.bufferViews[gltf.images[0].bufferView],start=28+j+(bytes.byteOffset||0)
  const photo=execFileSync('ffmpeg',['-v','error','-threads','1','-i','pipe:0','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],
    {input:raw.subarray(start,start+bytes.byteLength),maxBuffer:4*1024*1024})
  if(photo.length!==3*1024*1024)throw Error('Unexpected Giza photogrammetry atlas resolution')
  const stride=244,rows=145,fields=new Float32Array(4*stride*rows*4)
  for(const part of parts){
    const p=part.g.attributes.position,uv=part.g.attributes.uv
    // Undo the residual shear and orientation of the isolated crop. Preserve
    // depressions and ridges in the surface instead of projecting a flat tile.
    for(const i of new Set(part.ix)){
      const h=p.getY(i),x=p.getX(i)+h*.064,z=p.getZ(i)+1.45-h*.054
      const a=x+z*.029,b=z-x*.029
      const face=Math.abs(b)>Math.abs(a)?(b>0?0:2):(a>0?1:3)
      const [u,v]=rotate((4-face)%4,a,b)
      const depth=v-(112.2-.779*h)
      const tx=clamp(0,1023,Math.floor(uv.getX(i)*1024))
      const ty=clamp(0,1023,Math.floor(uv.getY(i)*1024))
      const m=3*(ty*1024+tx)
      const luma=.28*photo[m]+.6*photo[m+1]+.12*photo[m+2]
      const j=4*((rows*face+Math.round(h))*stride+122+Math.round(u))
      fields[j]+=clamp(-1.71,1.25,depth)
      fields[j+1]+=clamp(-1,1,(luma-103)/49)
      fields[j+2]+=clamp(-1,1,(photo[m]-photo[m+2]-19)/23)
      fields[j+3]++
      p.setXYZ(i,clamp(-base,base,a*.994),h*.988,clamp(-base,base,b*.994))
    }
    part.kind='core'
  }
  return (face,x,h)=>{
    const baseIndex=4*((face*rows+Math.round(h))*stride+122+Math.round(x))
    let r=0,c=0,t=0,w=0
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
      if(h+dy<-.49||h+dy>139.5)continue
      const q=baseIndex+4*(dy*stride+dx)
      const weight=1/(.83+dx*dx+dy*dy)**1.66
      r+=fields[q]*weight;c+=fields[q+1]*weight;t+=fields[q+2]*weight;w+=fields[q+3]*weight
    }
    return [r/(w+.11),c/(w+.18),t/(w+.18)]
  }
}

export function weatheredCourses(parts,raw){
  if(millimetres.length!==203||millimetres.some(d=>d<400||d>1600))throw Error('Invalid Giza survey')
  const scan=survey(parts,raw)
  let seed=40551
  const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const signed=()=>2*rng()-1
  const noise=(x,y,z)=>.5*Math.sin(x*.157+y*.319+z)+.29*Math.sin(.046*x-.121*y-z*3.)+.21*Math.cos(.427*x+.27*y-z)
  const pos=[],rgb=[],norm=[],idx=[]
  let stones=0
  // Columns across a block carry a battered riser, a worn upper edge and
  // the tread behind it. Dark, inset end columns form the individual joints.
  const vertex=(face,x,y,z,b,nx,ny,nz,tint)=>{
    const [px,pz]=rotate(face,x,z),[a,c]=rotate(face,nx,nz)
    const scale=1/Math.hypot(a,ny,c)
    pos.push(clamp(-base,base,px),clamp(0,height,y),clamp(-base,base,pz))
    norm.push(a*scale,ny*scale,c*scale)
    rgb.push(clamp(.012,1,b*(1+.043*tint)),clamp(.012,1,b*(.761+.026*tint)),clamp(.012,1,b*(.506-.034*tint)))
  }
  const joint=(a,b,n)=>{
    for(let k=0;k<n;k++)idx.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1)
  }
  const edgeWear=(h,side,q)=>{
    const edge=(side+(q>0?1:0))%4
    return Math.min(h*.097,Math.max(0,.342+.17*Math.sin(h*.758+edge*3)+.119*Math.cos(h*2.63+edge)+.021*Math.max(0,h-121)))
  }
  let h=0
  for(const [layer,mm] of millimetres.entries()){
    const dh=mm*step,r=radius(h),rNext=radius(h+dh),inset=r-rNext
    const course=.952+.062*signed()+.029*Math.sin(layer*.31)
    for(let side=0;side<4;side++){
      const zones=new Array(Math.round(r*2)+3)
      for(let q=0;q<zones.length;q++)zones[q]=scan(side,q-r,h+.5*dh)
      let x=-r,prior=-1
      while(x<r-1e-5){
        const w0=clamp(.92,4.32,(.66+rng()*1.27+.45*rng()**3)*(1.25+.65*(dh-.5)))
        const width=r-x-w0<.81?r-x:w0
        const spall=rng()**4,chip=rng(),fracture=signed(),sideLoss=.021+.13*rng()**2
        const sink=dh*(.035*signed()-.193*spall)
        const azimuth=.138*signed()
        const chips=rng()**2
        const faceTint=.7*signed(),toe=dh*(-.18+rng()*.34)
        const blockLight=(.679+.167*signed()-.116*chips)*course
        const leftDrop=.07+.48*rng()**2,rightDrop=.072+.45*rng()**2
        const segments=(width>2.56||chips>.64)?3:2
        stones++
        // An outer lip on the bottom courses, and loose sand in stretches
        // of the face, dull the contrast of edges near ground level.
        for(let j=0;j<=segments;j++){
          const a=j===segments||!j?j/segments:(j+signed()*.24)/segments,q=x+width*a
          const u=q+r,s=Math.floor(u),f=u-s
          const field=zones[s],right=zones[s+1]
          const delta=mix(field[0],right[0],f)
          const muted=mix(field[1],right[1],f)
          const warm=mix(field[2],right[2],f)
          const ridge=noise(q,h,side+3)
          const corner=clamp(0,1,(r-Math.abs(q))*.48)
          const wear=edgeWear(h,side,q)
          const missing=clamp(0,1,(noise(q*.47,h*1.63,side+9)-.228)*1.58)
          const trim=wear*(1-corner)
          const near=j===0?1:j===segments?-1:0
          const worn=near!==0?mix(leftDrop,rightDrop,a):.028+.203*rng()**2+.16*spall
          const erosion=clamp(-1.85,.265,.47*delta-.11+.31*ridge+toe-.087*chips-.264*spall-.559*missing)
          const dune=clamp(0,1,(.5+.47*noise(q*.68,h*.49,side))*Math.exp(-h*.079)+.19*ridge)
          let setback=0
          if(side===0){
            const knee=Math.abs(q+7.9)*.96+Math.abs(h-19.1)*.58
            setback=clamp(0,1,(6.15-knee)*.616)*2.93*clamp(0,1,(h-13.33)*.415)
            setback+=clamp(0,1,(2.2-Math.abs(q)-Math.abs(h-7.4)*.63))*1.3
          }
          const depth=r+(erosion-setback)*corner-trim
          const lift=(sink+(.073*signed()+.084*ridge+.081*fracture*(a-.5)-.084*missing)*dh)*corner
          const top=h+dh+Math.min(height-h-dh,lift)
          const v=(near===0?.023*rng():sideLoss+.09*rng())*corner
          const margin=near*(.019+.057*rng())*corner-Math.sign(q)*trim
          const stone=clamp(.128,.899,blockLight*(1+.16*muted+.12*ridge+.036*signed())*(1-.124*setback)+.082*dune)
          const tint=warm*.67+faceTint
          const slope=.217*signed()+azimuth,batter=dh*(.046+rng()*.31+.205*spall)*corner
          const y0=h+Math.min(lift,0)-.47*dh,y1=top-dh*worn
          const i=pos.length/3
          const shade=1-.214*Math.abs(near)*corner
          const back=Math.max(1.791,inset+1.26)
          vertex(side,q+margin,y0,depth-v-.13*corner,stone*(.86+.104*dune)*shade,slope,.048+.32*chip,1,tint)
          vertex(side,q+margin+dh*.061*signed()*corner,y1,depth-v-batter,stone*shade,slope+.173*signed(),.12+.406*chips+.187*missing,1,tint)
          const drop=(.039+dh*worn*(.42+.531*rng()))*corner
          vertex(side,q*(1-drop/r)+margin,top,depth-batter-drop,stone*(.892+.12*ridge),slope,.68+.29*rng(),.48+.4*chip,tint)
          vertex(side,q*(1-back/r)+margin,top-.167*dh,depth-back,stone*.833,slope,1,.113,tint)
          if(prior>=0)joint(prior,i,3)
          prior=i
        }
        x+=width
      }
    }
    h+=dh
  }
  // The surviving summit is truncated. Cap the entire uppermost ledge.
  const r=radius(height),tip=pos.length/3
  for(let i=0;i<4;i++)vertex(i,-r,height-.341,r,.37,0,1,0,.01)
  idx.push(tip,tip+1,tip+2,tip,tip+2,tip+3)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(norm,3))
  g.setAttribute('color',new Float32BufferAttribute(rgb,3))
  console.log('Khufu · 203 courses ·',stones,'reconstructed exterior blocks ·',idx.length/3,'relief triangles')
  return [...parts,{kind:'khufu',g,ix:new Uint32Array(idx)}]
}

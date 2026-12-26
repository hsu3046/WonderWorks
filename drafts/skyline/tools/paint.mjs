// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Standalone glTF has no renderer-specific shader code. Build color, tangent
// normal and packed occlusion / roughness / metallic maps for standard readers.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'

const root='public/surfaces/'
const jpg=(name,bytes)=>({name,bytes,mimeType:'image/jpeg'})
const byte=x=>Math.round(Math.min(255,Math.max(0,x)))
const hash=(x,y)=>(Math.sin(x*33.728+y*79.152)*30473.21+.5)%1*.5+.5
const maps=new Map()
function pixels(name,dimension=1024){
  const file=root+name+'.jpg'
  const rgb=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file,'-frames:v','1','-vf','scale='+dimension+':'+dimension+':flags=area','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{maxBuffer:4*1024*1024})
  if(rgb.length!==dimension**2*3)throw Error(file+' RGB size mismatch')
  return rgb
}
function encode(name,data,size,q=2){
  if(data.byteLength!==size*size*3)throw Error('Invalid texture size')
  return jpg(name,execFileSync('ffmpeg',['-v','error','-threads','1','-filter_threads','1','-f','rawvideo','-pix_fmt','rgb24',
    '-s',size+'x'+size,'-i','pipe:0','-frames:v','1','-pix_fmt','yuvj444p','-f','image2pipe','-vcodec','mjpeg','-threads','1','-q:v',String(q),'pipe:1'],
    {input:data,maxBuffer:5*1024*1024}))
}

// Keep one neutral albedo per stone / alloy family. This avoids duplicating
// photos for different pigments. Normals are the original OpenGL maps.
export function scanned(name){
  if(maps.has(name))return maps.get(name)
  const color=pixels(name+'-color'),arm=pixels(name+'-response')
  const mean=[0,0,0],strength={concrete:.27,granite:.56,pavers:.79,blocks:1,alloy:.6}[name]
  for(let i=0;i<color.length;i++)mean[i%3]+=color[i]
  for(let i=0;i<3;i++)mean[i]/=color.length/3
  for(let i=0;i<color.length;i+=3){
    for(let c=0;c<3;c++)color[i+c]=byte(228*(1.+(color[i+c]/mean[c]-1)*strength))
    // Clamp secondary factors per pixel. glTF multiplies G & B by material values.
    arm[i]=name==='alloy'?255:byte(255*.36+arm[i]*.64)
    arm[i+1]=byte(.843*(.46*255+1.035*arm[i+1]))
    arm[i+2]=255
  }
  const set={
    color:encode(name+' · tinted albedo',color,1024),
    normal:jpg(name+' · OpenGL normal',readFileSync(root+name+'-normal.jpg')),
    orm:encode(name+' · response',arm,1024,3)
  }
  maps.set(name,set)
  return set
}

const samples=512
let spots,marks
export const rows=3,columns=5
export function windows(id,finish,ink){
  const family=finish===16?'entrance':finish===21?'fins':id==='lotte'||id==='petronas'||id==='empire'||id==='shanghai'?id:'vision'
  const key=family+'-'+finish+'-'+ink.toString(16)
  if(maps.has(key))return maps.get(key)
  const color=Buffer.alloc(3*samples*samples),orm=Buffer.alloc(color.length),normal=Buffer.alloc(color.length)
  const silver=family==='lotte',twin=family==='petronas'
  const base=[ink>>16,255&(ink>>8),ink&255]
  const fx=silver?.035:finish===21?.053:.024,fy=twin?.076:finish===6?.094:.016
  spots??=pixels('glass-dust',samples)
  marks??=pixels('glass-streak',samples)
  for(let j=0;j<samples;j++)for(let i=0;i<samples;i++){
    const u=columns*(i+.5)/samples,v=rows*(j+.5)/samples,k=3*(j*samples+i)
    const bay=Math.floor(u),row=Math.floor(v),x=u-bay,y=v-row
    const dx=Math.min(x,1-x),dy=Math.min(y,1-y)
    const frame=dx<fx||dy<fy,edge=dx<fx+.016||dy<fy+.011
    const rand=hash(bay+15,row)
    const apron=dy<(twin?.177:finish===16?.046:.101)
    const dark=apron?.48:y<.19?.71:.97
    const blind=rand>.764&&y<.11+.53*rand
    const facet=.88+.17*rand+.118*y
    const residue=(.74*spots[k]+.26*marks[k])/255
    for(let c=0;c<3;c++){
      const wall=base[c]*facet*dark+(blind?32+(2-c)*9+7*Math.cos(y*181.):0)+11*residue
      color[k+c]=byte(frame?171+c*7+(y<.43?11:0):edge?base[c]*.41:wall)
    }
    orm[k]=edge&&!frame?152:252
    orm[k+1]=byte(frame?76:apron?57:32+rand*13+residue*58)
    orm[k+2]=byte(frame?210:apron?115:family==='entrance'?97:109)
    const wallX=(rand-.5)*3.64+2.75*(x-.5)
    const wallY=(hash(row+6,bay)-.5)*3.6+2.5*(.5-y)
    normal[k]=byte(127.5+(Math.abs(dx-fx)<.011?(x<.5?41:-41):wallX))
    normal[k+1]=byte(127.5+(Math.abs(dy-fy)<.006?(y<.5?-42:42):wallY))
    normal[k+2]=byte(255-((normal[k]-127.5)**2+(normal[k+1]-127.5)**2)/255)
  }
  const set={
    color:encode(key+' · glass',color,samples,1),
    normal:encode(key+' · panel bevels',normal,samples,1),
    orm:encode(key+' · panes and mullions',orm,samples,1)
  }
  maps.set(key,set)
  return set
}

// Split at projection boundaries. Curved facades may share normals but a
// triangle must never interpolate between a side projection and a roof UV.
export function seams(geometry,indices){
  const normal=geometry.attributes.normal
  const count=normal.count,lookup=new Map()
  const axes=new Int8Array(count)
  const extraIndex=[],extraAxis=[]
  const result=new Uint32Array(indices.length)
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const x=normal.getX(a)+normal.getX(b)+normal.getX(c)
    const y=normal.getY(a)+normal.getY(b)+normal.getY(c)
    const z=normal.getZ(a)+normal.getZ(b)+normal.getZ(c)
    const dir=Math.abs(y)>Math.max(Math.abs(x),Math.abs(z))?(y>0?2:-2):
      Math.abs(x)>Math.abs(z)?(x>0?1:-1):(z>0?3:-3)
    for(let j=i;j<i+3;j++){
      const src=indices[j]
      if(axes[src]===0||axes[src]===dir){axes[src]=dir;result[j]=src;continue}
      const token=src*8+dir+3
      if(!lookup.has(token)){
        lookup.set(token,count+extraIndex.length)
        extraIndex.push(src);extraAxis.push(dir)
      }
      result[j]=lookup.get(token)
    }
  }
  const total=count+extraIndex.length
  return {index:total<65536?Uint16Array.from(result):result,total,
    original:i=>i<count?i:extraIndex[i-count],axis:i=>i<count?axes[i]:extraAxis[i-count]}
}


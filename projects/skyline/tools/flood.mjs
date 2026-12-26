// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Rasterise each spotlight's first surface once. The lookup stays in local
// coordinates when the camera moves, or the towers are sorted into a new set.
import {deflateSync,crc32} from 'node:zlib'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {workflow} from './assemble.mjs'
import {rig} from './projectors.mjs'

const size=192,cols=10
const sha=b=>createHash('sha256').update(b).digest('hex')
function png(w,h,bytes){
  function chunk(id,data){
    const result=Buffer.alloc(12+data.length)
    result.writeUInt32BE(data.length);result.write(id,4)
    data.copy(result,8)
    result.writeUInt32BE(crc32(result.subarray(4,-4)),result.length-4)
    return result
  }
  const head=Buffer.alloc(13)
  head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),
    chunk('IDAT',deflateSync(bytes,{level:9})),chunk('IEND',Buffer.alloc(0))])
}
function project(parts,lamp){
  const {p,axis:[x,y,z],extent:reach,slope}=lamp
  const s=Math.hypot(x,y),u=y/s,v=-x/s,w=v*z,t=-u*z
  const k=.5*size/slope
  const buf=new Float32Array(size*size).fill(1/reach)
  const near=.445
  for(const {pos,idx,high,low} of parts){
    if(low>p[1]+reach*(y+s*slope)||high<p[1])continue
    const screen=new Float32Array(pos.length)
    for(let i=0;i<pos.length;i+=3){
      const a=pos[i]-p[0],b=pos[i+1]-p[1],c=pos[i+2]-p[2]
      const d=x*a+y*b+z*c
      screen[i]=u*a+v*b;screen[i+1]=w*a+t*b+s*c;screen[i+2]=d
    }
    // Perspective-correct interpolation of 1/depth. Clip triangles crossing
    // the near plane so lamp brackets behind the lens cannot cover its cone.
    const draw=(a,b,c,d,e,f,g,h,i)=>{
      const az=1/c,bz=1/f,cz=1/i
      const ax=a*k*az+size*.5,ay=b*k*az+size*.5,bx=d*k*bz+size*.5,by=e*k*bz+size*.5,cx=g*k*cz+size*.5,cy=h*k*cz+size*.5
      const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5))
      const maxX=Math.min(size-1,Math.floor(Math.max(ax,bx,cx)-.5)),maxY=Math.min(size-1,Math.floor(Math.max(ay,by,cy)-.5))
      if(maxX<minX||maxY<minY)return
      const du=bx-ax,dv=by-ay,eu=cx-ax,ev=cy-ay,det=du*ev-dv*eu
      if(Math.abs(det)<1e-8)return
      for(let j=minY;j<=maxY;j++)for(let l=minX;l<=maxX;l++){
        const dx=l+.5-ax,dy=j+.5-ay
        const b=(dx*ev-dy*eu)/det,c=(dy*du-dx*dv)/det
        if(b<0||c<0||b+c>1.)continue
        const pixel=j*size+l
        buf[pixel]=Math.max(buf[pixel],az+(bz-az)*b+(cz-az)*c)
      }
    }
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
      const za=screen[a+2],zb=screen[b+2],zc=screen[c+2]
      if(Math.max(za,zb,zc)<near||Math.min(za,zb,zc)>reach)continue
      const clip=slope*Math.max(za,zb,zc)
      if(Math.min(screen[a],screen[b],screen[c])>clip||Math.max(screen[a],screen[b],screen[c])< -clip||
        Math.min(screen[a+1],screen[b+1],screen[c+1])>clip||Math.max(screen[a+1],screen[b+1],screen[c+1])< -clip)continue
      if(Math.min(za,zb,zc)>=near){
        draw(screen[a],screen[a+1],za,screen[b],screen[b+1],zb,screen[c],screen[c+1],zc)
      }else{
        let prev=c
        const points=[]
        for(const k of [a,b,c]){
          const z=screen[k+2],pz=screen[prev+2]
          if((pz>=near)!==(z>=near)){
            const t=(near-pz)/(z-pz)
            points.push([screen[prev]+(screen[k]-screen[prev])*t,screen[prev+1]+(screen[k+1]-screen[prev+1])*t,near])
          }
          if(z>=near)points.push([screen[k],screen[k+1],z])
          prev=k
        }
        for(let l=2;l<points.length;l++)draw(...points[0],...points[l-1],...points[l])
      }
    }
  }
  return buf
}
const api=await workflow()
const manifest={}
try{
  for(const id of ['eiffel','tokyo','skytree']){
    const {model}=await api.assemble(api.atlas.find(b=>b.id===id))
    const list=rig(id),w=cols*size,h=Math.ceil(list.length/cols)*size,stride=1+3*w
    const bytes=Buffer.alloc(h*stride)
    const parts=model.group.children.map(o=>({
      pos:o.geometry.attributes.position.array,idx:o.geometry.index.array,
      low:o.geometry.boundingBox.min.y,high:o.geometry.boundingBox.max.y
    }))
    const reach=[]
    for(const [i,lamp] of list.entries()){
      const depth=project(parts,lamp)
      let blocked=0,hits=0
      for(let k=0;k<depth.length;k++){
        const z=Math.min(65535,Math.round(4096/(depth[k]*lamp.extent))*16)
        if(z<65530)hits++
        if(z<3000)blocked++
        const x=(i%cols)*size+k%size,y=Math.floor(i/cols)*size+Math.floor(k/size)
        const at=stride*y+3*x+1
        bytes[at]=z>>8;bytes[at+1]=z&255
      }
      reach.push([i,+((hits-blocked)/depth.length).toFixed(2),+(blocked/depth.length).toFixed(2)])
    }
    // The PNG stores 12-bit linear range in R and G. Row-wise prediction
    // keeps unobstructed areas and planar faces small in the offline file.
    for(let j=0;j<h;j++){
      const start=j*stride
      bytes[start]=1
      for(let k=stride-1;k>=4;k--)bytes[start+k]-=bytes[start+k-3]
    }
    const path=id+'.png',map=png(w,h,bytes)
    writeFileSync('public/night/'+path,map)
    manifest[id]={file:path,sha256:sha(map),width:w,height:h,tile:size,cols,list}
    console.log(id,list.length,map.length,'empty or obstructed',JSON.stringify(reach.filter(a=>a[1]<.008||a[2]>.31)))
    model.dispose()
  }
  writeFileSync('tools/lighting.json',JSON.stringify(manifest)+'\n')
  const record=JSON.parse(readFileSync('tools/night.json','utf8'))
  for(const entry of Object.values(manifest))record.data[entry.file]=entry.sha256
  writeFileSync('tools/night.json',JSON.stringify(record,null,2)+'\n')
}finally{await api.close()}


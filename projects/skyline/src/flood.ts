// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import inventory from '../tools/lighting.json'
import {asset} from './files'

// A two-metre height bin holds only the cones that can intersect that part
// of the tower. Light coordinates and depth tiles never depend on the eye.
export async function projectors(){
  const maps:Record<string,T.Texture>={}
  const loader=new T.TextureLoader()
  const files=Object.entries(inventory)
  const results=await Promise.allSettled(files.map(([,rig])=>loader.loadAsync(asset('night/'+rig.file))))
  try{
    for(const [i,m] of results.entries()){
      if(m.status==='rejected')throw m.reason
      const [id,rig]=files[i]
      const depth=maps[id+'-cones']=m.value
      if(depth.image.width!==rig.width||depth.image.height!==rig.height)throw Error('투광기 지도 크기 오류')
      depth.flipY=false;depth.generateMipmaps=false
      depth.minFilter=depth.magFilter=T.NearestFilter
      depth.needsUpdate=true
      const height=320,width=1+80*3
      const data=new Float32Array(width*height*4)
      for(let y=0;y<height;y++){
        let count=0
        for(const [j,b] of rig.list.entries()){
          const [x,h,z]=b.axis
          const dy=Math.hypot(x,z)*b.slope
          if(2*y+2<=b.p[1]+Math.min(0,h-dy)*b.extent||2*y>=b.p[1]+(h+dy)*b.extent)continue
          if(count>=80)throw Error('투광기 수 오류')
          const k=4*(width*y+1+count*3)
          data.set([...b.p,1/b.extent,...b.axis,b.slope,...b.hue.map(v=>v*v*b.output),j],k)
          count++
        }
        data[4*width*y]=count
      }
      const table=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType)
      table.needsUpdate=true;maps[id+'-lights']=table
    }
    return maps
  }catch(error){
    for(const r of results)if(r.status==='fulfilled')r.value.dispose()
    for(const m of Object.values(maps))if(m instanceof T.DataTexture)m.dispose()
    throw error
  }
}

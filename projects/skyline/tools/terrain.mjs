// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Same nonuniform grid and wind relief as the live piece. Convert +Y up to +Z up.
import {readFileSync,writeFileSync} from 'node:fs'
import {Vector3} from 'three'
import {workflow} from './assemble.mjs'
const api=await workflow()
try{
  const {relief}=api
  const nx=460,ny=480
  const positions=new Float32Array(3*(nx+1)*(ny+1))
  let k=0
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=Math.fround(2*i/nx-1),w=Math.fround(1-2*j/ny)
    const x=u*(2440+10300*u**4),z=w*(1550+11550*w**4)
    positions[k++]=x;positions[k++]=-z;positions[k++]=relief(x,z)
  }
  writeFileSync(process.argv[2],new Uint8Array(positions.buffer))
  console.log('Terrain',nx,ny,positions.length/3)
  // Use the exact lamp anchors and the same equatorial orientation in Cycles.
  const lamps=JSON.parse(readFileSync('tools/lighting.json','utf8'))
  const lights={},beams={},p=new Vector3()
  const studio=v=>[v.x,-v.z,v.y].map(n=>+n.toFixed(6))
  for(const b of api.atlas){
    const {model}=await api.assemble(b)
    const g=model.group
    g.updateMatrixWorld(true)
    lights[b.id]=g.userData.lights.map(([x,y,z,r])=>{
      p.set(x,y,z).applyMatrix4(g.matrixWorld)
      return [p.x,-p.z,p.y,r].map(n=>+n.toFixed(4))
    })
    // Transform cone position and direction with the same model matrix
    // used to export the mesh, including each landmark's own azimuth.
    if(lamps[b.id])beams[b.id]=lamps[b.id].list.map(lamp=>({
      ...lamp,p:studio(p.fromArray(lamp.p).applyMatrix4(g.matrixWorld)),
      axis:studio(p.fromArray(lamp.axis).transformDirection(g.matrixWorld))
    }))
    model.dispose()
  }
  const sky={equator:api.equatorialToWorld().toArray(),lights,beams,
    bearings:Object.fromEntries(api.atlas.map(b=>[b.id,b.bearing]))}
  writeFileSync(process.argv[2]+'.json',JSON.stringify(sky)+'\n')
}finally{await api.close()}


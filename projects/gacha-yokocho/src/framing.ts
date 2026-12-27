// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'

// A lathed silhouette encloses every horizontal rotation. Retain the widest
// vertex of each horizontal slice so a tall drink and a wide plate can both
// fill the space between the title and the controls without cropping.
export function silhouette(model:T.Group){
  const p=new T.Vector3(),radii=new Float32Array(72)
  model.updateMatrixWorld(true)
  model.traverse(n=>{
    if(!(n instanceof T.Mesh))return
    const attr=n.geometry.getAttribute('position')
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(n.matrixWorld)
      const slice=T.MathUtils.clamp(Math.floor((p.y+1)*36),0,71)
      radii[slice]=Math.max(radii[slice],Math.hypot(p.x,p.z))
    }
  })
  return (width:number,height:number,focal:number,pitch:number)=>{
    const c=Math.cos(pitch),s=Math.sin(pitch),ky=2*focal/height,kx=2*focal/width
    let distance=5.6
    radii.forEach((r,i)=>{
      if(!r)return
      const y=(i+.5)/36-1
      distance=Math.max(distance,s*y+r*Math.hypot(c,kx))
      for(const z of [-r,r])distance=Math.max(distance,s*y+c*z+(Math.abs(c*y-s*z)+.048)*ky)
    })
    return distance
  }
}

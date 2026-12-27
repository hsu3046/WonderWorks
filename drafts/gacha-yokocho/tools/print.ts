// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {loadKitten} from '../src/kitten'
import {miniature,pose} from '../src/miniatures'
import {catalog,total} from '../src/catalog'
import {draw,studio,dispose} from '../src/sculpt'
const size=288,ncol=12
async function photos(){
  await loadKitten('../tabby.glb')
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(size,size)
  const scene=new T.Scene(),env=studio(renderer)
  scene.environment=env.texture;scene.environmentIntensity=.72
  const lamp=new T.DirectionalLight('#fff1e6',1.81)
  lamp.position.set(-3,5,4);scene.add(lamp)
  const fill=new T.DirectionalLight('#e8f0ff',1.09)
  fill.position.set(1,1,-1);scene.add(fill)
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.05
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,25)
  camera.position.set(0,0,6)
  const sheet=draw(size*ncol,size*Math.ceil(total/ncol),()=>{})
  const c=sheet.getContext('2d')!
  let i=0
  for(const [line,product] of catalog.entries())for(let v=0;v<product.items.length;v++){
    const m=miniature(line,v),[x,y]=pose(product.id,v)
    m.rotation.set(x,y,product.id==='guitar'?-.39:0)
    m.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(m,true),b=box.getSize(new T.Vector3())
    if(!Number.isFinite(b.x+b.y+b.z)||Math.min(b.x,b.y,b.z)<.03)throw Error('Invalid toy '+product.id+' '+v)
    m.position.sub(box.getCenter(new T.Vector3()))
    camera.zoom=1.83/Math.max(b.x,b.y)
    camera.updateProjectionMatrix()
    scene.add(m);renderer.render(scene,camera)
    c.drawImage(renderer.domElement,i%ncol*size,Math.floor(i/ncol)*size)
    scene.remove(m);dispose(m);i++
    if(i%8===0)await new Promise(r=>requestAnimationFrame(r))
  }
  env.dispose();renderer.dispose()
  return sheet.toDataURL('image/webp',.96)
}
Object.assign(window,{photos})
import {posters} from './handbills'
Object.assign(window,{posters})

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {objects} from '../src/physics'
import {textures} from '../src/light'
import {specimen} from '../src/art/specimens'
export async function renderPlates(){
  const maps=await textures()
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(256,256)
  const scene=new T.Scene(),plates:Record<string,string>={}
  const eye=new T.OrthographicCamera(-.57,.57,.57,-.57,.01,50)
  eye.position.set(4.27,1.81,1.84);eye.lookAt(0,0,0)
  for(const body of objects){
    const mesh=specimen(body,maps)
    mesh.scale.setScalar(1)
    if(body.id==='feather'){
      mesh.quaternion.copy(eye.quaternion)
      mesh.rotateZ(-.71);mesh.rotateX(Math.PI*.5)
      mesh.scale.set(1.62,1.28,1.26)
    }else if(body.id==='paper'){
      mesh.rotation.set(.258,.123,-.884)
      mesh.scale.setScalar(.947)
    }else mesh.rotation.set(.45,-.194,.258)
    scene.add(mesh)
    renderer.render(scene,eye)
    plates[body.id]=renderer.domElement.toDataURL('image/webp',.96)
    scene.remove(mesh)
    mesh.geometry.dispose();mesh.material.dispose()
  }
  renderer.dispose()
  return plates
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'

// The ocean is opaque at a distance. Render the complete board and athlete
// once without water so shallow rays can still reach the submerged geometry.
// Both passes share the camera and the animated skeleton.
export function transmission(scene:T.Scene) {
  const layer=1
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:depth})
  const viewport=new T.Vector2()
  const projection=new T.Vector4()
  const uniforms={
    behindColor:{value:target.texture},behindDepth:{value:depth},
    screenSize:{value:viewport},frustum:{value:projection},
  }
  function bind(player:T.Group) {
    player.traverse(object=>object.layers.enable(layer))
    scene.traverse(object=>{if(object instanceof T.Light)object.layers.enable(layer)})
  }
  function capture(renderer:T.WebGLRenderer, camera:T.PerspectiveCamera) {
    renderer.getDrawingBufferSize(viewport)
    const scale=Math.min(1,1920/Math.max(viewport.x,viewport.y))
    target.setSize(Math.ceil(viewport.x*scale),Math.ceil(viewport.y*scale))
    const m=camera.projectionMatrix.elements
    projection.set(m[0],m[5],camera.near,camera.far)
    const mask=camera.layers.mask
    camera.layers.set(layer)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    camera.layers.mask=mask
  }
  return {uniforms,bind,capture}
}

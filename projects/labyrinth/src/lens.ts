// SPDX-License-Identifier: GPL-3.0-only
import {
  DepthTexture, LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer,
} from 'three'
import { edgeSamples, compile } from '../runtime/quality'
import type { World } from './world'
import finish from './shaders/finish.frag?raw'
import contact from './shaders/contact.frag?raw'

const vertexShader = /* glsl */`
  varying vec2 st;
  void main(){
    st = uv;
    gl_Position = vec4(position,1.);
  }
`

// A view mirrored across the paving, a short-range horizon pass for contacts,
// then one display transform. All render targets belong to this one view.
export function lens(renderer: WebGLRenderer, camera: PerspectiveCamera, scene: Scene, world: World) {
  const image = new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1)})
  const mirror = new WebGLRenderTarget(1,1,{ minFilter: LinearFilter })
  const half = new WebGLRenderTarget(1,1,{depthBuffer:false})
  const reflected = new PerspectiveCamera(), screen = new OrthographicCamera(-1,1,1,-1,0,1)
  const resolution = world.viewport
  const fov = {value: new Vector2()}
  const uniforms = {
    frame: {value:image.texture}, depthMap:{value:image.depthTexture},
    lightMap:{value:half.texture}, viewSize:fov, resolution, exitLight:world.exitLight,
    clip:{value:new Vector2(camera.near,camera.far)},
  }
  world.mirror.value = mirror.texture
  const quad = new PlaneGeometry(2,2)
  function pass(source: string) {
    const mat = new ShaderMaterial({vertexShader,fragmentShader:source,uniforms,depthTest:false,depthWrite:false})
    const plane = new Mesh(quad,mat)
    plane.frustumCulled = false
    const layer = new Scene()
    layer.add(plane)
    return {mat,layer}
  }
  const shade = pass(contact), develop = pass(finish)
  const samples = edgeSamples(renderer)
  let last = -10
  function resize(w: number, h: number, smooth: boolean) {
    resolution.value.set(w,h)
    // Switching quality can change multisampling without changing the
    // viewport. setSize alone will then keep a framebuffer of the wrong type.
    const count = smooth ? samples : 0
    if (image.samples !== count && image.width === w && image.height === h) image.dispose()
    image.samples = count
    image.setSize(w,h)
    half.setSize(Math.ceil(w*.6),Math.ceil(h*.6))
    mirror.setSize(Math.ceil(w*.375),Math.ceil(h*.375))
    const span = Math.tan(camera.fov*Math.PI/360)
    fov.value.set(span*camera.aspect,span)
    last = -10
  }
  function reflect() {
    reflected.copy(camera)
    reflected.position.y *= -1
    reflected.rotation.x *= -1
    reflected.layers.disable(1)
    world.visibility(reflected,mirror.height)
    renderer.setRenderTarget(mirror)
    renderer.render(scene,reflected)
    last = world.clock.value
  }
  camera.layers.enable(1)

  function draw() {
    if (!world.inMotion.value && camera.rotation.x < camera.fov*Math.PI/360 && (
      world.clock.value - last >= .12 ||
      Math.abs(reflected.position.x-camera.position.x)+Math.abs(reflected.position.z-camera.position.z)>.002 ||
      reflected.rotation.y !== camera.rotation.y || reflected.rotation.x !== -camera.rotation.x
    )) reflect()
    world.visibility(camera,resolution.value.y)
    renderer.setRenderTarget(image)
    renderer.render(scene,camera)
    renderer.setRenderTarget(half)
    renderer.render(shade.layer,screen)
    renderer.setRenderTarget(null)
    renderer.render(develop.layer,screen)
  }
  async function prepare() {
    world.visibility(camera,resolution.value.y)
    await compile(renderer,scene,camera,image)
    draw()
  }
  function dispose() {
    for (const obj of [mirror,image,half,shade.mat,develop.mat,quad]) obj.dispose()
  }
  return {resize,draw,prepare,dispose,invalidate:()=>{last=-10}}
}

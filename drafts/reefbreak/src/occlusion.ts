// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'

// The roll is translucent, so it cannot write a single hard depth into
// the main buffer. Record its distance and water fraction separately.
// This small pass only visits the overturning strip, never the whole sea.
export function crestDepth(water:T.BufferGeometry,cols:number,rows:number,root:number,screenSize:{value:T.Vector2}){
  const target=new T.WebGLRenderTarget(1,1)
  const scene=new T.Scene()
  // Overlap both opaque shoulders. Filtering a mask that ends exactly
  // at the translucent seam leaks one bright pixel of spray through it.
  const geometry=new T.BufferGeometry()
  for(const key of ['position','flow','trail'])geometry.setAttribute(key,water.getAttribute(key))
  const indices:number[]=[]
  for(let j=0;j<rows-1;j++)for(let band=24;band<60;band++){
    const a=j*cols+root+band
    indices.push(a,a+cols,a+1,a+1,a+cols,a+cols+1)
  }
  geometry.setIndex(indices)
  const depth=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 flow;
      attribute vec4 trail;
      varying vec3 film;
      void main(){
        film=vec3(flow.x,trail.xy);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 film;
      void main(){
        float run=clamp((.14-abs(film.x+.42))/.13,0.,1.);
        float loss=run+smoothstep(.24,.47,run)*(.125*film.z+.083*smoothstep(.82,1.8,run*film.y));
        float coverage=1.-smoothstep(.26,.79,loss);
        if(coverage<.004)discard;
        // Premultiply distance for bilinear filtering across gaps. Use
        // two bytes for sub-centimetre precision on ordinary RGBA8.
        float d=coverage*min(.999,1./(48.*gl_FragCoord.w));
        float lo=fract(255.*d);
        gl_FragColor=vec4(d-lo/255.,lo,coverage,1.);
      }`,
  })
  const strip=new T.Mesh(geometry,depth)
  strip.frustumCulled=false
  scene.add(strip)
  const uniforms={screenSize,crestMask:{value:target.texture}}
  function capture(renderer:T.WebGLRenderer,camera:T.Camera){
    const {x,y}=screenSize.value
    const ratio=Math.min(.6,864/Math.max(x,y))
    target.setSize(Math.max(1,Math.round(x*ratio)),Math.max(1,Math.round(y*ratio)))
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
  }
  return {uniforms,capture}
}
export type CrestMask=ReturnType<typeof crestDepth>['uniforms']

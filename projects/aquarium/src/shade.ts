// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import type {Swimmer} from './stock.ts'

// The scenery's shadow map is drawn once, because redrawing every leaf each
// frame is the costly part. The school gets a small map of its own: each fish
// is a tapered body seen from the sun, bent by the turn it is making. Leaves,
// stones and sand read it back as one more thing between them and the light.
const SIZE=1024
const fishes=160

/** The outline of a fish of length 1, nose at +z, thin across x like the real one. */
export function silhouette(){
  const body=new T.SphereGeometry(.5,10,14).rotateX(Math.PI/2)
  const p=body.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)
    // Fullest behind the head, narrowing to the root of the tail.
    const girth=z>.14 ? 1 : Math.max(.24,1-Math.pow((.14-z)/.64,1.4)*.94)
    p.setXYZ(i,p.getX(i)*.29*girth,p.getY(i)*.42*girth,z*.86+.07)
  }
  const tail=new T.BufferGeometry()
  tail.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-.31, .05,.15,-.5, -.05,.15,-.5, 0,0,-.31, -.05,-.15,-.5, .05,-.15,-.5,
    0,0,-.31, .05,.15,-.5, .05,-.15,-.5, 0,0,-.31, -.05,-.15,-.5, -.05,.15,-.5,
  ],3))
  const flat=body.toNonIndexed()
  const all=new T.BufferGeometry()
  all.setAttribute('position',new T.Float32BufferAttribute([...flat.attributes.position.array,...tail.attributes.position.array],3))
  body.dispose()
  flat.dispose()
  tail.dispose()
  return all
}

export const shoal={
  shoalMap:{value:null as T.Texture|null},
  shoalView:{value:new T.Matrix4()},
}
/** How much of the sun reaches a point under the school. */
export const shoalGLSL=`
  uniform sampler2D shoalMap;
  uniform mat4 shoalView;
  float underShoal(vec3 p){
    vec3 q=(shoalView*vec4(p,1.)).xyz;
    // Coverage, and the depth of the fish weighted by it. Both are blurred.
    vec2 s=texture2D(shoalMap,q.xy).rg;
    float gap=q.z-s.g/max(s.r,.002);
    // The surface scatters the light: a shadow thins as the fish climbs away.
    return 1.-min(1.,s.r*1.5)*smoothstep(.0015,.008,gap)*mix(.96,.66,clamp(gap*4.,0.,1.));
  }
`

export class ShoalShade {
  private camera:T.OrthographicCamera
  private scene=new T.Scene()
  private bodies=new T.InstancedMesh(silhouette(),new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute float bend;
      varying float depth;
      void main(){
        vec3 p=position;
        float along=.2-p.z;
        p.x+=bend*along*along;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        depth=gl_Position.z*.5+.5;
      }`,
    fragmentShader:'varying float depth; void main(){gl_FragColor=vec4(1.,depth,0.,1.);}',
  }),fishes)
  private bends=new T.InstancedBufferAttribute(new Float32Array(fishes),1)
  private maps:T.WebGLRenderTarget[]
  private quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{map:{value:null as T.Texture|null},step:{value:new T.Vector2()}},
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v; uniform sampler2D map; uniform vec2 step;
      void main(){
        vec2 sum=texture2D(map,v).rg*.227;
        sum+=(texture2D(map,v+step*1.385).rg+texture2D(map,v-step*1.385).rg)*.316;
        sum+=(texture2D(map,v+step*3.231).rg+texture2D(map,v-step*3.231).rg)*.0703;
        gl_FragColor=vec4(sum,0.,1.);
      }`,
  }))
  private pose=new T.Object3D()
  private clear=new T.Color()
  constructor(sun:T.DirectionalLight){
    const {left,right,top,bottom,near,far}=sun.shadow.camera
    this.camera=new T.OrthographicCamera(left,right,top,bottom,near,far)
    this.camera.position.copy(sun.position)
    this.camera.lookAt(sun.target.position)
    this.camera.updateMatrixWorld()
    const make=(samples:number,depthBuffer:boolean)=>new T.WebGLRenderTarget(SIZE,SIZE,{
      format:T.RGFormat,type:T.HalfFloatType,samples,depthBuffer,
    })
    this.maps=[make(4,true),make(0,false),make(0,false)]
    this.bodies.frustumCulled=false
    this.bodies.geometry.setAttribute('bend',this.bends)
    this.scene.add(this.bodies)
    shoal.shoalMap.value=this.maps[2].texture
    // World to texture coordinates, with depth in 0–1.
    shoal.shoalView.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
      .multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse)
  }
  update(renderer:T.WebGLRenderer,members:readonly Swimmer[]){
    const {bodies,pose,bends,maps,quad}=this
    bodies.count=Math.min(fishes,members.length)
    for(let i=0;i<bodies.count;i++){
      const {fish,turn}=members[i]
      pose.position.copy(fish.object.position)
      pose.rotation.copy(fish.object.rotation)
      pose.scale.setScalar(fish.length)
      pose.updateMatrix()
      bodies.setMatrixAt(i,pose.matrix)
      bends.setX(i,T.MathUtils.clamp(-turn*.34,-.5,.5)+.13*Math.sin(fish.phase))
    }
    bodies.instanceMatrix.needsUpdate=bends.needsUpdate=true
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(this.clear)
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(maps[0])
    renderer.clear()
    renderer.render(this.scene,this.camera)
    const {map,step}=quad.material.uniforms
    for(let i=1;i<3;i++){
      map.value=maps[i-1].texture
      step.value.set(i===1 ? 1.15/SIZE : 0,i===2 ? 1.15/SIZE : 0)
      renderer.setRenderTarget(maps[i])
      renderer.render(quad,this.camera)
    }
    renderer.setRenderTarget(target)
    renderer.setClearColor(this.clear,alpha)
  }
}

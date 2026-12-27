// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Skyline's two shadow maps, lit atmosphere and high-frequency surface
// sampling, recentered on the bell tower and the entire Piazza del Duomo.
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {asset} from './skyline/files'
import common from './skyline/light.glsl?raw'
import optics from './skyline/optics.glsl?raw'
import skyFragment from './glsl/sky.glsl?raw'
import surface from './glsl/surface.glsl?raw'

const names = {blockColour:'blocks-color.jpg',blockNormal:'blocks-normal.jpg',paverColour:'pavers-color.jpg',
  paverNormal:'pavers-normal.jpg',granite:'granite-color.jpg',turf:'turf-colour.webp',leaves:'leaves.webp',
  wood:'wood.jpg',alloy:'alloy-color.jpg',arm:'blocks-response.jpg',veins:'granite-normal.jpg',brushed:'alloy-normal.jpg'} as const
export async function textures(){
  const loader=new T.TextureLoader()
  const items=await Promise.all(Object.entries(names).map(async ([key,file])=>{
    const t=await loader.loadAsync(asset('surfaces/'+file))
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    return [key,t] as const
  }))
  const sky=await new HDRLoader().loadAsync(asset('surfaces/sky.hdr'))
  sky.wrapS=T.RepeatWrapping
  const table=Object.fromEntries(items) as Record<keyof typeof names,T.Texture>
  return {...table,sky}
}
export type Textures=Awaited<ReturnType<typeof textures>>

function grain(){
  let state=94711
  const data=new Uint8Array(65536)
  for(let i=0;i<data.length;i++){state=Math.imul(1664525,state)+1013904223|0;data[i]=state>>>24}
  const t=new T.DataTexture(data,256,256,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
function cascade(res:number){
  const depth=new T.DepthTexture(res,res,T.UnsignedIntType)
  depth.minFilter=depth.magFilter=T.LinearFilter
  depth.compareFunction=T.LessEqualCompare
  return new T.WebGLRenderTarget(res,res,{depthTexture:depth,format:T.RedFormat})
}

export class Lighting {
  private far:T.WebGLRenderTarget
  private detail:T.WebGLRenderTarget
  readonly fields
  readonly surface:T.ShaderMaterial
  readonly paving:T.ShaderMaterial
  readonly sky:T.Mesh
  constructor(renderer:T.WebGLRenderer,maps:Textures) {
    const phone=matchMedia('(pointer:coarse)').matches
    const res=Math.min(renderer.capabilities.maxTextureSize,phone?2048:4096)
    this.far=cascade(res)
    this.detail=cascade(Math.min(res,phone?1536:3072))
    const sun=new T.Vector3(.669,1.039,.711).normalize()
    this.fields={
      sun:{value:sun},horizon:{value:new T.Vector3(.88,.877,.838)},zenith:{value:new T.Vector3(.195,.477,.728)},
      sunColor:{value:new T.Vector3(1.,.897,.753)},night:{value:0},amber:{value:0},clockTime:{value:0},pixels:{value:new T.Vector2()},
      grain:{value:grain()},shade:{value:this.far.depthTexture},shadowMatrix:{value:new T.Matrix4()},shadowStep:{value:1/res},
      shadowScale:{value:1},shadowRange:{value:0},detailWindow:{value:new T.Vector4(0,0,.79,.98)},
      detailShade:{value:this.detail.depthTexture},detailMatrix:{value:new T.Matrix4()},detailParams:{value:new T.Vector3()},
      skyMap:{value:maps.sky},...Object.fromEntries(Object.entries(maps).map(([key,value])=>[key,{value}])),
    }
    const stone={
      uniforms:this.fields,
      vertexShader:`
        attribute vec4 stone;
        attribute float access;
        varying vec3 world,local,norm,face,albedo;
        varying vec2 facade;
        varying float kind,ao;
        void main(){
          local=position; world=(modelMatrix*vec4(position,1.)).xyz;
          facade=uv;face=normal; norm=mat3(modelMatrix)*normal; albedo=stone.rgb/255.;
          kind=stone.a; ao=access;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:common+optics+surface,
    }
    this.surface=new T.ShaderMaterial({...stone,side:T.DoubleSide})
    // Kerbs are solid and wound outwards. Back faces a fraction of a
    // pixel behind the top must never leak into its antialiased edge.
    this.paving=new T.ShaderMaterial(stone)
    const plane=new T.BufferGeometry()
    plane.setAttribute('position',new T.Float32BufferAttribute([-1,-1,1,3,-1,1,-1,3,1],3))
    this.sky=new T.Mesh(plane,new T.ShaderMaterial({
      uniforms:this.fields,depthWrite:false,
      vertexShader:`varying vec3 way;
        void main(){
          vec4 r=inverse(projectionMatrix)*vec4(position.xy,1.,1.);
          way=transpose(mat3(viewMatrix))*r.xyz;
          gl_Position=vec4(position.xy,1.,1.);
        }`,
      fragmentShader:common+skyFragment
    }))
    this.sky.frustumCulled=false
    this.sky.renderOrder=90
  }
  sunlight(morning:boolean){
    const u=this.fields
    if(morning){
      u.sun.value.set(.903,.316,.517).normalize()
      u.horizon.value.set(1.,.846,.685)
      u.zenith.value.set(.203,.402,.642)
      u.sunColor.value.set(1.,.623,.312)
    }else{
      u.sun.value.set(.669,1.039,.711).normalize()
      u.horizon.value.set(.88,.877,.838)
      u.zenith.value.set(.195,.477,.728)
      u.sunColor.value.set(1.,.897,.753)
    }
    u.amber.value=+morning
  }
  // The sun is stationary. Cache both cascades independently of the lens,
  // so the railings never crawl across texels during an orbit or a fall.
  bake(renderer:T.WebGLRenderer,scene:T.Scene) {
    const material=new T.MeshDepthMaterial({side:T.DoubleSide})
    const prev=renderer.getRenderTarget()
    const pass=(target:T.WebGLRenderTarget,at:T.Vector3,w:number,matrix:T.Matrix4)=>{
      const eye=new T.OrthographicCamera(-w/2,w/2,w/2,-w/2,1,801)
      eye.position.copy(at).addScaledVector(this.fields.sun.value,400)
      eye.lookAt(at)
      eye.updateMatrixWorld()
      matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
    }
    const u=this.fields
    const before=scene.overrideMaterial
    try{
      scene.overrideMaterial=material
      pass(this.far,new T.Vector3(-57,13,-10),348,u.shadowMatrix.value)
      u.shadowScale.value=348/this.far.width
      u.shadowRange.value=348/800
      pass(this.detail,new T.Vector3(0,24,1.8),74,u.detailMatrix.value)
      u.detailParams.value.set(74/this.detail.width,1/this.detail.width,74/800)
    }finally{
      scene.overrideMaterial=before
      renderer.setRenderTarget(prev)
      material.dispose()
    }
  }
  dispose(){
    this.paving.dispose()
    this.far.dispose(); this.detail.dispose(); this.fields.grain.value.dispose()
  }
}

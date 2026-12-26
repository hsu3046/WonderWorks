// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read the same TypeScript geometry in Node, preserving image bytes without a canvas.
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {ShaderMaterial} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {glb} from './source.mjs'

export async function workflow(){
  const ssr=await createServer({server:{middlewareMode:true,hmr:false,watch:null},appType:'custom',configFile:false,
    optimizeDeps:{noDiscovery:true,include:[]}})
  try{
    const {atlas,presets,startScene,sceneOrder}=await ssr.ssrLoadModule('/src/atlas.ts')
    const {Model,parametric}=await ssr.ssrLoadModule('/src/landmark.ts')
    const {palette,floors,relief}=await ssr.ssrLoadModule('/src/desert.ts')
    const {schedule,glazed}=await ssr.ssrLoadModule('/src/finishes.ts')
    const {equatorialToWorld}=await ssr.ssrLoadModule('/src/heavens.ts')
    const {Rig}=await ssr.ssrLoadModule('/src/camera.ts')
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const catalog=JSON.parse(readFileSync('tools/models.json','utf8'))
    async function assemble(meta){
      const model=new Model(meta,{material:name=>new ShaderMaterial({name})})
      let scene=null,photo=null
      if(!parametric.has(meta.id)){
        const raw=readFileSync('public/models/'+meta.id+'.glb'),size=raw.readUInt32LE(12)
        const data=JSON.parse(raw.subarray(20,20+size).toString())
        const binary=raw.subarray(28+size)
        if(data.images?.length){
          if(data.images.length!==1)throw Error('Expected a single atlas in '+meta.id)
          const image=data.images[0],view=data.bufferViews[image.bufferView]
          photo={mimeType:image.mimeType,bytes:binary.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength)}
          data.materials=[{name:'photo'}];data.textures=[];data.images=[];data.samplers=[]
        }
        const blob=glb(data,binary)
        scene=(await loader.parseAsync(blob.buffer.slice(blob.byteOffset,blob.byteOffset+blob.byteLength),'')).scene
      }
      model.assemble(scene)
      return {model,photo,original:catalog.find(r=>r.id===meta.id)}
    }
    return {atlas,presets,startScene,sceneOrder,Rig,equatorialToWorld,assemble,relief,palette,floors,schedule,glazed,close:()=>ssr.close()}
  }catch(e){await ssr.close();throw e}
}

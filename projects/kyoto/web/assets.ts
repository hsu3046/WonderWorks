// SPDX-License-Identifier: GPL-3.0-only
import {bounds, Flight, type Manifest, type SetInfo} from './flight.js'

export async function request(path:string) {
  const r=await fetch(path)
  if(!r.ok) throw Error('Could not load '+path+' ('+r.status+')')
  return r
}
async function unpack(name:string) {
  const response=await request('assets/'+name+'.binz')
  if(!response.body) throw Error(name+' contains no data.')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function upload(device:GPUDevice,data:ArrayBuffer,usage:GPUBufferUsageFlags) {
  const buffer=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true})
  new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data))
  buffer.unmap()
  return buffer
}

export function bind(device:GPUDevice,layout:GPUBindGroupLayout,
                     resources:Record<number,GPUBindingResource>) {
  return device.createBindGroup({layout,entries:Object.entries(resources).map(([binding,resource])=>({binding:Number(binding),resource}))})
}

const mipShader=`
@group(0) @binding(0) var img:texture_2d<f32>;
@group(0) @binding(1) var smp:sampler;
@vertex fn vs(@builtin(vertex_index) id:u32)->@builtin(position) vec4f {
    let xy=vec2f(f32((id<<1)&2u),f32(id&2u));
    return vec4f(xy*2.-1.,0.,1.);
}
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f {
    let size=max(vec2u(1),textureDimensions(img)/2);
    return textureSampleLevel(img,smp,p.xy/vec2f(size),0.);
}`

export type District = {
  info:SetInfo, mesh:GPUBuffer, indices:GPUBuffer, boxes:Float32Array, lights:GPUBuffer, shadow:GPUTextureView,
  plates:GPUTextureView[]
}
export async function load(device:GPUDevice,progress:(value:number)=>void) {
  const meta:Manifest=await (await request('assets/scene.json')).json()
  const module=device.createShaderModule({code:mipShader})
  const mip=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'rgba8unorm'}]}
  })
  const linear=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'})
  const fast=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',
    addressModeU:'repeat',addressModeV:'repeat'})
  const repeat=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',
    addressModeU:'repeat',addressModeV:'repeat',maxAnisotropy:4})
  let done=0
  const total=Object.values(meta.textures).reduce((sum,[,,n,rows])=>sum+Math.ceil(n/rows),5)
  const count=()=>progress(++done/total)

  async function texture(name:string) {
    const [w,h,n,rows]=meta.textures[name]
    const levels=name.startsWith('far')?1:Math.floor(Math.log2(Math.max(w,h)))+1
    const image=device.createTexture({label:name,size:[w,h,n],mipLevelCount:levels,format:'rgba8unorm',
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})
    for(let start=0;start<n;start+=rows) {
      const response=await request('assets/'+name+'-'+(start/rows)+'.webp')
      const bitmap=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
      try {
        for(let i=0;i<Math.min(rows,n-start);i++) {
          device.queue.copyExternalImageToTexture({source:bitmap,origin:[0,h*i]},
            {texture:image,origin:[0,0,start+i],premultipliedAlpha:false},[w,h])
        }
      } finally {bitmap.close()}
      count()
    }
    if(levels>1) {
      const encoder=device.createCommandEncoder()
      for(let layer=0;layer<n;layer++) {
        const slice=(l:number)=>image.createView({dimension:'2d',baseArrayLayer:layer,arrayLayerCount:1,baseMipLevel:l,mipLevelCount:1})
        let previous=slice(0)
        for(let level=1;level<levels;level++) {
          const view=slice(level)
          const pass=encoder.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]})
          pass.setPipeline(mip)
          pass.setBindGroup(0,bind(device,mip.getBindGroupLayout(0),{0:previous,1:linear}))
          pass.draw(3)
          pass.end()
          previous=view
        }
      }
      device.queue.submit([encoder.finish()])
    }
    return image.createView({dimension:'2d-array'})
  }

  async function district(info:SetInfo,index:number):Promise<District> {
    const name='set'+index
    const [mesh,indices,boxes,lights,depth,plates]=await Promise.all([
      unpack(name+'-mesh').then(b=>upload(device,b,GPUBufferUsage.VERTEX)),
      unpack(name+'-indices').then(b=>{
        const ids=new Uint32Array(b)
        for(let i=1;i<ids.length;i++) ids[i]+=ids[i-1]
        return upload(device,b,GPUBufferUsage.INDEX)
      }),
      unpack(name+'-bounds').then(bounds),
      unpack(name+'-lights').then(b=>upload(device,b,GPUBufferUsage.STORAGE)),
      unpack(name+'-shadow'),
      Promise.all(info.far.filter(ids=>ids.length).map((_,i)=>texture('far'+(2*index+i))))
    ])
    const shadow=device.createTexture({label:name+'-shadows',size:[480,320,info.shadows],format:'r16uint',
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
    device.queue.writeTexture({texture:shadow},depth,{bytesPerRow:960,rowsPerImage:320},[480,320,info.shadows])
    count()
    return {info,mesh,indices,boxes,lights,shadow:shadow.createView({dimension:'2d-array'}),plates}
  }
  const common=Promise.all(['maps','signs','leaf','bay','paint','room'].map(texture))
  const route=unpack('track').then(b=>new Flight(new Float32Array(b)))
  // Limit simultaneous decompression and upload of the larger meshes.
  const districts=async()=>{
    const sets:District[]=[]
    for(let i=0;i<5;i+=2) {
      sets.push(...await Promise.all(meta.sets.slice(i,i+2).map((set,j)=>district(set,i+j))))
    }
    return sets
  }
  const [materials,flight,sets]=await Promise.all([common,route,districts()])
  const [mesh,boxes]=await Promise.all([
    unpack('districts').then(b=>upload(device,b,GPUBufferUsage.VERTEX)),
    unpack('districts-bounds').then(bounds)
  ])
  return {linear,repeat,fast,materials,sets,flight,world:{mesh,boxes}}
}

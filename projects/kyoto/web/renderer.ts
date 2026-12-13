// SPDX-License-Identifier: GPL-3.0-only
import {bind,load,request} from './assets.js'
import {motion,shots,visible,home,type ViewOffset} from './flight.js'

async function programs(device:GPUDevice,format:GPUTextureFormat) {
  const code=await (await request('scene.wgsl')).text()
  const module=device.createShaderModule({code,label:'Kyoto'})
  const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error')
  if(errors.length) throw Error(errors.map(e=>e.lineNum+' '+e.message).join('\n'))
  const mesh:GPUVertexBufferLayout={arrayStride:28,attributes:[
    {shaderLocation:0,offset:0,format:'float32x3'},
    {shaderLocation:1,offset:12,format:'float16x4'},
    {shaderLocation:2,offset:20,format:'snorm8x4'},
    {shaderLocation:3,offset:24,format:'float16x2'}
  ]}
  const city:GPUVertexBufferLayout={arrayStride:12,attributes:[
    {shaderLocation:0,offset:0,format:'sint16x4'}, {shaderLocation:1,offset:8,format:'uint8x4'}
  ]}
  const make=(entryPoint:string,depth:boolean,output:GPUTextureFormat='rgba16float')=>{
    const vertex = entryPoint==='surface'?{module,entryPoint:'geometry',buffers:[mesh]}:
      entryPoint==='skyline'?{module,entryPoint:'district',buffers:[city]}:{module,entryPoint:'screen'}
    const blend:GPUBlendState|undefined=entryPoint==='finish'?{
      color:{srcFactor:'constant',dstFactor:'one-minus-constant'}, alpha:{srcFactor:'one',dstFactor:'zero'}
    }:undefined
    return device.createRenderPipelineAsync({
      label:entryPoint,layout:'auto',vertex,
      fragment:{module,entryPoint,targets:[{format:output,blend}]},
      depthStencil:depth?{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}:undefined
    })
  }
  const [geometry,horizon,down,finish,skyline,aa,present]=await Promise.all([
    make('surface',true),make('horizon',true),make('down',false),make('finish',false,'rgb10a2unorm'),
    make('skyline',true),make('antialias',false,format),make('present',false,format)
  ])
  return {geometry,horizon,down,finish,skyline,aa,present}
}

// Eight symmetric stratified samples converge only while the scene is still.
const jitter=[[-3,1],[3,-1],[1,3],[-1,-3],[-7,-5],[7,5],[-5,7],[5,-7]]
export const samples=jitter.length

export async function createRenderer(canvas:HTMLCanvasElement,device:GPUDevice,progress:(p:number)=>void) {
  const context=canvas.getContext('webgpu')
  if(!context) throw Error('Could not initialize the WebGPU canvas.')
  const format=navigator.gpu.getPreferredCanvasFormat()
  context.configure({device,format,alphaMode:'opaque'})
  device.pushErrorScope('validation')
  const [{geometry,horizon,down,finish,skyline,aa,present},{linear,repeat,fast,materials,sets,flight,world}]=await Promise.all([
    programs(device,format),load(device,progress)
  ])
  const group=(p:GPURenderPipeline,i:number,r:Record<number,GPUBindingResource>)=>bind(device,p.getBindGroupLayout(i),r)
  const [maps,glyph,foliage,atlas,paint,room]=materials
  const cameras=Array.from({length:4},(_,i)=>{
    const buffer=device.createBuffer({size:240,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const data=new Float32Array(60)
    return {buffer,data,
      scene:group(geometry,0,{0:{buffer},1:linear,2:i%2?fast:repeat,3:maps,4:glyph,5:foliage,6:atlas,7:paint,8:room}),
      city:group(skyline,0,{0:{buffer}}),
      far:group(horizon,0,{0:{buffer},1:linear})}
  })
  function image(size:number,kind:GPUTextureFormat='rgba16float') {
    return device.createTexture({size:[size,Math.max(1,Math.floor(size*9/16))],format:kind,
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView()
  }
  const blank=image(4), dissolve=image(864,'rgb10a2unorm')
  const districts=sets.map(set=>set.plates.map(view=>group(horizon,1,{2:view})))
  function targets(width:number) {
    const scene=image(width), depth=image(width,'depth24plus')
    const reflection=image(width/3), reflectionZ=image(width/3,'depth24plus')
    const small=image(width/4), haze=image(width/16), result=image(width,'rgb10a2unorm')
    const rooms=sets.map((set,i)=>{
      function surface(reflected:GPUTextureView) {
        return group(geometry,1,{0:{buffer:set.lights},1:set.shadow,3:reflected})
      }
      return [surface(i===3?blank:reflection),surface(blank)]
    })
    const blur=[scene,small].map(view=>group(down,0,{1:linear,9:view}))
    const post=[0,2].map(index=>group(finish,0,{
      0:{buffer:cameras[index].buffer},1:linear,9:scene,10:small,11:haze,12:index?blank:dissolve
    }))
    const resolve=[aa,present].map(program=>group(program,0,{1:linear,9:result}))
    return {width,scene,depth,reflection,reflectionZ,small,haze,result,rooms,blur,post,resolve}
  }
  const levels=[864,1152,1536].map(targets)
  await device.queue.onSubmittedWorkDone()
  const problem=await device.popErrorScope()
  if(problem) throw Error(problem.message)
  let pending=0
  function draw(time:number,dramatic:boolean,yaw:number,pitch:number,quality:number,force=false,offset:ViewOffset=home,paused=false,sample=-1) {
    if(!force && pending>=2) return false
    const m=motion(time,dramatic)
    const cut=shots(m)
    const main=cut.main,alt=paused?-1:cut.alt,blend=paused?0:cut.blend
    if(paused) m.blur=0
    const surround=Math.abs(yaw)>.17 || Math.abs(pitch)>.108 ||
      Math.hypot(offset.x,offset.y,offset.z)>4 || offset.zoom<.96
    const level=levels[alt>=0?0:quality]
    const encoder=device.createCommandEncoder()
    const passFor=(view:GPUTextureView,z?:GPUTextureView,keep=false)=>encoder.beginRenderPass({
      colorAttachments:[{view,loadOp:keep?'load':'clear',storeOp:'store',clearValue:[.001,.003,.007,0]}],
      depthStencilAttachment:z?{view:z,depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}:undefined
    })
    function composite(output:GPUTextureView,program:GPURenderPipeline,resources:GPUBindGroup,n=0) {
      const pass=passFor(output,undefined,n>0)
      pass.setPipeline(program)
      if(program===finish) {
        const weight=1/(n+1)
        pass.setBlendConstant([weight,weight,weight,weight])
      }
      pass.setBindGroup(0,resources)
      pass.draw(3)
      pass.end()
    }
    function shot(index:number,secondary:boolean) {
      const set=sets[index]
      const front=cameras[secondary?2:0].data
      flight.camera(front,m,set.info,index,false,level.width,yaw,pitch,blend,secondary?0:blend,offset)
      front[3]=sample<0?0:jitter[sample][0]/(8*level.width)
      front[7]=sample<0?0:jitter[sample][1]/(8*level.width*9/16)
      front[11]=surround?1:0
      // The wet road cannot be seen when every ray is above the horizon.
      const above=front[14]>(1.125*Math.abs(front[6])+.6328125*Math.abs(front[10]))*front[15]
      const skip=index===3 || (above && index===4 && front[2]>6)
      for(let r=skip?0:1;r>=0;r--) {
        const cam=cameras[(secondary?2:0)+r]
        if(r) {cam.data.set(front);cam.data[50]=1}
        device.queue.writeBuffer(cam.buffer,0,cam.data)
        const pass=passFor(r?level.reflection:level.scene,r?level.reflectionZ:level.depth)
        // The mirrored geometry is clipped below the local ground. Skip all
        // rows above its horizon, even during a roll or a vertical turn.
        if(r && front[2]>=0 && front[10]>.01) {
          const height=level.width*3/16
          const y=(front[14]/front[15]-1.125*Math.abs(front[6]))/(.6328125*front[10])
          const top=Math.max(0,Math.min(height-1,Math.floor((1+y)*height*.5)-2))
          if(top) pass.setScissorRect(0,top,level.width/3,height-top)
        }
        pass.setPipeline(geometry)
        pass.setBindGroup(0,cam.scene)
        pass.setBindGroup(1,level.rooms[index][r])
        pass.setVertexBuffer(0,set.mesh)
        pass.setIndexBuffer(set.indices,'uint32')
        visible(pass,set.boxes,cam.data)
        if(surround) {
          pass.setPipeline(skyline)
          pass.setBindGroup(0,cam.city)
          pass.setVertexBuffer(0,world.mesh)
          visible(pass,world.boxes,cam.data,true)
        }
        pass.setPipeline(horizon)
        pass.setBindGroup(0,cam.far)
        pass.setBindGroup(1,districts[index][r])
        pass.draw(3)
        pass.end()
      }
      composite(level.small,down,level.blur[0])
      composite(level.haze,down,level.blur[1])
      composite(secondary?dissolve:level.result,finish,level.post[+secondary],Math.max(0,sample))
    }
    if(alt>=0) shot(alt,true)
    shot(main,false)
    const resolved=sample>=0
    composite(context!.getCurrentTexture().createView(),resolved?present:aa,level.resolve[+resolved])
    device.queue.submit([encoder.finish()])
    pending++
    device.queue.onSubmittedWorkDone().then(()=>pending--,()=>pending--)
    return true
  }
  return {draw,view:cameras[0].data,widths:levels.map(l=>l.width)}
}

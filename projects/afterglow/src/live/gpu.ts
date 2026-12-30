// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {dialSheet} from './dials';
import {bridge, circuit, gallery, interval, meadow, upland} from './lake';
import {valley} from './scenery';
import {chassis, dashboard, driverCamera} from './cockpit';
import type {Vehicle} from './motor';
import shader from './drive.wgsl?raw';
import {forest, maskBytes, maskMipLevels, treeVisibility, vertexFloats, type Batch} from './forest';
import {halton, renderSize, shadowAngle, type View} from './route';
import {duration} from '../time';

const layouts: GPUVertexBufferLayout[] = [
  {arrayStride:vertexFloats*4, attributes:[
    {shaderLocation:0,offset:0,format:'float32x4'},
    {shaderLocation:1,offset:16,format:'float32x4'},
    {shaderLocation:2,offset:32,format:'float32x2'},
    {shaderLocation:5,offset:40,format:'float32x3'},
  ]},
  {arrayStride:32,stepMode:'instance',attributes:[
    {shaderLocation:3,offset:0,format:'float32x4'},
    {shaderLocation:4,offset:16,format:'float32x4'},
  ]},
];
// The pinned DOM lib declares WebGPU descriptors, but omits the flag namespaces.
declare const GPUTextureUsage: Readonly<Record<'TEXTURE_BINDING'|'RENDER_ATTACHMENT'|'COPY_DST'|'STORAGE_BINDING', GPUTextureUsageFlags>>;
declare const GPUBufferUsage: Readonly<Record<'VERTEX'|'INDEX'|'UNIFORM'|'COPY_DST', GPUBufferUsageFlags>>;
const sample = GPUTextureUsage.TEXTURE_BINDING;
const render = GPUTextureUsage.RENDER_ATTACHMENT;
const colour: GPUTextureFormat = 'rgba16float';
const depth: GPUTextureFormat = 'depth24plus';
const compact = matchMedia('(pointer:coarse)').matches;

function upload(device:GPUDevice, data:Float32Array|Uint32Array, usage:number) {
  const buffer=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true});
  new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
  buffer.unmap();
  return buffer;
}
function mesh(device:GPUDevice,{vertices,indices,instances,fine,far,casts,radius,tree,stations,section}:Batch) {
  const vb=upload(device,vertices,GPUBufferUsage.VERTEX);
  const ib=upload(device,indices,GPUBufferUsage.INDEX);
  const transforms=upload(device,instances,GPUBufferUsage.VERTEX);
  const count=indices.length;
  const length=instances.length/8;
  function firstAt(z:number) {
    let lo=0,hi=length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if((stations?stations[mid]:instances[mid*8+2])<z)lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  return (pass:GPURenderPassEncoder,z:number,back:boolean,visible?:ReturnType<typeof treeVisibility>)=>{
    // The light pass needs every caster, including trees behind the camera.
    if((!visible&&!casts)||(back&&fine))return;
    if(section&&visible){
      const [start,end]=section;
      const gap=Math.abs(z-(start+end)/2);
      if(Math.min(gap,circuit-gap)>(end-start)/2+(back?136:330))return;
    }
    const reach=stations?Math.max(radius,32):radius;
    const low=z-(back?Math.min(stations?102:88,far):reach),high=z+(back?reach:far);
    const finite=visible&&Number.isFinite(far);
    const crosses=finite&&stations&&(low<0||high>circuit);
    const from=finite?firstAt(low):0,to=finite?firstAt(high):length;
    if(from>=to&&!crosses)return;
    pass.setVertexBuffer(0,vb);
    pass.setVertexBuffer(1,transforms);
    pass.setIndexBuffer(ib,'uint32');
    function submit(first:number,last:number){
      if(tree&&visible){
        for(let i=first;i<last;i++){
          if(visible(tree,instances,i))continue;
          if(i>first)pass.drawIndexed(count,i-first,0,0,first);
          first=i+1;
        }
      }
      if(first<last)pass.drawIndexed(count,last-first,0,0,first);
    }
    submit(from,to);
    if(crosses){
      if(low<0)submit(firstAt(low+circuit),length);
      else submit(0,firstAt(high-circuit));
    }
  };
}

type Pipeline = GPURenderPipeline | GPUComputePipeline;
function bind(device:GPUDevice,pipeline:Pipeline,entries:Record<number,GPUBindingResource>) {
  return device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:Object.entries(entries).map(([key,resource])=>({binding:Number(key),resource}))});
}
function begin(encoder:GPUCommandEncoder,target?:GPUTextureView,z?:GPUTextureView){
  return encoder.beginRenderPass({
    colorAttachments:target?[{view:target,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}]:[],
    depthStencilAttachment:z?{view:z,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}:undefined,
  });
}
function fullscreen(encoder:GPUCommandEncoder,target:GPUTextureView,pipeline:GPURenderPipeline,group:GPUBindGroup){
  const pass=begin(encoder,target);
  pass.setPipeline(pipeline);pass.setBindGroup(0,group);
  pass.draw(3);pass.end();
}
async function pipelines(device:GPUDevice,format:GPUTextureFormat){
  const module=device.createShaderModule({code:`const lakeside = true;\n${shader}`});
  const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(errors.map(e=>e.lineNum+' '+e.message).join('\n'));
  function pipeline(fragment:string,vertex='screen',z=false,pixel:GPUTextureFormat=colour){
    return device.createRenderPipelineAsync({
      label:fragment, layout:'auto',
      vertex:{module,entryPoint:vertex,buffers:vertex==='screen'?[]:layouts},
      fragment:{module,entryPoint:fragment,targets:vertex==='shadow'?[]:[{format:pixel}]},
      depthStencil:z?{format:depth,depthWriteEnabled:true,depthCompare:'less'}:undefined,
    });
  }
  const [terrain,panorama,shadow,scene,sky,resolve,optics,down,masks,geology,detailMip,glare]=await Promise.all([
    device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'peaks'}}),
    pipeline('panorama'),pipeline('shadowMask','shadow',true),pipeline('surface','scene',true),
    pipeline('sky','screen',true),pipeline('resolve'),pipeline('optics','screen',false,format),
    pipeline('downsample'),pipeline('downsample','screen',false,'r8unorm'),
    pipeline('geology','screen',false,'rgba8unorm'),pipeline('downsample','screen',false,'rgba8unorm'),pipeline('glare'),
  ]);
  return {terrain,panorama,shadow,scene,sky,resolve,optics,down,masks,geology,detailMip,glare};
}

async function prepare(canvas:HTMLCanvasElement,device:GPUDevice,signal:AbortSignal,car:Vehicle) {
  const context=canvas.getContext('webgpu');
  if(!context||!('configure' in context))throw Error('WebGPU canvas unavailable');
  const display:GPUCanvasContext=context;
  const format=navigator.gpu.getPreferredCanvasFormat();
  context.configure({device,format,alphaMode:'opaque'});
  const [pipes,data]=await Promise.all([
    pipelines(device,format),
    fetch(new URL('valley.bin',document.baseURI),{signal}).then(response=>{
      if(!response.ok)throw Error('Forest data HTTP '+response.status);
      return response.arrayBuffer();
    }),
  ]);
  if(data.byteLength<=maskBytes||(data.byteLength-maskBytes)%16)throw Error('Incomplete forest data');
  const trees=new Float32Array(data,maskBytes);
  const drawList=forest(trees,compact,true).map(batch=>mesh(device,batch));
  for(const batch of valley())drawList.push(mesh(device,batch));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const sampler=device.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'});
  const pcf=device.createSampler({compare:'less-equal',minFilter:'linear',magFilter:'linear'});
  const texture=(width:number,height:number,fmt=colour,mipLevelCount=1,usage=sample|render,layers=1)=>
    device.createTexture({size:[width,height,layers],format:fmt,usage,mipLevelCount});
  function chain(tex:GPUTexture,pipe=pipes.down,layer=0) {
    const view=(level:number)=>tex.createView({dimension:'2d',baseMipLevel:level,mipLevelCount:1,baseArrayLayer:layer,arrayLayerCount:1});
    const levels=Array.from({length:tex.mipLevelCount-1},(_,i)=>({
      target:view(i+1), group:bind(device,pipe,{1:sampler,6:view(i)}),
    }));
    return (encoder:GPUCommandEncoder)=>{
      for(const {target,group} of levels)fullscreen(encoder,target,pipe,group);
    };
  }
  const leaves=texture(512,512,'r8unorm',maskMipLevels,sample|render|GPUTextureUsage.COPY_DST,2);
  device.queue.writeTexture({texture:leaves},new Uint8Array(data,0,maskBytes),
    {bytesPerRow:512,rowsPerImage:512},[512,512,2]);
  const atlas=texture(compact?4096:8192,compact?1536:2560,depth).createView();
  const ridgeWidth=compact?2048:4096;
  const ridges=texture(ridgeWidth,compact?256:512,colour,1,sample|GPUTextureUsage.STORAGE_BINDING).createView();
  const environment=texture(ridgeWidth,compact?768:1024).createView();
  const rearWidth=compact?192:320;
  const rear=texture(rearWidth,rearWidth/2).createView();
  const rearZ=texture(rearWidth,rearWidth/2,depth).createView();
  const gravel=texture(1024,1024,'rgba8unorm',11);
  const repeat=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',
    minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',maxAnisotropy:compact?2:4});
  const init=device.createCommandEncoder();
  const sheet=dialSheet();
  const dials=texture(sheet.width,sheet.height,'rgba8unorm',5,sample|render|GPUTextureUsage.COPY_DST);
  device.queue.copyExternalImageToTexture({source:sheet},{texture:dials},[sheet.width,sheet.height]);
  chain(dials,pipes.detailMip)(init);
  const bake=begin(init,gravel.createView({baseMipLevel:0,mipLevelCount:1}));
  bake.setPipeline(pipes.geology);bake.draw(3);bake.end();
  chain(gravel,pipes.detailMip)(init);
  chain(leaves,pipes.masks,0)(init);chain(leaves,pipes.masks,1)(init);
  const peaks=init.beginComputePass();
  peaks.setPipeline(pipes.terrain);
  peaks.setBindGroup(0,bind(device,pipes.terrain,{9:ridges}));
  peaks.dispatchWorkgroups(ridgeWidth/64);peaks.end();
  device.queue.submit([init.finish()]);
  // Needle angles, digital readings and bridge exposure, aligned to 16 bytes.
  const uniform=()=>({buffer:device.createBuffer({size:240,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})});
  const front=uniform(),mirror=uniform();
  const sprays=leaves.createView({dimension:'2d-array'});
  const shadowGroup=bind(device,pipes.shadow,{0:front,1:sampler,2:sprays});
  const panoramaGroup=bind(device,pipes.panorama,{0:front,1:sampler,10:ridges});
  const groups=[front,mirror].map(camera=>({
    sky:bind(device,pipes.sky,{0:camera,1:sampler,5:environment}),
    scene:bind(device,pipes.scene,{0:camera,1:sampler,2:sprays,3:atlas,4:pcf,5:environment,11:gravel.createView(),12:repeat}),
  }));
  function targets(w:number,h:number){
    canvas.width=w;canvas.height=h;
    const raw=texture(w,h),z=texture(w,h,depth,1,render);
    const frames=[texture(w,h,colour,6),texture(w,h,colour,6)];
    const source=raw.createView();
    // One luminance sample per frame, shared by all windshield pixels.
    const exposure=[texture(1,1),texture(1,1)];
    const views=frames.map((tex,index)=>({
      target:tex.createView({baseMipLevel:0,mipLevelCount:1}),
      mip:chain(tex),
      resolve:bind(device,pipes.resolve,{0:front,1:sampler,3:atlas,4:pcf,5:environment,6:source,7:frames[1-index].createView()}),
      glare:bind(device,pipes.glare,{0:front,1:sampler,5:environment,6:source,7:exposure[1-index].createView()}),
      exposure:exposure[index].createView(),
      optics:bind(device,pipes.optics,{0:front,1:sampler,6:exposure[index].createView(),7:tex.createView(),8:rear,13:dials.createView()}),
    }));
    return {source,depth:z.createView(),views,destroy(){for(const tex of [raw,z,...frames,...exposure])tex.destroy();}};
  }
  let surfaces:ReturnType<typeof targets>|undefined;
  let previous:number[]|undefined;
  let sunAngle=-1,castAngle=-1,sequence=0,oldTime=-1;
  function draw(view:View,scale:number,reset:boolean){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const [width,height]=renderSize(w,h,devicePixelRatio,scale,compact);
    if(!surfaces||canvas.width!==width||canvas.height!==height){
      surfaces?.destroy();
      surfaces=targets(width,height);
      reset=true;
    }
    // The atlas and its lookup share one stepped angle. Shading, sky and the
    // visible sun keep following the exact one.
    const cast=shadowAngle(view.sun);
    const relight=cast!==castAngle;
    if(reset||Math.abs(sunAngle-view.sun)>1||Math.abs(view.time-oldTime)>.15){
      previous=undefined;sequence=0;
    }
    const theta=view.sun*Math.PI/180;
    const ride=chassis(car,reduced.matches);
    const span=interval(car.s,bridge-66,bridge+66,25);
    const energy=1.08-.29*upland(car.s)+.11*meadow(car.s)-.33*interval(car.s,gallery-51,gallery+51,14);
    const params=[-.4116*Math.cos(theta),Math.sin(theta),.911*Math.cos(theta),Math.tan(cast*Math.PI/180),
      width,height,previous?1:0,compact?10:18,energy,car.steer*16.4,
      circuit,duration,...dashboard(car),span];
    const current=driverCamera(car,view,false,w/h,ride);
    const j=sequence%8+1;
    // Thin wires and railings repeatedly invalidate temporal samples. Use
    // a smaller jitter there and integrate their coverage in the lens pass.
    const jitter=2*(1-.85*span);
    current[18]=(halton(j,2)-.5)*jitter*current[16]/width;
    current[19]=(halton(j,3)-.5)*jitter*current[17]/height;
    current[7]=view.yaw*.39+ride.bank*.18;
    current[11]=-view.pitch*1.1+ride.pitch*.57-ride.heave*.082;
    const back=driverCamera(car,view,true,2,ride);
    device.queue.writeBuffer(front.buffer,0,new Float32Array([...current,...(previous??current),...params]));
    device.queue.writeBuffer(mirror.buffer,0,new Float32Array([...back,...back,...params]));
    const encoder=device.createCommandEncoder();
    const z=car.s;
    if(relight){
      fullscreen(encoder,environment,pipes.panorama,panoramaGroup);
      const pass=begin(encoder,undefined,atlas);
      pass.setPipeline(pipes.shadow);pass.setBindGroup(0,shadowGroup);
      for(const draw of drawList)draw(pass,z,false);
      pass.end();
    }
    function renderView(target:GPUTextureView,zbuffer:GPUTextureView,rearView:boolean){
      const pass=begin(encoder,target,zbuffer);
      const group=groups[Number(rearView)];
      const visible=treeVisibility(rearView?back:current);
      pass.setPipeline(pipes.scene);pass.setBindGroup(0,group.scene);
      for(const draw of drawList)draw(pass,z,rearView,visible);
      pass.setPipeline(pipes.sky);pass.setBindGroup(0,group.sky);
      pass.draw(3);pass.end();
    }
    if(view.time!==oldTime||sunAngle!==view.sun||!previous)renderView(rear,rearZ,true);
    renderView(surfaces.source,surfaces.depth,false);
    const frame=surfaces.views[sequence%2];
    fullscreen(encoder,frame.exposure,pipes.glare,frame.glare);
    fullscreen(encoder,frame.target,pipes.resolve,frame.resolve);
    frame.mip(encoder);
    fullscreen(encoder,display.getCurrentTexture().createView(),pipes.optics,frame.optics);
    device.queue.submit([encoder.finish()]);
    previous=current;sunAngle=view.sun;castAngle=cast;oldTime=view.time;sequence++;
  }
  return {draw};
}

export async function createDrive(canvas:HTMLCanvasElement,signal:AbortSignal,onFailure:(reason:unknown)=>void,car:Vehicle) {
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  if(!adapter||adapter.info?.isFallbackAdapter)throw Error('No hardware WebGPU adapter');
  const device=await adapter.requestDevice();
  const dispose=()=>device.destroy();
  if(signal.aborted){dispose();signal.throwIfAborted();}
  signal.addEventListener('abort',dispose,{once:true});
  device.lost.then(info=>{if(!signal.aborted&&info.reason!=='destroyed')onFailure(info.message);});
  device.addEventListener('uncapturederror',event=>{
    event.preventDefault();
    if(!signal.aborted)onFailure(event.error.message);
  });
  try {
    device.pushErrorScope('validation');
    const drive=await prepare(canvas,device,signal,car);
    const error=await device.popErrorScope();
    if(error)throw Error(error.message);
    signal.throwIfAborted();
    return drive;
  } catch(error) {
    dispose();
    throw error;
  }
}

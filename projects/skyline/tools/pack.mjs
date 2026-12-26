// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Emit a self-contained glTF 2.0 with its original vertex normals, millimetre-scale
// positions, named material groups and an EXT_meshopt_compression buffer.
import {MeshoptEncoder as encoder, MeshoptSimplifier as simplify} from 'meshoptimizer';
import {glb} from './source.mjs';

export async function pack(parts,credit,limits={}) {
 await Promise.all([encoder.ready,simplify.ready]);
 const ext='EXT_meshopt_compression', used=[ext,'KHR_mesh_quantization'];
 const scene={asset:{version:'2.0',generator:'Skyline · AIB Inc.',copyright:credit},extensionsRequired:used,extensionsUsed:used,
  scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[]}],materials:[],accessors:[],bufferViews:[],buffers:[]};
 const bins=[]; let size=0,decoded=0,faces=0;
 function view(array,count,stride,mode,target){
  const packed=encoder.encodeGltfBuffer(new Uint8Array(array.buffer),count,stride,mode);
  const bytes=Buffer.alloc((packed.length+3)&~3); bytes.set(packed);bins.push(bytes);
  const idx=scene.bufferViews.push({buffer:1,byteOffset:decoded,byteLength:count*stride,target,...(mode==='ATTRIBUTES'?{byteStride:stride}:{}),
   extensions:{[ext]:{buffer:0,byteOffset:size,byteLength:packed.length,byteStride:stride,count,mode}}})-1;
  size+=bytes.length;decoded+=count*stride;
  return idx
 }
 for(const kind of new Set(parts.map(p=>p.kind))){
  const items=parts.filter(p=>p.kind===kind);
  let p=new Float32Array(items.reduce((n,a)=>n+a.g.attributes.position.count*3,0)),normals=new Float32Array(p.length);
  const pigmentation=items.every(a=>a.g.attributes.color)&&kind==='khufu'?new Uint8Array(4*p.length/3):null;
  let index=new Uint32Array(items.reduce((n,a)=>n+a.ix.length,0)),offset=0,io=0;
  for(const item of items){
   const pos=item.g.attributes.position,n=item.g.attributes.normal;
   for(let j=0;j<pos.count;j++){
    const i=3*(j+offset);
    p[i]=pos.getX(j);p[i+1]=pos.getY(j);p[i+2]=pos.getZ(j);
    if(pigmentation){
     const pigment=item.g.attributes.color;
     for(let c=0;c<3;c++)pigmentation[4*(offset+j)+c]=Math.round(255*pigment.getComponent(j,c));
     pigmentation[4*(offset+j)+3]=255;
    }
    normals[i]=n.getX(j);normals[i+1]=n.getY(j);normals[i+2]=n.getZ(j);
   }
   for(const ix of item.ix)index[io++]=ix+offset;
   offset+=pos.count;
  }
  // Weld duplicate UV seams on a scan, but preserve creases on steelwork.
  const [limit,tolerance,options]=limits[kind]??[];
  if(limit&&index.length>3*limit){
   if(options?.includes('Permissive')) {
    const remap=simplify.generatePositionRemap(p,3);
    index=index.map(i=>remap[i]);
   }
   [index]=simplify.simplify(index,p,3,limit*3,tolerance,options);
  }
  if(!index.length)continue;
  const [order,count]=encoder.reorderMesh(index,true,true);
  const pos=new Float32Array(3*count),norm=new Int8Array(4*count);
  const wear=pigmentation?new Uint8Array(4*count):null;
  const min=[Infinity,Infinity,Infinity],max=min.map(n=>-n);
  for(let i=0;i<order.length;i++){
   const k=order[i];if(k>=count)continue;
   if(wear)for(let c=0;c<4;c++)wear[4*k+c]=pigmentation[4*i+c];
   for(let j=0;j<3;j++){
    const value=pos[k*3+j]=Math.round(p[i*3+j]*2000)/2000;
    min[j]=Math.min(value,min[j]);max[j]=Math.max(value,max[j]);
    norm[k*4+j]=Math.round(127*Math.max(-1,Math.min(1,normals[i*3+j])));
   }
  }
  const a=scene.accessors;
  const POSITION=a.push({bufferView:view(pos,count,12,'ATTRIBUTES',34962),componentType:5126,count,type:'VEC3',min,max})-1;
  const NORMAL=a.push({bufferView:view(norm,count,4,'ATTRIBUTES',34962),componentType:5120,normalized:true,count,type:'VEC3'})-1;
  const indices=a.push({bufferView:view(index,index.length,4,'TRIANGLES',34963),componentType:5125,count:index.length,type:'SCALAR'})-1;
  const material=scene.materials.push({name:kind,doubleSided:true})-1;
  const attributes={POSITION,NORMAL};
  if(wear)attributes.COLOR_0=a.push({bufferView:view(wear,count,4,'ATTRIBUTES',34962),componentType:5121,normalized:true,count,type:'VEC4'})-1;
  scene.meshes[0].primitives.push({attributes,indices,material});
  faces+=index.length/3;
 }
 scene.buffers=[{byteLength:size},{byteLength:decoded,extensions:{[ext]:{fallback:true}}}];
 return {file:glb(scene,Buffer.concat(bins)),faces}
}

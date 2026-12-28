// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Offline conversion only. Inputs are the two unmodified public NASA GLBs.
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {MeshoptEncoder as encoder,MeshoptSimplifier as reduce} from 'meshoptimizer';
const folder=process.argv[2];
if(!folder)throw Error('Pass the folder containing the original NASA GLB files.');
const require=createRequire(import.meta.url);
const libs=dirname(require.resolve('three/addons/libs/draco/gltf/draco_wasm_wrapper.js'));
// The Emscripten module in the pinned Three distribution is a CommonJS factory.
const module={exports:{}};
const wrapper=readFileSync(join(libs,'draco_wasm_wrapper.js'),'utf8');
new Function('module','exports','require','__dirname',wrapper)(module,module.exports,require,libs);
const draco=await module.exports({wasmBinary:readFileSync(join(libs,'draco_decoder.wasm'))});
await Promise.all([encoder.ready,reduce.ready]);
function decode(bytes,ids){
  const d=new draco.Decoder(),m=new draco.Mesh();
  try{
    if(!d.DecodeArrayToMesh(bytes,bytes.length,m).ok())throw Error('Invalid Draco data');
    const n=m.num_points(),l=m.num_faces()*3;
    const get=(id,size)=>{
      const attr=d.GetAttributeByUniqueId(m,id),len=n*size,ptr=draco._malloc(len*4);
      if(!d.GetAttributeDataArrayForAllPoints(m,attr,draco.DT_FLOAT32,len*4,ptr))throw Error('Invalid attribute');
      const data=new Float32Array(draco.HEAPF32.buffer,ptr,len).slice();
      draco._free(ptr);return data;
    };
    const ptr=draco._malloc(l*4);
    if(!d.GetTrianglesUInt32Array(m,l*4,ptr))throw Error('Invalid index');
    const indices=new Uint32Array(draco.HEAPU32.buffer,ptr,l).slice();draco._free(ptr);
    return {indices,p:get(ids.POSITION,3),n:get(ids.NORMAL,3),uv:get(ids.TEXCOORD_0,2)};
  }finally{draco.destroy(d);draco.destroy(m)}
}
const pad=(n)=>Math.ceil(n/4)*4-n;
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b};
function pack(file,name,span,axis){
  const input=readFileSync(join(folder,file+'.glb'));
  const limit=20+input.readUInt32LE(12),data=JSON.parse(input.toString('utf8',20,limit));
  const slice=i=>{
    const {byteOffset=0,byteLength}=data.bufferViews[i];
    const at=limit+8+byteOffset;
    return input.subarray(at,at+byteLength);
  };
  const ext='EXT_meshopt_compression',tex='EXT_texture_webp';
  const primitives=[],chunks=[],views=[],accessors=[],images=[],textures=[],materials=[];
  let length=0,raw=0,triangles=0;
  const append=bytes=>{
    const offset=length;length+=bytes.length+pad(bytes.length);
    chunks.push(bytes,Buffer.alloc(pad(bytes.length)));return offset;
  };
  function attribute(values,type,stride,box={}){
    const count=values.length/stride;
    const mode=stride===1?'TRIANGLES':'ATTRIBUTES';
    const encoded=encoder.encodeGltfBuffer(new Uint8Array(values.buffer),count,stride*4,mode);
    const view=views.push({buffer:1,byteOffset:raw,byteLength:values.byteLength,extensions:{
      [ext]:{buffer:0,byteOffset:append(encoded),byteLength:encoded.length,byteStride:stride*4,count,mode}
    }})-1;
    raw+=values.byteLength;
    return accessors.push({bufferView:view,componentType:stride===1?5125:5126,count,type,...box})-1;
  }
  const parts=data.meshes[0].primitives;
  const boxes=parts.map(o=>data.accessors[o.attributes.POSITION]);
  const low=[0,1,2].map(i=>Math.min(...boxes.map(b=>b.min[i])));
  const high=[0,1,2].map(i=>Math.max(...boxes.map(b=>b.max[i])));
  const center=low.map((x,i)=>(x+high[i])/2),scale=span/(high[axis]-low[axis]);
  let radius=0;
  for(const part of parts){
    const mat=data.materials[part.material],pbr=mat?.pbrMetallicRoughness;
    const pbrOut={baseColorFactor:pbr?.baseColorFactor??[1,1,1,1],metallicFactor:.1,roughnessFactor:.64};
    if(pbr?.baseColorTexture){
      const image=data.textures[pbr.baseColorTexture.index];
      const source=data.images[image.extensions?.[tex]?.source??image.source];
      const original=slice(source.bufferView);
      const edge=mat.name==='Truss'?2048:/IROSA|Zarya|SM|Base|MLI|Node 2/.test(mat.name)?768:288;
      const png=original[0]===137;
      const resize=png&&original.readUInt32BE(16)>edge?['-resize',String(edge),'0']:[];
      const bytes=png?execFileSync('cwebp',['-quiet','-q','84',...resize,'-o','-','--','-'],{input:original,maxBuffer:8<<20}):original;
      const view=views.push({buffer:0,byteOffset:append(bytes),byteLength:bytes.length})-1;
      const img=images.push({mimeType:'image/webp',bufferView:view})-1;
      pbrOut.baseColorTexture={index:textures.push({extensions:{[tex]:{source:img}}})-1};
    }
    const info=part.extensions.KHR_draco_mesh_compression;
    const {indices,p,n,uv}=decode(slice(info.bufferView),info.attributes);
    // Keep extra vertices on the truss and extended roll-out arrays.
    const ratio=mat?.name==='Truss'?.103:mat?.name==='ELC_Base'?.046:mat?.name==='IROSA'?.12:.19;
    const count=name==='hst'?indices.length:Math.max(1800,Math.floor(indices.length*ratio/3)*3);
    // Preserve seams at the edges of large, nearly coplanar panel faces.
    const locks=new Uint8Array(p.length/3);
    if(mat?.name==='Truss'||mat?.name==='IROSA'||mat?.name==='MLI.Generic'){
      for(let j=0;j<indices.length;j+=3){
        for(let k=0;k<3;k++){
          const a=3*indices[j+k],b=3*indices[j+(k+1)%3];
          if((p[a]-p[b])**2+(p[a+1]-p[b+1])**2+(p[a+2]-p[b+2])**2>.9**2){
            locks[indices[j]]=locks[indices[j+1]]=locks[indices[j+2]]=1;
            break;
          }
        }
      }
    }
    const final=count>=indices.length?indices:reduce.simplifyWithAttributes(indices,p,3,uv,2,[.32,.32],locks,count,.03,['Permissive','Prune'])[0];
    const [remap,total]=encoder.reorderMesh(final,true,true);
    const pos=new Float32Array(total*3),normal=new Float32Array(total*3),coords=new Float32Array(total*2);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let j=0;j<remap.length;j++){
      const i=remap[j];if(i===0xffffffff)continue;
      for(let k=0;k<3;k++){
        const x=(p[3*j+k]-center[k])*scale;
        pos[3*i+k]=Math.round(x*2048)/2048;
        normal[3*i+k]=Math.round(n[3*j+k]*256)/256;
        min[k]=Math.min(min[k],pos[3*i+k]);max[k]=Math.max(max[k],pos[3*i+k]);
      }
      for(let k=0;k<2;k++)coords[2*i+k]=Math.round(uv[2*j+k]*16384)/16384;
      radius=Math.max(radius,Math.hypot(pos[3*i],pos[3*i+1],pos[3*i+2]));
    }
    const material=materials.push({name:mat?.name??'hardware',doubleSided:true,pbrMetallicRoughness:pbrOut,alphaMode:'MASK',alphaCutoff:.4})-1;
    const attributes={POSITION:attribute(pos,'VEC3',3,{min,max}),NORMAL:attribute(normal,'VEC3',3),TEXCOORD_0:attribute(coords,'VEC2',2)};
    primitives.push({attributes,material,indices:attribute(final,'SCALAR',1)});
    triangles+=final.length/3;
    console.log(mat?.name,indices.length/3,'→',final.length/3);
  }
  const gltf={asset:{version:'2.0',generator:'Parallax / AIB Inc.',copyright:'NASA · '+file},
    extensionsUsed:[ext,tex],extensionsRequired:[ext,tex],scenes:[{nodes:[0]}],scene:0,nodes:[{mesh:0,name,rotation:data.nodes[1]?.rotation}],meshes:[{primitives}],
    materials,images,textures,bufferViews:views,accessors,buffers:[{byteLength:length},{byteLength:raw,extensions:{[ext]:{fallback:true}}}]};
  const json=Buffer.from(JSON.stringify(gltf)),size=json.length+pad(json.length);
  const bytes=Buffer.concat([Buffer.from('glTF'),word(2),word(28+size+length),word(size),Buffer.from('JSON'),json,Buffer.alloc(pad(json.length),32),word(length),Buffer.from('BIN\0'),...chunks]);
  writeFileSync('public/'+name+'.glb',bytes);
  console.log(name,triangles,'triangles',bytes.length,'bytes',radius.toFixed(3),'m radius');
}
pack('hubble-space-telescope-a','hst',13.2,2);
pack('international-space-station-iss-d-igoal','iss',109,2);

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Offline authoring: turns the generated sculpt into the rigged, web-sized squirrel.
//   node --experimental-strip-types scripts/build-squirrel.mjs <generated.glb> [--keep <work folder>] [--reuse]
// Needs Blender (BLENDER=<path>). --reuse repacks an existing work folder.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {EYE_BIND,FACE_BIND,HIPS_BONE,SPINE,HEAD_PIVOT,LIMB_BIND,LOCOMOTION_BONES,SQUIRREL_BONES} from '../src/squirrel-rig.ts';

const args=process.argv.slice(2),keep=args.includes('--keep')?args[args.indexOf('--keep')+1]:null;
const source=args.find((value,i)=>!value.startsWith('--')&&args[i-1]!=='--keep');
const work=keep??await fs.mkdtemp(path.join(os.tmpdir(),'squirrel-'));await fs.mkdir(work,{recursive:true});
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const texture=2048;

if(!args.includes('--reuse')){
  if(!source)throw new Error('Pass the generated GLB.');
  const bones=[{name:'torso',head:[0,.16,.50],tail:[0,.20,-.36]},{name:'head',head:HEAD_PIVOT,tail:[0,.86,-.80]}];
  for(const l of LIMB_BIND)bones.push({name:`${l.name}_upper`,head:l.root,tail:l.joint},{name:`${l.name}_lower`,head:l.joint,tail:l.foot},{name:`${l.name}_paw`,head:l.foot,tail:[l.foot[0],-.475,l.foot[2]-(l.front?.17:.32)]});
  const rig=path.join(work,'rig.json');await fs.writeFile(rig,JSON.stringify({scale:2.05,sole:-.507,offset:-.24,texture,triangles:36000,bones}));
  execFileSync(process.env.BLENDER??'/Applications/Blender.app/Contents/MacOS/Blender',['-b','--factory-startup','--python-exit-code','1','-P',fileURLToPath(new URL('./squirrel-model.py',import.meta.url)),'--',path.resolve(source),rig,work],{stdio:['ignore','inherit','inherit']});
}
const bin=async(name,Type)=>{const b=await fs.readFile(path.join(work,`${name}.bin`));return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const position=await bin('position',Float32Array),normal=await bin('normal',Float32Array),corner=await bin('corner',Uint32Array),uv=await bin('uv',Float32Array),heat=await bin('weight',Float32Array),colour=await bin('colour',Float32Array);
const count=position.length/3;
// The browser seats real eyeballs in the sockets; sink the sculpted ones so they never show through.
for(let i=0;i<count;i++){
  const p=position.subarray(i*3,i*3+3),centre=[Math.sign(p[0])*EYE_BIND.centre[0],EYE_BIND.centre[1],EYE_BIND.centre[2]],d=Math.hypot(p[0]-centre[0],p[1]-centre[1],p[2]-centre[2]);
  if(d<EYE_BIND.radius*1.035)for(let k=0;k<3;k++)p[k]=centre[k]+(p[k]-centre[k])*(1-.075*smooth(1.035,1.0,d/EYE_BIND.radius));
}

// --- skin weights: Blender's bone heat, relaxed over the surface, then the face bones carved out of the head ---
const neighbours=Array.from({length:count},()=>new Set());
for(let i=0;i<corner.length;i+=3)for(let j=0;j<3;j++){neighbours[corner[i+j]].add(corner[i+(j+1)%3]);neighbours[corner[i+(j+1)%3]].add(corner[i+j]);}
let weights=new Float64Array(count*SQUIRREL_BONES);
for(let i=0;i<count;i++)for(let b=0;b<LOCOMOTION_BONES;b++)weights[i*SQUIRREL_BONES+b]=heat[i*LOCOMOTION_BONES+b];
for(let pass=0;pass<10;pass++){
  const next=new Float64Array(weights);
  for(let i=0;i<count;i++){const near=neighbours[i];for(let b=0;b<LOCOMOTION_BONES;b++){let sum=0;for(const n of near)sum+=weights[n*SQUIRREL_BONES+b];next[i*SQUIRREL_BONES+b]=weights[i*SQUIRREL_BONES+b]*.5+sum/near.size*.5;}}
  weights=next;
}
const [leftEar,rightEar,jaw]=FACE_BIND.map((_,i)=>LOCOMOTION_BONES+i);
const pink=new Float32Array(count),white=new Float32Array(count),coat=new Uint8Array(count*4);
for(let i=0;i<count;i++){
  const [x,y,z]=position.subarray(i*3,i*3+3),[r,g,b]=colour.subarray(i*3,i*3+3),at=i*SQUIRREL_BONES,ax=Math.abs(x);
  pink[i]=smooth(.78,.95,b/Math.max(g,.01))*smooth(.05,.14,r-g);white[i]=smooth(.50,.62,Math.min(r,g,b))*(1-smooth(.14,.24,Math.max(r,g,b)-Math.min(r,g,b)));
  // Spine and midline belong to the torso, so an opening pair of legs cannot pull the belly apart.
  const flank=1-.88*(1-smooth(.05,.19,ax))*smooth(-.27,-.20,y);let trunk=0;for(let k=2;k<LOCOMOTION_BONES;k++){trunk+=weights[at+k]*(1-flank);weights[at+k]*=flank;}weights[at]+=trunk;
  // The head bone alone owns everything above the ruff, whatever the heat solver leaked into it.
  const skull=smooth(.50,.66,y)*smooth(-.34,-.42,z);
  if(skull>0){for(let k=0;k<LOCOMOTION_BONES;k++)weights[at+k]*=1-skull;weights[at+1]+=skull;}
  const head=weights[at+1];
  const ear=smooth(.99,1.12,y-Math.max(0,.20-ax)*3.2)*smooth(.10,.17,ax);
  const opening=smooth(.575,.535,y)*smooth(-.84,-.99,z)*(1-smooth(.17,.30,ax))*(1-white[i]);
  weights[at+(x<0?leftEar:rightEar)]=head*ear;weights[at+jaw]=head*opening*(1-ear);weights[at+1]=head*(1-ear)*(1-opening);
  // The rear half of the trunk follows the hips, so the back can arch and stretch.
  const rear=weights[at]*smooth(-.20,.26,z);weights[at]-=rear;weights[at+HIPS_BONE]=rear;
  // Follicle map: colour in RGB, relative hair length in alpha.
  const eye=Math.hypot(ax-EYE_BIND.centre[0],y-EYE_BIND.centre[1],z-EYE_BIND.centre[2])-EYE_BIND.radius;
  const nose=Math.hypot(x/1.15,y-.73,z+1.235),muzzle=smooth(-.92,-1.10,z);
  let length=1;
  length*=smooth(.012,.075,eye)*smooth(.055,.10,nose)*(1-pink[i])*(1-white[i])*(1-.62*muzzle);
  length*=1-.75*smooth(-.37,-.45,y);                       // toes
  length*=1-.45*smooth(.98,1.10,y)*smooth(.12,.18,ax);     // ears
  if(y>.40&&y<.60&&z<-.86&&ax<.2)length*=1-.55*smooth(-.86,-1.0,z);
  length*=1+.85*smooth(.36,.46,ax)*smooth(.38,.50,y)*(1-smooth(.80,.92,y))*smooth(-.36,-.46,z); // cheek ruff
  length*=1+.55*smooth(-.42,-.62,z)*smooth(.42,.30,y)*smooth(-.18,-.05,y)*(1-smooth(.14,.24,ax)); // bib
  coat.set([r*255,g*255,b*255,Math.min(1,length*.5)*255].map(Math.round),i*4);
}

// --- split the corners at the texture seams ---
const split=new Map(),order=[],uvs=[],index=new Uint32Array(corner.length);
for(let i=0;i<corner.length;i++){
  const u=Math.round(uv[i*2]*65535),v=Math.round((1-uv[i*2+1])*65535),key=`${corner[i]}:${u}:${v}`;let at=split.get(key);
  if(at===undefined){at=order.length;split.set(key,at);order.push(corner[i]);uvs.push(u,v);}index[i]=at;
}
const n=order.length,P=new Float32Array(n*3),N=new Int8Array(n*4),J=new Uint8Array(n*4),Q=new Uint16Array(n*4),C=new Uint8Array(n*4);
order.forEach((from,to)=>{
  P.set(position.subarray(from*3,from*3+3),to*3);for(let k=0;k<3;k++)N[to*4+k]=Math.round(normal[from*3+k]*127);C.set(coat.subarray(from*4,from*4+4),to*4);
  const strongest=[...weights.subarray(from*SQUIRREL_BONES,(from+1)*SQUIRREL_BONES)].map((weight,bone)=>({weight,bone})).sort((a,b)=>b.weight-a.weight||a.bone-b.bone).slice(0,4),sum=strongest.reduce((s,b)=>s+b.weight,0);
  let rest=65535;strongest.forEach((b,k)=>{if(k===0)return;const w=Math.round(b.weight/sum*65535);J[to*4+k]=w?b.bone:0;Q[to*4+k]=w;rest-=w;});J[to*4]=strongest[0].bone;Q[to*4]=rest;
});

// --- skeleton ---
const nodes=[{name:'Squirrel',children:[1,...Array.from({length:LOCOMOTION_BONES},(_,i)=>i+2),HIPS_BONE+2]},{name:'Continuous squirrel skin',mesh:0,skin:0}];
const transforms=Array.from({length:SQUIRREL_BONES},()=>new T.Matrix4());
function bone(index,name,pivot,end){
  const q=new T.Quaternion();if(end)q.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...end).sub(new T.Vector3(...pivot)).normalize());
  nodes[index+2]={name,translation:[...pivot],rotation:q.toArray()};transforms[index].compose(new T.Vector3(...pivot),q,new T.Vector3(1,1,1));
}
bone(0,'torso',[0,0,0]);bone(1,'head',HEAD_PIVOT);
for(const leg of LIMB_BIND){bone(leg.upper,`${leg.name}_upper`,leg.root,leg.joint);bone(leg.lower,`${leg.name}_lower`,leg.joint,leg.foot);bone(leg.paw,`${leg.name}_paw`,leg.foot);}
FACE_BIND.forEach((part,i)=>{const at=LOCOMOTION_BONES+i;bone(at,part.name,part.pivot);nodes[at+2].translation=part.pivot.map((v,k)=>v-HEAD_PIVOT[k]);});
nodes[3].children=FACE_BIND.map((_,i)=>LOCOMOTION_BONES+i+2);
bone(HIPS_BONE,'hips',SPINE);
const inverseBind=new Float32Array(SQUIRREL_BONES*16);transforms.forEach((m,i)=>m.invert().toArray(inverseBind,i*16));

const gltf={asset:{version:'2.0',generator:'Wonderworks squirrel v4',copyright:'© 2026 AIB Inc. https://www.aib.vote — GPL-3.0-only'},extensionsUsed:['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired:['KHR_mesh_quantization','EXT_texture_webp'],
  scene:0,scenes:[{nodes:[0]}],nodes,meshes:[{primitives:[{attributes:{},material:0}]}],skins:[{joints:Array.from({length:SQUIRREL_BONES},(_,i)=>i+2),skeleton:0}],
  materials:[{name:'Squirrel coat',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.92},normalTexture:{index:1,scale:1}}],
  textures:[],images:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],buffers:[],bufferViews:[],accessors:[]};
const chunks=[];let offset=0;
function view(buffer,extra={}){gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buffer.length,...extra});chunks.push(buffer);offset+=buffer.length;const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}return gltf.bufferViews.length-1;}
function attribute(array,size,type,{target,stride,normalized,extrema,width=size}={}){
  const accessor={bufferView:view(Buffer.from(array.buffer,array.byteOffset,array.byteLength),{...(target?{target}:{}),...(stride?{byteStride:stride}:{})}),componentType:type,count:array.length/width,type:size===1?'SCALAR':size===16?'MAT4':`VEC${size}`,...(normalized?{normalized}:{})};
  if(extrema){accessor.min=Array(size).fill(Infinity);accessor.max=Array(size).fill(-Infinity);for(let i=0;i<array.length;i++){const c=i%size;accessor.min[c]=Math.min(accessor.min[c],array[i]);accessor.max[c]=Math.max(accessor.max[c],array[i]);}}
  gltf.accessors.push(accessor);return gltf.accessors.length-1;
}
const primitive=gltf.meshes[0].primitives[0],vertex={target:34962};
primitive.attributes.POSITION=attribute(P,3,5126,{...vertex,extrema:true});
primitive.attributes.NORMAL=attribute(N,3,5120,{...vertex,normalized:true,stride:4,width:4});
primitive.attributes.TEXCOORD_0=attribute(new Uint16Array(uvs),2,5123,{...vertex,normalized:true});
primitive.attributes.JOINTS_0=attribute(J,4,5121,vertex);
primitive.attributes.WEIGHTS_0=attribute(Q,4,5123,{...vertex,normalized:true});
primitive.attributes._COAT=attribute(C,4,5121,{...vertex,normalized:true});
primitive.indices=attribute(n<65536?new Uint16Array(index):index,1,n<65536?5123:5125,{target:34963});
gltf.skins[0].inverseBindMatrices=attribute(inverseBind,16,5126);
for(const name of ['coat','relief']){
  gltf.images.push({name,mimeType:'image/webp',bufferView:view(await fs.readFile(path.join(work,`${name}.webp`)))});gltf.textures.push({sampler:0,extensions:{EXT_texture_webp:{source:gltf.images.length-1}}});
}
gltf.buffers.push({byteLength:offset});
let json=Buffer.from(JSON.stringify(gltf));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
const binary=Buffer.concat(chunks),header=Buffer.alloc(12),jsonHeader=Buffer.alloc(8),binHeader=Buffer.alloc(8);
header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+binary.length,8);
jsonHeader.writeUInt32LE(json.length,0);jsonHeader.writeUInt32LE(0x4e4f534a,4);binHeader.writeUInt32LE(binary.length,0);binHeader.writeUInt32LE(0x004e4942,4);
const result=Buffer.concat([header,jsonHeader,json,binHeader,binary]);
await fs.writeFile(new URL('../public/assets/squirrel-v4.glb',import.meta.url),result);
if(!keep)await fs.rm(work,{recursive:true});
console.log(JSON.stringify({surface:count,vertices:n,triangles:index.length/3,bones:SQUIRREL_BONES,bytes:result.length,textures:gltf.bufferViews.slice(-2).map(v=>v.byteLength)}));

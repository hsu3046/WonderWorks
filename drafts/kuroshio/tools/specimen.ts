// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Browser-side export. This tool is excluded from the artwork's module graph.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { whaleGeometry, whaleLength } from '../src/whale-model.ts';
import { pigment } from '../src/whales.ts';
import { lighting, surface } from '../src/light.ts';
import { tau } from '../src/dimensions.ts';

const side=3072, margin=10;
type Tile = [number,number,number,number];
function tile(id:number):Tile {
  if(id===0)return [0,0,side,1728];
  // First dorsal fin, upper lobe and both pectorals need the most texels.
  const foil=[2,5,7,14].indexOf(id);
  if(foil>=0)return [foil*768,1728,768,768];
  const small=[1,3,4,6,8,15].indexOf(id);
  if(small>=0)return [small*512,2496,512,448];
  const detail=[9,10,11,12,13,16,17,18,19,20].indexOf(id);
  if(detail<0)throw Error('Anatomy changed. Update the texture atlas.');
  return [detail*306,2944,306,128];
}

function unwrap(){
  const strips:{rows:number;cols:number}[]=[];
  const raw=whaleGeometry(false,{remoras:false,section:(rows,cols)=>strips.push({rows,cols})});
  if(strips.length!==21||!raw.index)throw Error('Unexpected shark topology');
  const out=new T.BufferGeometry();
  const indices:number[]=[],uv:number[]=[],mapped:number[]=[];
  let base=0,first=0;
  for(const [i,{rows,cols}] of strips.entries()){
    const [x,y,w,h]=tile(i);
    const start=mapped.length;
    // Two copies of the same central meridian carry the original smooth normal
    // but sit on opposite sides of the UV island.
    for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
      mapped.push(base+row*cols+col%cols);
      uv.push((x+margin+row/rows*(w-2*margin))/side,(y+margin+col/cols*(h-2*margin))/side);
      if(!row||!col)continue;
      for(let k=0;k<6;k++){
        const v=raw.index.getX(first++)-base;
        const wrap=col===cols&&v%cols===0;
        indices.push(start+Math.floor(v/cols)*(cols+1)+(wrap?cols:v%cols));
      }
    }
    base+=(rows+1)*cols;
  }
  if(first!==raw.index.count||base!==raw.attributes.position.count)throw Error('Incomplete unwrap');
  const p=new T.Vector3();
  for(const [id,attr] of Object.entries(raw.attributes)){
    const data=new Float32Array(mapped.length*3);
    mapped.forEach((original,j)=>p.fromBufferAttribute(attr,original).toArray(data,j*3));
    out.setAttribute(id,new T.BufferAttribute(data,3));
  }
  out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  out.setIndex(indices);
  raw.dispose();
  return out;
}

// Paint the unlit sRGB albedo directly in UV space using the live spot pattern.
function coat(renderer:T.WebGLRenderer, g:T.BufferGeometry){
  const lights=lighting();
  const program=surface(lights,pigment+'gl_FragColor=vec4(clamp(colour+extra,0.,1.),1.);}',{
    side:T.DoubleSide, depthTest:false, depthWrite:false, uniforms:{uSeed:{value:4.7}},
    vertexShader:`
      attribute vec3 pattern;
      varying vec3 vSkin,vMark,vNormal;
      void main(){
        vSkin=position; vMark=pattern; vNormal=normal;
        gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.);
      }`
  });
  const mesh=new T.Mesh(g,program);
  mesh.frustumCulled=false;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  renderer.setSize(side,side,false);
  renderer.setClearColor(0x202834);
  renderer.render(mesh,new T.Camera());
  ctx.drawImage(renderer.domElement,0,0);
  program.dispose();lights.uRipple.value.dispose();
  // Carry edge pixels into the margin so trilinear filtering never leaks
  // an adjacent eye, fin or section of belly into a narrow seam.
  const data=ctx.getImageData(0,0,side,side),rgb=new Uint32Array(data.data.buffer);
  for(let i=0;i<21;i++){
    const [x,y,w,h]=tile(i);
    for(let j=margin;j<h-margin;j++){
      const a=x+(y+j)*side;
      rgb.fill(rgb[a+margin],a,a+margin);
      rgb.fill(rgb[a+w-margin-1],a+w-margin,a+w);
    }
    for(let j=0;j<margin;j++){
      const top=x+(y+margin)*side,bot=x+(y+h-margin-1)*side;
      rgb.copyWithin(top-side*(j+1),top,top+w);
      rgb.copyWithin(bot+side*(j+1),bot,bot+w);
    }
  }
  ctx.putImageData(data,0,0);
  const map=new T.CanvasTexture(canvas);
  map.name='Rhincodon · natural pigmentation';
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;
  return map;
}

function skeleton(g:T.BufferGeometry,map:T.CanvasTexture) {
  const geo=g.attributes,segments=28,step=whaleLength/segments;
  const joints:number[]=[],weights:number[]=[];
  for(let i=0;i<geo.position.count;i++){
    const along=T.MathUtils.clamp(geo.position.getX(i)/step,0,segments-.0001);
    const j=Math.floor(along),f=along-j;
    const w=geo.pattern.getX(i)===5?geo.pattern.getY(i):0;
    joints.push(j,j+1,geo.position.getZ(i)<0?29:30,0);
    weights.push((1-f)*(1-w),f*(1-w),w,0);
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.deleteAttribute('pattern');
  g.translate(-whaleLength/2,0,0);
  const material=new T.MeshStandardMaterial({map,roughness:.59,metalness:0,side:T.DoubleSide});
  material.name='Whale shark · dappled grey';
  const fish=new T.SkinnedMesh(g,material);
  fish.name='Rhincodon_typus';
  fish.userData={copyright:'© 2026 AIB Inc. · https://www.aib.vote',license:'GPL-3.0-only',units:'metres'};
  const bones:T.Bone[]=[];
  for(let j=0;j<=segments;j++){
    const bone=new T.Bone();
    bone.name='Spine_'+String(j).padStart(2,'0');
    bone.position.x=j===0?-whaleLength/2:step;
    if(j)bones[j-1].add(bone);else fish.add(bone);
    bones.push(bone);
  }
  for(const sign of [-1,1]){
    const fin=new T.Bone();
    fin.name=sign<0?'Pectoral_L':'Pectoral_R';
    fin.position.set(0,-.226,sign*.51);
    bones[9].add(fin);bones.push(fin);
  }
  fish.bind(new T.Skeleton(bones));
  const times=Array.from({length:193},(_,n)=>n/24);
  const values=bones.map(()=>[] as number[]);
  const y=new T.Vector3(0,1,0),x=new T.Vector3(1,0,0);
  for(const t of times){
    const phase=t*tau/4,prev=new T.Quaternion();
    for(let j=0;j<=segments;j++){
      const u=j/segments;
      const angle=(.029+.642*Math.pow(u,1.92))*Math.sin(phase-u*5.02);
      const roll=.066*Math.cos(phase*.5)+.064*Math.sin(phase-4*u)+.217*u**3*Math.sin(phase-5.34);
      const absolute=new T.Quaternion().setFromAxisAngle(y,angle).multiply(new T.Quaternion().setFromAxisAngle(x,-roll));
      values[j].push(...prev.invert().multiply(absolute).toArray());
      prev.copy(absolute);
    }
    for(const sign of [-1,1]){
      const tilt=-sign*.106*Math.sin(phase*.5+.93+sign*.81);
      values[sign<0?29:30].push(...new T.Quaternion().setFromAxisAngle(x,tilt).toArray());
    }
  }
  const tracks=bones.map((b,i)=>new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,values[i]));
  return {fish,clip:new T.AnimationClip('Cruise',8,tracks)};
}

export async function specimen(){
  const g=unwrap();
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
  const map=coat(renderer,g);
  const {fish,clip}=skeleton(g,map);
  const glb=await new GLTFExporter().parseAsync(fish,{binary:true,animations:[clip]});
  if(!(glb instanceof ArrayBuffer))throw Error('Expected a GLB');
  const imported=await new GLTFLoader().parseAsync(glb,'');
  const body=imported.scene.getObjectByProperty('isSkinnedMesh',true);
  if(!(body instanceof T.SkinnedMesh)||body.skeleton.bones.length!==31||!body.material.map)throw Error('Incomplete skeleton or texture');
  const animation=imported.animations[0];
  if(!animation||animation.duration!==8||animation.tracks.length!==31)throw Error('Incomplete swim clip');
  body.frustumCulled=false;
  const scene=new T.Scene();
  scene.add(imported.scene,new T.HemisphereLight(0xf8fdff,0xcbdff9,1.47));
  const key=new T.DirectionalLight(0xfffcf2,2.45);
  key.position.set(-2,4,3);scene.add(key);
  const mixer=new T.AnimationMixer(imported.scene);
  mixer.clipAction(animation).play();
  const camera=new T.PerspectiveCamera(32,2.25,.1,52);
  renderer.setSize(1350,600,false);renderer.setClearColor(0x446478);
  const preview:string[]=[],tail:number[][]=[];
  const views=[[-1.6,1.8,-8.5],[-4.6,6.5,5.7],[-6.1,-2.1,5.7]];
  for(const [i,v] of views.entries()){
    camera.position.fromArray(v);camera.lookAt(-.36,0,0);
    mixer.setTime(.625+i*1.4);
    renderer.render(scene,camera);
    tail.push(body.skeleton.bones[28].getWorldPosition(new T.Vector3()).toArray());
    preview.push(renderer.domElement.toDataURL('image/jpeg',.96));
  }
  const binary=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(new Blob([glb]));
  });
  renderer.dispose();
  return {binary,preview,tail,vertices:g.attributes.position.count,triangles:(g.index?.count??0)/3};
}

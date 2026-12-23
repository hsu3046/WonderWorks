// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Bake only the specimens used by each independent study. No network at runtime.
import * as T from 'three';
import {MeshoptSimplifier as simplify} from 'meshoptimizer';
import {writeFileSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createFlowerGeometry} from '../vendor/treegen/index.js';
import {thumbnail} from './thumbnail.mjs';
await simplify.ready;
const path = file => new URL('../../'+file,import.meta.url);
function bake(name,g,limit,error=.014,petals=false) {
  const p=g.attributes.position.array, rgb=g.attributes.color.array;
  const [idx]=simplify.simplifyWithAttributes(Uint32Array.from(g.index.array),p,3,rgb,3,
    [.015,.015,.015],null,limit*3,error,['Permissive']);
  const [map,n]=simplify.compactMesh(idx);
  const pos=new Float32Array(3*n), colors=new Uint8Array(3*n);
  for(let i=0;i<map.length;i++) if(map[i]<n) for(let c=0;c<3;c++){
    pos[3*map[i]+c]=p[3*i+c];
    colors[3*map[i]+c]=Math.round(255*Math.min(1,Math.max(0,rgb[3*i+c])));
  }
  const mesh=new T.BufferGeometry();
  mesh.setIndex(Array.from(idx));
  mesh.setAttribute('position',new T.BufferAttribute(pos,3));
  mesh.setAttribute('color',new T.BufferAttribute(colors,3,true));
  if(petals){
    // TreeGen atlas panels 1 and 2 are petals. Preserve the original atlas
    // separation when applying a bouquet colour to the cut flowers.
    const uv=g.attributes.uv,mask=new Uint8Array(n);
    for(let i=0;i<map.length;i++)if(map[i]<n)
      mask[map[i]]=Number((uv.getX(i)>.75)!==(uv.getY(i)>.75));
    mesh.setAttribute('petal',new T.BufferAttribute(mask,1));
  }
  mesh.name=name;
  mesh.userData={source:'ProcThreeTree v2.12.1',seed:g.userData.seed};
  const json=mesh.toJSON();
  delete json.uuid;
  json.data.attributes.position.array=json.data.attributes.position.array.map(x=>+x.toFixed(5));
  console.log(name,idx.length/3,'triangles');
  return json;
}
function save(study, meshes) {
  writeFileSync(path(study+'/src/wildflowers.json'),JSON.stringify(meshes)+'\n');
}
const stem=(name,height,limit)=>bake(name,createFlowerGeometry(name,{height,spread:0,density:.05,seed:88}),limit);
save('foliage',[stem('Common Snowdrop',.58,440),stem('Cornflower',.88,580),stem('Garden Cosmos',1.06,490)]);
save('golden-temple',[stem('Blood Iris',.78,660),stem('Japanese Primrose',.48,840),
  stem('Japanese Gentian',.59,740),stem('Japanese Anemone',.95,850)]);
// Single full TreeGen plants. Preserve each flower, calyx, stalk and leaves.
const vase=['Barberton Daisy','Chinese Pink','Golden Peruvian Lily','Garden Cosmos'];
save('bloom',vase.map(name=>{
  const plant=createFlowerGeometry(name,{height:1,density:.04,spread:0,seed:88});
  return bake(name,plant,plant.index.count/3,0,true);
}));
const meadow=['Common Poppy','Oxeye Daisy','Alpine Aster'].map(name=>
  bake(name,createFlowerGeometry(name,{height:.9,density:.04,spread:0,seed:88}),150,.09,true));
writeFileSync(path('foliage/src/meadow.json'),JSON.stringify(meadow)+'\n');
for(const study of ['foliage','bloom','golden-temple','shabon'])
  copyFileSync(path('pond/public/TreeGen-LICENSE.txt'),path(study+(study==='shabon'?'/assets':'/public')+'/TreeGen-LICENSE.txt'));

// Two transparent roadside patches in a single texture. Use the same colour
// renderer as the catalog and supersample the silhouettes before resizing.
function composite(images,w,h,output) {
  const args=['-loglevel','error','-y','-f','rawvideo','-pix_fmt',output.endsWith('.jpg')?'rgb24':'rgba','-s','1024x1024','-i','pipe:0','-vf',
    'scale='+w+':'+h+',tile='+images.length+'x1:color=black@0','-frames:v','1',...(output.endsWith('.jpg')?['-pix_fmt','yuvj444p','-q:v','2']:[]),path(output).pathname];
  execFileSync('ffmpeg',args,{input:Buffer.concat(images),timeout:30000});
}
composite(['Japanese Wood Poppy','Japanese Trout Lily'].map(name=>thumbnail(createFlowerGeometry(name,{density:.56,spread:.45}),{alpha:true,pitch:.24})),192,192,'shabon/assets/roadside.png');

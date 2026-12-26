// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// node scripts/prepare-storybook.mjs <folder with NAME/m.glb> [name …]
// Needs Blender (BLENDER=path) and cwebp. Writes self-contained files to public/assets/local.
import {execFile} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
const run=promisify(execFile),blender=process.env.BLENDER??'/Applications/Blender.app/Contents/MacOS/Blender';
const [folder,...only]=process.argv.slice(2);
if(!folder)throw new Error('Name the folder that holds the generated models.');
const here=fileURLToPath(new URL('.',import.meta.url)),destination=fileURLToPath(new URL('../public/assets/local/',import.meta.url));
/** Triangle budget, picture size and where lamplight may show, per model. */
const JOBS={
 'cottage':{from:'cottage-rodin',triangles:4600,picture:1024,windows:{below:.45,above:.12}},
 'mushroom-house':{from:'mushroom-house',triangles:3600,picture:1024,windows:{below:.42,above:.10}},
 'treehouse':{from:'treehouse',triangles:7200,picture:1024,windows:{below:.68,above:.42}},
 'castle':{from:'castle-h31',triangles:9500,picture:1024,windows:{red:.72,warm:.44,green:.56,below:.95}},
 'balloon':{from:'balloon',triangles:2200,picture:512},
 'boat':{from:'boat',triangles:2200,picture:512},
 'mushrooms':{from:'mushrooms',triangles:1300,picture:512},
 'bridge':{from:'old-bridge',triangles:7000,picture:512,sharp:35},
 'gazebo':{from:'old-gazebo',triangles:7000,picture:512,sharp:35},
};
async function prepare(name,{from,picture:side,...options}){
 const work=await mkdtemp(join(tmpdir(),'storybook-')),geometry=join(work,'g.glb'),picture=join(work,'c.png'),webp=join(work,'c.webp');
 const {stdout,stderr}=await run(blender,['-b','--factory-startup','-P',join(here,'prepare-storybook.py'),'--',JSON.stringify({name,source:join(folder,from,'m.glb'),geometry,picture,...options})],{maxBuffer:1<<26});
 const line=stdout.split('\n').find(l=>l.startsWith('PREPARED'));if(!line)throw new Error(`${name}: ${stderr.slice(-1500)}`);
 await run('cwebp',['-quiet','-q','82','-alpha_q','90','-exact','-resize',String(side),String(side),picture,'-o',webp]);
 const [glb,image]=await Promise.all([readFile(geometry),readFile(webp)]);
 const jsonLength=glb.readUInt32LE(12),gltf=JSON.parse(glb.subarray(20,20+jsonLength).toString()),binary=glb.subarray(28+jsonLength);
 const pad=(buffer,fill=0)=>Buffer.concat([buffer,Buffer.alloc((4-buffer.length%4)%4,fill)]);
 const body=pad(binary),data=Buffer.concat([body,pad(image)]);
 gltf.bufferViews.push({buffer:0,byteOffset:body.length,byteLength:image.length});
 gltf.images=[{mimeType:'image/webp',bufferView:gltf.bufferViews.length-1,name}];
 gltf.textures=[{extensions:{EXT_texture_webp:{source:0}},sampler:0}];gltf.samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}];
 gltf.materials=[{name,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.9}}];
 for(const mesh of gltf.meshes)for(const p of mesh.primitives)p.material=0;
 for(const item of [...gltf.nodes,...gltf.meshes])item.name=name;
 gltf.extensionsUsed=gltf.extensionsRequired=['EXT_texture_webp'];gltf.buffers=[{byteLength:data.length}];
 const json=pad(Buffer.from(JSON.stringify(gltf)),0x20),head=Buffer.alloc(20),mark=Buffer.alloc(8);
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+data.length,8);head.writeUInt32LE(json.length,12);head.write('JSON',16);
 mark.writeUInt32LE(data.length,0);mark.write('BIN\0',4);
 await writeFile(join(destination,`${name}.glb`),Buffer.concat([head,json,mark,data]));
 return `${line} · ${Math.round((28+json.length+data.length)/1024)} KB`;
}
const names=Object.keys(JOBS).filter(name=>!only.length||only.includes(name));
// Two at a time: Blender is memory hungry.
const queue=[...names];
await Promise.all([0,1].map(async()=>{for(let name=queue.shift();name;name=queue.shift())console.log(await prepare(name,JOBS[name]));}));

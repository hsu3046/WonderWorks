import {launch,base,out} from './look.mjs';
import {writeFile} from 'node:fs/promises';
const {browser,page,errors}=await launch();
try{
 await page.goto(base+'?t=0');await page.waitForSelector('#scene canvas');
 const result=await page.evaluate(async()=>{
 const u=performance.getEntriesByType('resource').map(i=>i.name).find(s=>s.includes('/three.js?'));
 const T=await import(u);
 const {loader}=await import('/src/animals.ts');
 const ids=['aji','shimaaji','kihada','kanpachi','tsubameuo','kue','isaki','saba','katsuo','buri','manta','reef'];
 const image=document.createElement('canvas'),ctx=image.getContext('2d');
 image.width=1200;image.height=1200;
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(400,300);renderer.setClearColor(0x324b5b);
 const out=[];
 for(let i=0;i<ids.length;i++){
 const id=ids[i],obj=(await loader().loadAsync('./fish/'+id+'.glb')).scene;
 const fish=obj.getObjectByProperty('isMesh',true);const length=fish.userData.swim?.length??1;
 const scene=new T.Scene();scene.add(obj);
 if(i<10)fish.geometry.scale(1/length,1/length,1/length);
 else obj.rotation.y=Math.PI*.5;
 fish.material=new T.MeshBasicMaterial({map:fish.material.map,side:T.DoubleSide,alphaTest:.35});
 const box=new T.Box3().setFromObject(obj,true);out.push([id,box.min.toArray(),box.max.toArray()]);
 const size=i<10?.4:(id==='manta'?1.6:1.1),offset=i<10?.3:box.max.x-size/2;
 const camera=new T.OrthographicCamera(offset-size*.5,offset+size*.5,size*.375,-size*.375,.1,30);camera.position.z=5;
 renderer.render(scene,camera);
 const x=i%3*400,y=Math.floor(i/3)*300;
 ctx.drawImage(renderer.domElement,x,y);
 ctx.fillStyle='white';ctx.font='14px sans-serif';ctx.fillText(id,x+10,y+20);
 }
 return [image.toDataURL('image/jpeg',.95).split(',')[1],out];
 });
 await writeFile(out+'/fish-raw.jpg',Buffer.from(result[0],'base64'));console.log(result[1].map(([id,lo,hi])=>[id,...lo.map(v=>+v.toFixed(3)),...hi.map(v=>+v.toFixed(3))]));
}finally{await browser.close()}

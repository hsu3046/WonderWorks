// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Offline conversion only. Source assets retain their own authors and licences.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {read,bounds,fit,transform,turn,cut,sourceFile} from './source.mjs';
import {pack} from './pack.mjs';
import {weatheredCourses} from './khufu.mjs';
const sources=JSON.parse(readFileSync('tools/models.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const catalog={
 burj:['c1d6f5',829.8,'glass trim'],
 merdeka:['3809f0',680.5,'sapphire trim deep glass'],
 shanghai:['e24fd5',632,'azure silver silver steel darkglass silver slate'],
 lotte:['a1fffe',555.7,'steel trim crown pearl'],
 cn:['532b64',553.33,'stone'],
 one:['44e60b',546.2,'base silver blue steel blue steel blue'],
 taipei:['68c35d',508,'stone glass silver silver stone stone jade jade'],
 petronas:['4111f3',451.9,'patina silver silver jade slate'],
 empire:['2174e7',443.2,'glass silver limestone limestone steel stone stone stone stone stone stone steel steel bronze steel darkglass'],
 eiffel:['6830e6',330,'iron'],
 giza:['4a2511',138.8,'sandstone'],
 liberty:['6807cf',92.99,'copper'],
 rio:['d143e5',38,'marble'],
 ben:['9a1c69',96,'original'],
};
function warp(parts,fn){
 for(const {g,kind,index} of parts){
  const {position:p}=g.attributes;
  for(let i=0;i<p.count;i++){
   const [x,y,z]=fn(p.getX(i),p.getY(i),p.getZ(i),kind,index);p.setXYZ(i,x,y,z)
  }
 }
}
function piece(y,knots){
 for(let i=1;i<knots.length;i++)if(y<=knots[i][0]){
  const [a,b]=knots[i-1],[c,d]=knots[i];return b+(d-b)*(y-a)/(c-a)
 }
 return knots.at(-1)[1];
}
async function prepare(id,code,h,style){
 const meta=sources.find(row=>row.code===code && row.id===id);
 if(!meta || meta.license!=='CC BY 4.0')throw Error('Unknown source or licence for '+id);
 const raw=readFileSync(sourceFile(code));
 if(hash(raw)!==meta.sha256)throw Error('Source checksum failed for '+id);
 let ps=await read(code);
 const palette=style.split(' ');
 for(const p of ps)p.kind=palette[p.index]??palette[0];
 let limits={},width,depth;
 if(id==='burj'){
  // Sketchfab splits its Rebord material across ten mesh nodes.
  for(const a of ps)a.kind=a.mat==='Rebord'?'trim':'glass';
  limits.trim=[250000,.00034,[]];
 }
 if(id==='lotte'){
  // Split the lantern off at the roof. The open top is rebuilt in metres.
  ps=ps.filter(p=>p.index!==2);fit(ps,555.7*.938);
  ps=cut(ps,v=>v.y<500.9);
  warp(ps,(x,y,z,k)=>[x,Math.min(500.6,y),z]);
  h=500.6;
 }
 if(id==='taipei'){
  // The source has construction guides lying outside the tower and a rolled Z axis.
  ps=ps.slice(0,8);turn(ps,-.44752,'Z');fit(ps,508);
  ps=cut(ps,(v,a)=>Math.abs(v.x+13.65)<41 && Math.abs(v.z-.24)<41 && ![1,4,5].includes(a.index));
 }
 if(id==='cn'){
  ps=ps.filter(a=>!a.name.match(/^(Untitled|Ground|Object001|Box)/));
  for(const a of ps){
   a.kind=/Window/i.test(a.name)?'darkglass':/Spire/i.test(a.name)?'antenna':/Tri_Support|MainBody|Support|BaseRing/.test(a.name)?'stone':/Roof|Shape|Edgewalk|Fencing/.test(a.name)?'silver':'pewter'
  }
 }
 if(id==='empire'){
  ps=ps.filter(a=>[0,1,2,3,10,12,14].includes(a.index));
  for(const m of ps)if(m.index===14)m.kind='darkglass';else if(m.index===12)m.kind='spandrel';
  fit(ps,443.2);
  ps=cut(ps,v=>v.y>4.2);
 }
 if(id==='eiffel'){
  ps.forEach(a=>a.kind=/Tower_1/.test(a.name)?'stone':/Tower_2/.test(a.name)?'ironDark':'iron');
  width=125;depth=125;h=317;
 }
 if(id==='merdeka'){
  // Exclude the unrelated station block and restore the full-depth building section.
  ps=ps.slice(0,3);width=83;depth=77;
 }
 if(id==='giza'){
  fit(ps,100); // The upper courses establish the centre, before removing the plateau.
  ps=cut(ps,v=>v.y>8.4&&Math.abs(v.x+8.6)<77.8&&Math.abs(v.z+4.3)<77.8);
  warp(ps,(x,y,z)=>[x,Math.max(y,9),z]);width=230.36;depth=230.36;
  limits.core=[41000,.0024,['Permissive']];
 }
 if(id==='liberty'){
  // Level the inclined scan using the underside of its plinth. The miniature
  // omits the fort and combines its base courses. Replace those with the recorded sections.
  turn(ps,-Math.PI/2-.073,'X');turn(ps,.017,'Z');fit(ps,100);
  limits.copper=[208000,.00038,['Permissive']];
  ps=ps.flatMap(a=>['copper','gold'].flatMap(kind=>cut([{...a,kind,g:a.g.clone()}],v=>v.y>31.18&&(v.y>=96.25?'gold':'copper')===kind)));
  warp(ps,(x,y,z)=>[x,Math.max(y,31.18),z]);
  h=46.05;
 }
 if(id==='rio'){
  fit(ps,100);
  ps=ps.flatMap(a=>['marble','basalt'].flatMap(kind=>cut([{...a,kind,g:a.g.clone()}],v=>(v.y<26.5?'basalt':'marble')===kind)));
  width=28;
 }
 fit(ps,h,width,depth);
 if(id==='giza')ps=weatheredCourses(ps,raw);
 if(id==='empire'){
  // Retain the actual masonry block. The source also contains two unconnected
  // street lights beyond its east wall. They no longer stand on the cropped site.
  ps=cut(ps,(v,a)=>a.kind!=='silver'||v.x<46);
  fit(ps,h)
 }
 if(id==='petronas'){
  warp(ps,(x,y,z,k,i)=>[x,(i===2||i===3)?y*.748:y,z])
 }
 if(id==='merdeka'){
  // The source spire is a single blade. The final geometry adds a vented outer envelope.
  warp(ps,(x,y,z,k,i)=>i===1?[-38.1+(x+38.1)*.48,y,z*.4]:[x,y,z])
 }
 if(id==='shanghai'){
  // Keep service belts within the tapered skin.
  warp(ps,(x,y,z,k,i)=>i===6?[x*.92+.0023*y,y,z*.92+.001*y]:[x,y,z])
 }
 if(id==='liberty'){
  warp(ps,(x,y,z)=>[x*.986,y+46.94,z*.986]);
 }
 if(id==='rio'){
  warp(ps,(x,y,z)=>[x,piece(y,[[0,0],[.265*h,8],[h,h]]),z]);
 }
 if(id==='eiffel')warp(ps,(x,y,z)=>[x,piece(y,[[0,0],[56.8,57],[115,115],[276,276],[317,317]]),z]);
 const {name,uid,author,source}=meta;
 const credit=name+' · '+author+' · CC BY 4.0 · https://sketchfab.com/3d-models/'+uid;
 const {file,faces}=id==='ben'?{file:raw,faces:meta.faces}:await pack(ps,credit,limits);
 const dims=bounds(ps).size.toArray().map(n=>Number(n.toFixed(3)));
 const data={id,code,name,uid,author,license:'CC BY 4.0',url:meta.url,source,sha256:hash(raw),outputSha256:hash(file),faces,dims};
 console.log(id,faces,Math.round(file.length/1024)+' KiB',dims);
 writeFileSync('public/models/'+id+'.glb',file);
 return data;
}
const records=[];
const ids=process.argv.slice(2);
for(const id of ids)if(!Object.hasOwn(catalog,id))throw Error('Unknown public source '+id);
for(const [id,args] of Object.entries(catalog))if(!ids.length||ids.includes(id))records.push(await prepare(id,...args));
// Rebuilding one model updates its digest without touching the other sources.
const manifest=ids.length?sources.map(old=>records.find(r=>r.id===old.id)??old):records;
writeFileSync('tools/models.json',JSON.stringify(manifest,null,2)+'\n');

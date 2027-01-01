// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read the built loader without starting the renderer or delaying the actual work.
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [output,...ids]=process.argv.slice(2);
if(!output || output==='--help'){
  console.log('After npm run build, run from the WonderWorks root:\n  node .agents/skills/wonderworks-loading/scripts/review.mjs /tmp/review.html [variant-id ...]\nExample IDs: citrus melon. Omit IDs for all variants. Choose an unused HTML path.');
  process.exit(output?0:1);
}
if(!output.endsWith('.html'))throw Error('Choose a new .html file for the report');
const gallery=resolve('projects/gallery');
const {projects}=await import(pathToFileURL(resolve(gallery,'src/catalog.ts')));
const {languages,translate}=await import(pathToFileURL(resolve(gallery,'src/locale.ts')));
const read=path=>readFileSync(gallery+'/dist'+path);
const css=read('/experiments/shared/loading.css').toString();
const rows=[];
for(const work of projects)for(const [i,v] of work.variants.entries()){
  if(ids.length&&!ids.includes(v.id))continue;
  const page=read(v.path).toString();
  const icons=page.match(/<link\b[^>]*\brel="icon"[^>]*>/gi)??[];
  const href=icons[0]?.match(/href="([^"]+)"/)?.[1];
  const style=page.match(/<style>(#ww-loading\{--ww-scene:[^}]+\})<\/style>/)?.[1];
  const scene='/media/loading/'+v.id+'.webp';
  const panel=page.match(/<div id="ww-loading"[^>]*>[\s\S]*?id="ww-wait"[^>]*>.*?<\/div>\s*<\/div>\s*<\/div>/)?.[0];
  if(icons.length!==1||!href||!style?.includes('url("'+scene+'")')||!panel)
    throw Error('Check the built favicon and loading markup for '+v.id);
  const icon=href.startsWith('data:image/svg+xml')?href:
    'data:image/svg+xml;base64,'+read(new URL(href,'https://example.org'+v.path).pathname).toString('base64');
  const titles=Object.fromEntries(languages.map(lang=>{
    const p=translate(work,lang);
    return [lang,p.title+(p.variants.length>1?' · '+p.variants[i].name:'')];
  }));
  rows.push({id:v.id,icon,titles,panel,style:style.replace(scene,'data:image/webp;base64,'+read(scene).toString('base64'))});
}
const unknown=ids.filter(id=>!rows.some(row=>row.id===id));
if(unknown.length)throw Error('Unknown variant ID: '+unknown.join(', '));
const data=JSON.stringify({rows,css}).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wonderworks · 파비콘과 로딩 화면</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1460px;padding:16px;background:#15171c;color:#eceef4;font:14px system-ui}
header,span{display:flex;align-items:center;gap:14px}header{flex-wrap:wrap;margin-bottom:16px}
strong{letter-spacing:.15em;color:#ffb18b;margin-right:auto}span,select{background:#292e37;color:inherit;color-scheme:dark;padding:8px 12px;border-radius:10px}
span{height:52px}span:first-of-type{background:#f8f7f3;color-scheme:light}
select{font:inherit;max-width:100%;border:1px solid #ffffff32}main{display:grid;grid-template-columns:3fr 1fr;gap:16px}
iframe{width:100%;border:0;border-radius:14px;height:min(76vh,820px)}p{color:#bbc2cc}
@media(max-width:850px){main{grid-template-columns:1fr}iframe{height:56vw;min-height:280px}iframe+iframe{max-width:390px;height:844px;margin:auto}}
</style><header><strong>WONDERWORKS</strong><select aria-label="작품"></select>
<select aria-label="언어"><option value="ko">한국어</option><option value="en">English</option><option value="ja">日本語</option></select>
<span></span><span></span></header>
<main><iframe sandbox title="가로 화면"></iframe><iframe sandbox title="세로 화면"></iframe></main>
<p>밝은 탭과 어두운 탭에서 16px와 36px로 표시합니다. 로딩 화면은 빌드에서 추출한 예시입니다.</p>
<script>
const {rows,css}=${data};
const [work,language]=document.querySelectorAll('select');
rows.forEach((row,i)=>work.add(new Option(row.id,i)));
for(const span of document.querySelectorAll('header span'))for(const size of [16,36])span.append(new Image(size,size));
function show(){
  const row=rows[work.value],lang=language.value;
  for(const img of document.images)img.src=row.icon;
  const doc=new DOMParser().parseFromString(row.panel,'text/html');
  doc.querySelector('.ww-load-title').textContent=row.titles[lang];
  doc.querySelector('[role=status]').textContent={ko:'작품을 불러오는 중…',en:'Loading…',ja:'作品を読み込んでいます…'}[lang];
  const src='<!doctype html><html lang="'+lang+'"><style>'+css+row.style+'</style><body data-ww-work="'+row.id+'">'+doc.body.innerHTML+'</body></html>';
  for(const frame of document.querySelectorAll('iframe'))frame.srcdoc=src;
}
work.onchange=language.onchange=show;
show();
</script></html>`;
writeFileSync(output,html,{flag:'wx'});
console.log(rows.length+' variants · '+Buffer.byteLength(html)+' bytes · '+output);

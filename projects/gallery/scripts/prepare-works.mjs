// SPDX-License-Identifier: GPL-3.0-only
import { notices } from './notices.mjs';
import { panelCopy } from './panel-copy.mjs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
const root=fileURLToPath(new URL('../..',import.meta.url));
const output=path.join(root,'gallery/public/experiments');
// Recreate the generated tree so removed studies cannot survive a local rebuild.
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
await writeFile(path.join(output,'licenses.txt'),await notices());
const standalone=new Set(['Studio-8277.html','Studio-8277-Heating.html','Watershed.html','Under-the-Canopy.html','The-Night-Before-Christmas.html']);
for(const [source,destination] of [['shabon','shabon'],['jelly','jelly'],['fish/dist','ocean'],['chroma/dist','chroma'],['harbor/dist','harbor'],['foliage/dist','foliage'],['pond/dist','pond'],['lightning/dist','lightning'],['crawler/dist','crawler'],['skyglider/dist','skyglider'],['foil/dist','foil'],['bloom/dist','bloom'],['prism/dist','prism'],['dearly/dist','dearly'],['cassette/dist','cassette'],['golden-temple/dist','golden-temple'],['origami/dist','origami'],['november/dist','november'],
 ...['afterglow','watershed','canopy','christmas','kyoto',...additions.map(work=>work.id)].map(id=>[id+'/dist',id]) ]){
  await cp(path.join(root,source),path.join(output,destination),{recursive:true,filter:p=>!(destination==='paragliding'&&path.basename(p)==='preview.mp4')&&!(destination==='labyrinth'&&path.basename(p)==='labyrinth.mp4')&&!standalone.has(path.basename(p))&&!p.includes('node_modules')&&!p.endsWith('.DS_Store')});
}
// Share the original archival research with the gallery transport.
const palace=path.join(output,'gyeongbokgung');
// The Blender scene and the bare courtyard recording are for making the film. No page opens them.
const masters=new Set(['Gyeongbokgung.blend','Courtyard.wav']);
await cp(path.join(root,'gyeongbokgung/watch'),path.join(palace,'watch'),{recursive:true,filter:file=>!masters.has(path.basename(file))});
for(const file of ['gallery.js','archive-text.js','gallery.css','player.js','realtime'])await cp(path.join(root,'gyeongbokgung',file),path.join(palace,file),{recursive:true});
await writeFile(path.join(palace,'index.html'),`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Gyeongbokgung</title>
<link rel="icon" href="./watch/favicon.svg">
<link rel="stylesheet" href="./gallery.css">
<script type="importmap">{"imports":{"three":"../vendor/three.module.js","three/addons/":"../vendor/addons/"}}</script>
<script defer src="./watch/chapters.js"></script></head>
<body><main id="stage">
<div id="loading" role="status">Loading</div>
<canvas id="palace-view" tabindex="-1" aria-label="Gyeongbokgung. Drag to look around, scroll or pinch to zoom, WASD, right-drag or two fingers to walk, V to see the palace from above and click a place to walk there, Space to return to the tour."></canvas>
<video id="film" hidden playsinline loop preload="auto" aria-label="Gyeongbokgung Palace with ritual singing, bells and stone chimes"></video>
<p hidden id="error" role="alert">Playback interrupted. <a href="./watch/Gyeongbokgung.mp4">Open video</a></p>
</main></body></html>`);
// Jelly is copied as plain HTML/CSS rather than bundled by Vite.
await cp(path.join(root,'shared/ranges.css'),path.join(output,'shared/ranges.css'));
await mkdir(path.join(output,'shared/runtime'),{recursive:true});
for(const name of ['sound','walk-keys'])await writeFile(path.join(output,'shared/runtime',name+'.js'),stripTypeScriptTypes(await readFile(path.join(root,'shared/runtime',name+'.ts'),'utf8')));
const ocean=path.join(output,'ocean/index.html');
await writeFile(ocean,(await readFile(ocean,'utf8')).replaceAll('"/assets/','"./assets/'));
// Share the already-installed Three.js distribution; keep standalone artwork sources intact.
const vendor=path.join(output,'vendor');await mkdir(vendor,{recursive:true});
for(const file of ['three.module.js','three.core.js']) await cp(path.join(root,'fish/node_modules/three/build',file),path.join(vendor,file));
await cp(path.join(root,'fish/node_modules/three/examples/jsm'),path.join(vendor,'addons'),{recursive:true});
await cp(path.join(root,'fish/node_modules/three/LICENSE'),path.join(vendor,'LICENSE'));
const shabon=path.join(output,'shabon/index.html');
await writeFile(shabon,(await readFile(shabon,'utf8')).replaceAll('https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js','../vendor/three.module.js').replaceAll('https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/','../vendor/addons/'));
// Apply adapters to copied sources only; fail loudly if an upstream anchor changes.
async function patch(relative, before, after) {
 const file=path.join(output,relative),source=await readFile(file,'utf8');
 if(source.split(before).length!==2)throw new Error(`Preview patch anchor changed: ${relative}`);
 await writeFile(file,source.replace(before,()=>after));
}
// Keep supporting documents reachable without listing them as separate works.
for(const file of ['skyglider/character.html','gyeongbokgung/watch/research.html']){
 await patch(file,'<title>','<meta name="robots" content="noindex"><title>');
}
await cp(new URL('./preview-runtime.js',import.meta.url),path.join(output,'preview-runtime.js'));
await patch('shabon/index.html','</head>','<link rel="icon" href="./favicon.svg"></head>');
await patch('shabon/src/main.js',
 "const dprEff = () => (CAPTURE ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));",
 "const dprEff = () => (params.has('preview') ? Math.min(2, Math.sqrt(1600000 / (innerWidth * innerHeight))) : CAPTURE ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));\n  if (params.has('preview')) { q.scale = 1; q.auto = false; }");
await patch('shabon/src/main.js', 'else frame();', `else frame();
  canvas.addEventListener('ww-redraw',()=>{ if (app.paused) render(); });
  if (params.has('preview')) {
    setMuted(true); director.click();
    window.dispatchEvent(new CustomEvent('wonderworks:register', {detail: {
      canvas, ready: () => app.frames > 12 && loadingEl.hidden && director.state === 'ride' && director.t > 1, frames: () => app.frames, draw: render,
      setActive(active) {
        app.setActive(active);
      }
    }}));
  }`);
for(const kind of ['citrus','melon']) {
 const file=`jelly/${kind}/demo.js`;
 const ratio=kind==='citrus'?'Math.min(devicePixelRatio,1.6)':'Math.min(devicePixelRatio,1.5)';
 await patch(file,`const ratio=${ratio};`,`const ratio=new URLSearchParams(location.search).has('preview') ? Math.min(2,Math.sqrt(1600000/(innerWidth*innerHeight))) : ${ratio};`);
 await patch(file,'\n status.hidden=true;',`\n if (new URLSearchParams(location.search).has('preview')) window.dispatchEvent(new CustomEvent('wonderworks:register', {detail: {
   canvas, ready: () => frameCount > 2, frames: () => frameCount,
   draw: () => renderer.render(scene,camera),
   setActive: active => window.daniJelly.setActive(active),
   nudge: () => document.querySelector('#nudge').click()
  }}));
  status.hidden=true;`);
}
for(const rel of ['shabon/index.html','ocean/index.html','jelly/citrus/index.html','jelly/melon/index.html']){
 const file=path.join(output,rel),prefix=rel.startsWith('jelly/')?'../../':'../';
 await writeFile(file,(await readFile(file,'utf8')).replace('</head>',`<script src="${prefix}preview-runtime.js"></script></head>`));
}
console.log('Prepared projects with frozen-frame preview adapters.');

// Share one cacheable control layer across all published study variants.
import {projects,additions} from '../src/catalog.ts';
import {escapeHTML} from '../src/render.ts';
import {renderGuide} from '../src/discovery.ts';
const shared=path.join(root,'shared');
await cp(path.join(shared,'music'),path.join(output,'shared/music'),{recursive:true});
for(const file of ['music.js','control-labels.js','panel-labels.js','work-menu.js','work-sheet.js','session-tools.js','session-tools.css','photo.js','loading.css','loading.js','scene-panel.js','scene-panel.css'])await cp(path.join(shared,file),path.join(output,'shared',file));
// Bytes each heavy work reads before its scene appears. See scripts/check-loading.mjs.
const loads=JSON.parse(await readFile(new URL('../src/loads.json',import.meta.url),'utf8'));
const scenes=JSON.parse(await readFile(new URL('../src/loading-scenes.json',import.meta.url),'utf8'));
// Put the same first paint in front of every work. The authored start and
// recovery nodes remain in place and still decide when interaction can begin.
function withLoader(html,project,variant){
 const {id}=variant;
 const image='/media/loading/'+id+'.webp';
 if(!scenes[id])throw Error('Missing loading scene for '+id);
 const {position='50% 50%',brightness=1,lift=0}=scenes[id];
 const title=project.variants.length>1?project.title+' · '+variant.name:project.title;
 const native={'dinosaur-museum':'load','heel-walk':'note',labyrinth:'loader',kuroshio:'arrival','good-dog':'load',handcraft:'message',skyline:'loader','world-tree':'load','quarks-to-cosmos':'load',canopy:'opening',
   chroma:'loading',foliage:'status',afterglow:'status',crawler:'scene-loader',pendulum:'frame',
   'motion-reel':'',dearly:''}[id]??(html.includes('id="loading"')?'loading':html.includes('id="status"')?'status':null);
 if(native===null)throw Error('Set a first-frame signal for '+id);
 const styles=`<link rel="preload" as="image" href="${image}"><style>#ww-loading{--ww-scene:url("${image}");--ww-focus:${position};--ww-light:${brightness};--ww-lift:${lift}vh}</style><link rel="stylesheet" href="/experiments/shared/loading.css"><noscript><style>#ww-loading,#ww-tools{display:none!important}</style></noscript></head>`;
 const panel=`<div id="ww-loading" data-ww-loading data-signal="${native}"${loads[id]?' data-ww-bytes="'+loads[id]+'"':''}>
   <div class="ww-arrival">
    <div class="ww-caption"><span>WONDERWORKS</span> / ${project.number}</div>
    <div class="ww-load-title">${escapeHTML(title)}</div>
    <div class="ww-load-line"><span role="status">Loading…</span><span id="ww-percent" aria-hidden="true"></span></div>
    <div role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <div id="ww-wait" hidden><span></span><a href="">Retry</a></div>
   </div>
 </div>`;
 return html.replace('<head>', '<head><script defer src="/experiments/shared/loading.js"></script>').replace('</head>',()=>styles).replace(/<body[^>]*>/i,tag=>tag+panel);
}
// The cathedral runs inside a separate document. Keep its timer nodes for the simulation.
await patch('november/pendulum-runtime/settings.js','  gui.close();',`  gui.hide();
  parent.dispatchEvent(new parent.CustomEvent('ww-cathedral-ready',{detail:{frame:window,gui}}));`);
await patch('shabon/src/main.js','if (!fsEl() && !app.paused && app.ready) openMenu(true);','');
const cathedral=path.join(output,'november/pendulum-runtime/index.html');
await writeFile(cathedral,(await readFile(cathedral,'utf8'))
 .replace('<header>PENDULUM</header>','').replace('<p id="controls"','<p hidden style="display:none" id="controls"'));
await cp(path.join(shared,'renderer.js'),path.join(output,'shared/renderer.js'));
const symbols=await readFile(path.join(shared,'controls.svg'),'utf8');
const icons=[...symbols.matchAll(/<symbol viewBox="([^"]+)" id="([^"]+)">(.+?)<\/symbol>/g)].map(([,box,id,paths])=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'">'+paths+'</svg>';
 return '[data-ww-icon="'+id+'"]{--ww-icon:url("data:image/svg+xml,'+encodeURIComponent(svg)+'")}';
});
if(!icons.length)throw Error('Missing Phosphor controls');
await writeFile(path.join(output,'shared/work-controls.css'),(await readFile(path.join(shared,'work-controls.css'),'utf8'))+'\n'+icons.join('\n'));
await cp(path.join(shared,'work-controls.js'),path.join(output,'shared/work-controls.js'));
await cp(path.join(shared,'film-controls.js'),path.join(output,'shared/film-controls.js'));
for(const project of projects)for(const variant of project.variants){
 const file=path.join(output,variant.path.slice('/experiments/'.length));
 const source=await readFile(file,'utf8');
 const tabTitle=project.variants.length>1?project.title+' · '+variant.name:project.title;
 let entry=source.replace(/<title>[^<]*<\/title>/i,()=>'<title>'+escapeHTML(tabTitle)+' — Wonderworks</title>');
 // Keep visible film headings in sync with their gallery cards.
 if(variant.path.includes('/november/')||variant.id==='afterglow'){
   entry=entry.replace(/<h1>[^<]+<\/h1>/,()=>'<h1>'+escapeHTML(project.title)+'</h1>');
 }
 if(project.requiresWebGPU){
   const frame=variant.id==='pendulum';
   if(frame)entry=entry.replace('</head>','<link rel="stylesheet" href="/experiments/shared/ranges.css"></head>');
   const match=source.match(/<script type="module"[^>]* src="([^"]+)"><\/script>/);
   if(!frame&&!match)throw Error('Missing module entry for '+variant.id);
   entry=frame?entry.replace('src="../pendulum-runtime/index.html"','data-scene="../pendulum-runtime/index.html"'):entry.replace(match[0],'');
   if(frame?entry.includes('src="../pendulum-runtime/index.html"'):entry.includes(match[0]))throw Error('Missing renderer entry for '+variant.id);
   const boot=`<script type="module" src="/experiments/shared/renderer.js" data-advanced="${match?.[1]??'frame'}" data-movie="${variant.movie}" data-poster="${variant.image}"></script>`;
   entry=entry.replace('</body>',boot+'</body>');
 }
 // Use the common settings dialog in the gallery. Keep the standalone controls for offline viewing.
 if(variant.id==='kuroshio')entry=entry.replace('id="ww-guide"','id="tank-guide"');
 const markup=/rel=["']icon["']/i.test(entry)?entry:entry.replace('</head>','<link rel="icon" href="/mark.svg"></head>');
 const rows=panelCopy[variant.id];
 const dictionary=rows?`<script type="application/json" id="ww-panel-copy">${JSON.stringify(rows).replaceAll('<','\\u003c')}</script>`:'';
 const controls=`<div id="ww-tools" lang="en"><button type="button" id="ww-open" data-ww-icon="gear-six" aria-label="Settings" title="Settings (?)" aria-haspopup="dialog" aria-controls="ww-guide"></button></div>${renderGuide(project,variant)}${dictionary}<script type="module" src="/experiments/shared/work-controls.js"></script>`;
 // The ink studio needs the compact gallery header before its paper is sized.
 const sessionStyle=variant.id==='chromatography'
   ? '<style>'+await readFile(path.join(shared,'session-tools.css'),'utf8')+'</style>'
   : '<link rel="stylesheet" href="/experiments/shared/session-tools.css">';
 await writeFile(file,withLoader(markup,project,variant).replace('<body',()=>`<body data-ww-work="${variant.id}"`)
   .replace('</head>','<link rel="stylesheet" href="/signature.css"><link rel="stylesheet" href="/experiments/shared/work-controls.css"><link rel="stylesheet" href="/experiments/shared/scene-panel.css">'+sessionStyle+'</head>')
   .replace('</body>',()=>controls+'</body>'));
}

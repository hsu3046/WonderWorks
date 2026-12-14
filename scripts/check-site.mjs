// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFile,access,readdir} from 'node:fs/promises';
import {resolve, relative, sep} from 'node:path';
import assert from 'node:assert/strict';
import {fishSpecies} from '../projects/pond/src/fish-species.ts';
import {notices} from '../projects/gallery/scripts/notices.mjs';
import {exercise,guidePath,skillPath} from '../projects/gallery/src/workshop.ts';
import {escapeHTML} from '../projects/gallery/src/render.ts';
import {projects,sourceFolder,sourceURL} from '../projects/gallery/src/catalog.ts';
const root=resolve(import.meta.dirname,'../projects/gallery/dist'),html=await readFile(resolve(root,'index.html'),'utf8');
// Lock the public order independently of the catalog so a merge cannot silently drop a work.
const published = [
  'gyeongbokgung', 'golden-temple', 'harbor',
  'koenji', 'tension', 'canopy',
  'lightning', 'commerce-globe', 'afterglow',
  'whiteout', 'abduction', 'quarantine',
  'last-train', 'watershed', 'kyoto',
  'ocean', 'shabon', 'pendulum',
  'christmas', 'aquarium', 'pond',
  'foliage', 'skyglider', 'cocoon',
  'membrane', 'crawler', 'jelly',
  'bloom', 'foil', 'prism',
  'chroma', 'origami', 'dearly',
  'lock-in-youth', 'cassette', 'cd-collection',
];
assert.deepEqual(projects.map(p=>p.id),published,'Published works in gallery order');
assert.deepEqual(projects.map(p=>p.number).sort(),Array.from({length:36},(_,i)=>String(i+1).padStart(2,'0')));
assert.match(html,/anyone can use AI to create a masterpiece of their own/);
assert.deepEqual(Array.from(html.matchAll(/class="artwork-open" href="([^"]+)" data-work="([^"]+)"/g),m=>[m[2],m[1]]),
 projects.map(p=>[p.id,p.variants[0].path]),'Artwork destinations and order');
assert.deepEqual(Array.from(html.matchAll(/class="project-card reveal" id="project-([^"]+)"/g),m=>m[1]),published,'Card order');
assert.doesNotMatch(html,/class="brand-mark"|class="work-number"|Preview · 0:30/);
assert.equal((html.match(/class="format">WebGPU required/g)||[]).length,projects.filter(p=>p.requiresWebGPU).length);
assert.equal((html.match(/<h1\b/g)||[]).length,1,'One primary heading');
assert.equal((html.match(/class="project-card /g)||[]).length,projects.length,'Catalog is present in initial HTML');
assert.doesNotMatch(html, /id="project-index"|class="explore"|id="collection-title"/);
assert.match(html, /<section class="collection"[^>]*>\s*<section id="explorer"/);
assert.ok(!html.includes('<dialog'),'Collection uses direct navigation and inline information');
assert.ok(!html.includes('data-open='),'Experience links are not intercepted by a detail dialog');
assert.equal((html.match(/class="project-specs"/g)||[]).length,projects.length,'Each card includes its experience details');
assert.equal((html.match(/class="project-actions"/g)||[]).length,projects.length,'Each card includes launch and source actions');
for(const link of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)){
 const experience=/data-work=/.test(link[1]);
 if(experience)assert.doesNotMatch(link[1],/target=/,'Open experiences in this tab');
 const footerCopyright=/class="credit-link"/.test(link[1]);
 if(link[1].includes('href="https://github.com/hsu3046/WonderWorks/tree/main/projects/'))assert.match(link[2],/Download .*#icon-download-simple/);
 else if(link[1].includes('href="https://github.com/hsu3046/WonderWorks"'))assert.match(link[2],/GitHub .*#icon-github-logo/);
 else if(!experience&&!footerCopyright&&(/href="https?:\/\//.test(link[1])||/target="_blank"/.test(link[1])))assert.ok(link[2].includes('#icon-link-simple'),'Other external links use Phosphor link-simple');
}
assert.ok(!html.includes('class="open-disc"'),'Artwork navigation has no overlay arrow button');
assert.equal((html.match(/href="#icon-github-logo"/g)||[]).length,1);
assert.doesNotMatch(html,/View repository/i);
const credits=html.match(/<div id="project-credits">([\s\S]*?<\/(?:dl|details)>)<\/div>/)?.[1]||'';
assert.deepEqual(Array.from(credits.matchAll(/<dt>(.*?)<\/dt>/g),m=>m[1]),projects.map(p=>escapeHTML(p.title)));
assert.equal((credits.split('<details')[0].match(/<dt>/g)||[]).length,10);
assert.equal((credits.match(/#icon-link-simple/g)||[]).length,projects.filter(p=>p.attribution).length,'Detailed creator credits retain external-link icons');
assert.ok(!html.includes('/downloads/'));
assert.ok(html.includes('href="/experiments/licenses.txt"'));
// The kit silently falls back to untextured heads when either WebP is absent.
for(const {name} of fishSpecies){
 for(const suffix of ['.glb','_lo.glb','_head.webp','_cover.webp']){
  const file=name+suffix;
  const data=await readFile(resolve(root,'experiments/pond/fish',file));
  assert.ok(data.equals(await readFile(resolve(root,'experiments/aquarium/fish',file))),file+' differs from the credited Aquarium kit');
 }
}
const terms=await readFile(resolve(root,'experiments/licenses.txt'),'utf8');
assert.ok(terms===await notices(),'Stale license notices. Rebuild the gallery copies.');
for(const name of ['Apache License','Arseny Kapoulkine','Adam Chernick','Phosphor Icons','Tjwlgns','National Gugak Center','ffish.asia','Leon Lin','mrdoob','fold-spec contributors'])assert.ok(terms.includes(name),name);
for(const project of projects){
 await access(resolve(import.meta.dirname,'..',sourceFolder(project)));
 assert.ok(html.includes(`href="${sourceURL(project)}"`),`${project.title} has a GitHub source link`);
}
for(const project of projects)assert.ok(html.includes(`id="project-${project.id}"`),`${project.title} is in the collection`);
assert.doesNotMatch(html.replace(credits, ''), /href="https:\/\/(?:x|twitter)\.com\//, 'Creator profiles belong in the credit list');
assert.doesNotMatch(credits, /\/status\/\d+/, 'Credits use profiles, not original films');

const variants = projects.flatMap(p => p.variants);
assert.doesNotMatch(html,/preview-hint|preview-label/);
assert.ok(variants.every(v=>v.movie?.endsWith('.mp4')),'Every published variant has its own recording');
assert.equal(new Set(variants.map(v=>v.movie)).size,variants.length);
for(const asset of ['work-controls.js','work-controls.css','ranges.css'])await access(resolve(root,'experiments/shared',asset));

for (const path of [
 '/media/og-wonderworks-v3.jpg', '/404.html', ...projects.map(p => p.image),
 ...variants.flatMap(v => [v.image, v.movie, v.path].filter(Boolean)),
]) await access(resolve(root, '.' + path));

const home = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
assert.ok(home, 'Gallery canonical is present');
assert.equal(new URL(home).pathname, '/');
if (process.env.PUBLIC_SITE_URL) assert.equal(home, new URL(process.env.PUBLIC_SITE_URL).href);
if (process.env.VERCEL || process.env.PUBLIC_SITE_URL) {
 assert.ok(!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(home).hostname), 'Production canonical must be public');
}
const url = path => new URL(path, home).href;
const pages = [home, ...variants.map(v => url(v.path)),url('/make/'),...projects.map(p=>url(guidePath(p)))];
const titles = new Set(), descriptions = new Set();
function checkMetadata(page, canonical, image) {
 const head = page.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
 assert.ok(head, canonical);
 for (const pattern of [
  /<title>/gi, /<meta name=["']?viewport\b/gi, /<meta name="description"/gi,
  /rel="canonical"/gi, /property="og:url"/gi, /type="application\/ld\+json"/gi,
 ]) assert.equal((page.match(pattern) ?? []).length, 1, `${canonical} must contain one ${pattern}`);
 const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
 const description = head.match(/<meta name="description" content="([^"]+)"/)?.[1];
 assert.ok(title && description, `Missing title or description in head of ${canonical}`);
 titles.add(title);
 descriptions.add(description);
 assert.ok(head.includes(`rel="canonical" href="${canonical}"`), canonical);
 assert.ok(head.includes(`property="og:url" content="${canonical}"`), canonical);
 assert.ok(head.includes(`property="og:image" content="${url(image)}"`), canonical);
 assert.ok(head.includes(`name="twitter:image" content="${url(image)}"`), canonical);
 assert.doesNotMatch(head, /<meta name="robots"[^>]+noindex/i);
 const data = JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data['@context'], 'https://schema.org');
 const entities = new Map(data['@graph'].map(entity => [entity['@type'], entity]));
 assert.equal(entities.get('WebSite')?.url, home);
 assert.equal(entities.get('Organization')?.name, 'AIB Inc.');
 if(entities.has('CollectionPage'))assert.equal(entities.get('CollectionPage').url, canonical===url('/make/')?canonical:home);
 return entities;
}
const headline = html.match(/<h1 id="hero-title">(.*?)<\/h1>/)[1].replace(/<[^>]+>/g,'').trim();
assert.equal(headline, 'Make interactive art with AI.');
assert.ok(html.includes('Video demos. Source code. Prompts.'));
for(const property of ['property="og:title"', 'name="twitter:title"']){
 assert.ok(html.includes(property+' content="'+headline.slice(0,-1)+' | Wonderworks"'));
}
const list = checkMetadata(html, home, '/media/og-wonderworks-v3.jpg').get('CollectionPage').mainEntity;
assert.deepEqual(list.itemListElement.map(item => item.url), projects.map(p => url(p.variants[0].path)));

const artifact = path => readFile(resolve(root, path), 'utf8');
const llms = await artifact('llms.txt');
for (const p of projects) for (const v of p.variants) {
 const page = await artifact('.' + v.path);
 const entities = checkMetadata(page, url(v.path), v.image);
 const work = entities.get('CreativeWork'), webPage = entities.get('WebPage');
 assert.equal(work.url, url(v.path));
 assert.equal(work.image, url(v.image));
 assert.deepEqual(work.keywords, [...new Set([...Object.values(p.tags).flat(), ...p.tech])]);
 assert.equal(webPage.url, work.url);
 assert.equal(webPage.mainEntity['@id'], work['@id']);
 assert.equal(page.match(/<html\s+lang="([^"]+)"/)?.[1], work.inLanguage, v.path);
 assert.equal((page.match(/id="ww-guide"/g) ?? []).length, 1, v.path);
 const guide = page.match(/<dialog id="ww-guide"[^>]*>([\s\S]*?)<\/dialog>/)?.[1];
 assert.ok(guide?.includes('data-ww-close') && !guide.includes('id="ww-title"') && page.includes('id="ww-title"'), v.path);
 if(page.includes('id="ww-open" hidden') || ['harbor','bloom','foil','chroma','dearly','cassette'].includes(v.id))
   assert.doesNotMatch(guide, /id="ww-description"/, v.path);
 else assert.match(guide, /id="ww-description">[^<]{1,150}<\/p>/, v.path);
 assert.doesNotMatch(guide, /<dl>|<dt>/, v.path);
 assert.ok(guide.includes('id="ww-actions"') && guide.includes('id="ww-content"'), v.path);
 assert.doesNotMatch(guide, /href="\/#project-|ww-tech|Watch recorded preview/, v.path);
 for (const sibling of p.variants) if (sibling !== v) assert.ok(guide.includes(`href="${sibling.path}"`), v.path);
 assert.ok(llms.includes(`[${work.name}](${work.url})`), v.path);
}
const learn=await artifact('make/index.html');
const guides=checkMetadata(learn,url('/make/'),'/media/og-wonderworks-v3.jpg').get('CollectionPage').mainEntity;
assert.equal(guides.numberOfItems,projects.length);
const skill=await artifact('.'+skillPath);
assert.match(skill,/^---\nname: wonderworks-motion\ndescription:/);
assert.doesNotMatch(skill,/one self-contained index.html/);
const bundle=await artifact('make/prompts.md');
const prompts=new Set();
for(const p of projects){
 const path=guidePath(p);
 const page=await artifact('.'+path);
 const {question,answer,text,prompts:steps,stack,sources,movie,demo}=exercise(p);
 const data=checkMetadata(page,url(path),p.image);
 const lesson=data.get('LearningResource');
 assert.ok(learn.includes(escapeHTML(p.tech.slice(0,2).join(' · '))));
 assert.ok(page.includes(escapeHTML(stack)) && text.includes(stack));
 assert.deepEqual(lesson.keywords,p.tech);
 assert.equal(lesson.associatedMedia.contentUrl,url(movie));
 assert.equal(movie,p.highlight||p.variants[0].movie);
 await access(resolve(root,'.'+movie));
 assert.ok(page.includes('src="'+movie+'"')&&page.includes('href="'+movie+'" download'));
 assert.equal(sources.length,2);
 for(const {file,symbol,url:link} of sources){
   const local=resolve(import.meta.dirname,'..',sourceFolder(p),file);
   const code=await readFile(local,'utf8');
   assert.ok(code.includes(symbol),local+' missing '+symbol);
   assert.ok(steps[0].includes(symbol),path+' missing '+symbol);
   assert.equal(link,'https://github.com/hsu3046/WonderWorks/blob/main/'+relative(resolve(import.meta.dirname,'..'),local).split(sep).join('/'));
   assert.ok(lesson.citation.includes(link)&&page.includes('href="'+link+'"')&&text.includes(link));
 }
 assert.ok(steps[0].includes(stack));
 for(const step of steps){
   assert.doesNotMatch(step,/no dependencies|one complete index.html|localhost|127\.0\.0\.1/);
   for(const value of [sourceURL(p),demo,p.tech[0],...sources.map(s=>s.file)])assert.ok(step.includes(value),path+' missing '+value);
 }
 assert.equal(lesson.url,url(path));
 assert.equal(lesson.name,question);
 assert.equal(lesson.description,answer);
 assert.equal(data.get('WebPage').mainEntity['@id'],lesson['@id']);
 for(const doc of [learn,html])assert.ok(doc.includes('href="'+path+'"'),path);
 assert.ok(llms.includes(url(path))&&bundle.includes(text));
 assert.equal(await artifact('make/'+p.id+'.md'),text);
 for(const href of [skillPath,sourceURL(p),...p.variants.map(v=>v.path)])assert.ok(page.includes('href="'+href+'"'),href);
 assert.equal((page.match(/data-copy="/g)||[]).length,3);
 for(const step of steps){assert.ok(page.includes(escapeHTML(step)));prompts.add(step);}
}
assert.equal(prompts.size,projects.length*3);
// Include linked research pages and standalone companion documents in the link audit.
for(const file of await readdir(resolve(root,'experiments'),{recursive:true})){
 if(!file.endsWith('.html'))continue;
 assert.doesNotMatch(await artifact('experiments/'+file),/href=["']https?:\/\/(?:x|twitter)\.com\/[^/"']+\/status\//i,file);
}
assert.equal(titles.size, pages.length, 'Unique title for each page');
assert.equal(descriptions.size, pages.length, 'Unique description for each page');
assert.equal(new Set(pages).size, pages.length, 'Unique canonical for each page');
const sitemap = await artifact('sitemap.xml');
assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]), pages);
assert.ok((await artifact('robots.txt')).includes(`Sitemap: ${url('/sitemap.xml')}`));
for (const path of [
 '404.html', 'experiments/november/pendulum-runtime/index.html',
 'experiments/skyglider/character.html', 'experiments/gyeongbokgung/watch/research.html'
]) {
 assert.match(await artifact(path), /<meta name="robots" content="noindex"/);
}
console.log(`Static SEO and asset checks passed for ${projects.length} works, ${variants.length} experiences, ${projects.length} prompt guides and ${pages.length} canonical pages.`);

for(const path of ['/', ...projects.flatMap(p=>p.variants.map(v=>v.path))]){
 const document=path==='/'?html:await readFile(resolve(root,'.'+path),'utf8');
 assert.equal(document.match(/id="ww-brand"/g)?.length,1,path);
 assert.ok(document.includes('/signature.css'),path);
 if(path!=='/')assert.equal(document.match(/id="ww-back"/g)?.length,1,path);
 if(path.includes('/jelly/')){
   assert.match(document,/<html lang="en"/);
   assert.doesNotMatch(document,/dani-wordmark|[가-힣]/);
 }
}

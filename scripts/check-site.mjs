// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFile,access,readdir} from 'node:fs/promises';
import {basename,relative,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {fishSpecies} from '../projects/pond/src/fish-species.ts';
import {notices} from '../projects/gallery/scripts/notices.mjs';
import {exercise,guidePath,skillsRepo,skillsZip} from '../projects/gallery/src/workshop.ts';
import {escapeHTML} from '../projects/gallery/src/render.ts';
import {projects,sourceFolder,sourceURL} from '../projects/gallery/src/catalog.ts';
import {touchHints} from '../projects/gallery/src/locales/touch.ts';
import {guidesPath,homePath,languages,locales,translate,untranslated} from '../projects/gallery/src/locale.ts';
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
  'cassette', 'cd-collection',
  'studio-8277', 'quarks-to-cosmos', 'soft-serve', 'moonlit-river', 'fog-mountain', 'bukchon-alley', 'motion-reel',
  'marble-post', 'chromatography', 'skyline', 'world-tree',
  'gacha-yokocho', 'plush-parlor', 'pisa', 'reefbreak', 'parallax','handcraft','chameleon','kuroshio','heel-walk','good-dog','small-hours','paragliding','karst','labyrinth','formicarium','jiwon-cafe','dinosaur-museum',
];
assert.deepEqual(projects.map(p=>p.id),published,'Published works in gallery order');
// 35 was withdrawn. Exhibition numbers are permanent, so nothing takes its place.
assert.deepEqual(projects.map(p=>p.number).sort(),Array.from({length:64},(_,i)=>String(i+1).padStart(2,'0')).filter(n=>n!=='35'));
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
assert.equal((html.match(/class="preview-toggle"/g)||[]).length,projects.length);
assert.equal((html.match(/class="project-actions"/g)||[]).length,projects.length,'Each card includes launch and source actions');
for(const link of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)){
 const experience=/data-work=/.test(link[1]);
 if(experience)assert.doesNotMatch(link[1],/target=/,'Open experiences in this tab');
 const footerCopyright=/class="credit-link"/.test(link[1]);
 if(link[1].includes('href="https://github.com/hsu3046/WonderWorks/tree/main/projects/'))assert.match(link[2],/Code .*#icon-link-simple/);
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
for(const name of ['Apache License','Arseny Kapoulkine','Adam Chernick','Phosphor Icons','National Gugak Center','ffish.asia','Leon Lin','mrdoob','fold-spec contributors'])assert.ok(terms.includes(name),name);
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
for(const asset of ['work-controls.js','work-menu.js','work-sheet.js','work-controls.css','ranges.css'])await access(resolve(root,'experiments/shared',asset));

for (const path of [
 '/media/og-wonderworks-v3.jpg', '/404.html', ...projects.map(p => p.image),
 ...variants.flatMap(v => [v.image, v.movie, v.path].filter(Boolean)),
]) await access(resolve(root, '.' + path));

// Files cached for a year must change name with their content. A plain name can
// look hashed when its last word has eight letters, as in dani-wordmark.png.
const repository = resolve(root, '../../..');
const {headers} = JSON.parse(await readFile(resolve(repository, 'vercel.json'), 'utf8'));
const forever = new RegExp('^' + headers.find(rule => rule.headers.some(h => h.value.includes('immutable'))).source + '$');
const authored = new Set();
for (const project of await readdir(resolve(repository, 'projects'))) {
 if (project === 'gallery') continue;
 const files = await readdir(resolve(repository, 'projects', project), {recursive: true}).catch(() => []);
 for (const file of files) if (!/(^|\/)(node_modules|dist)\//.test(file)) authored.add(basename(file));
}
const immutable = (await readdir(root, {recursive: true})).filter(file => forever.test('/' + file));
assert.ok(immutable.length > 100, 'Hashed files are cached');
for (const file of immutable) assert.ok(!authored.has(basename(file)), file + ' has a fixed name and must not be cached forever');

// Authoring files stay in the repository. Visitors only need what a page opens.
for (const file of await readdir(root, {recursive: true})) assert.doesNotMatch(file, /\.(blend\d?|psd|kra|flac|aiff?)$/i, file + ' is an authoring file');

const home = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
assert.ok(home, 'Gallery canonical is present');
assert.equal(new URL(home).pathname, '/');
if (process.env.PUBLIC_SITE_URL) assert.equal(home, new URL(process.env.PUBLIC_SITE_URL).href);
if (process.env.VERCEL || process.env.PUBLIC_SITE_URL) {
 assert.ok(!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(home).hostname), 'Production canonical must be public');
}
const url = path => new URL(path, home).href;
const homes = languages.map(language => url(homePath(language)));
const guides = languages.map(language => url(guidesPath(language)));
const pages = [...homes, ...variants.map(v => url(v.path)), ...languages.flatMap(language => [guidesPath(language), ...projects.map(p => guidePath(p, language))].map(url))];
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
 if(entities.has('CollectionPage'))assert.equal(entities.get('CollectionPage').url, guides.includes(canonical)||homes.includes(canonical)?canonical:home);
 return entities;
}
const list = checkMetadata(html, home, '/media/og-wonderworks-v3.jpg').get('CollectionPage').mainEntity;
assert.deepEqual(list.itemListElement.map(item => item.url), projects.map(p => url(p.variants[0].path)));

const artifact = path => readFile(resolve(root, path), 'utf8');
// Korean and Japanese pages hold the same works, links and filters as the English one.
const checkAlternates = (page, path) => {
 assert.equal(page.match(/<nav class="languages"/g)?.length,1,path('en'));
 assert.match(page,/<footer[ >][\s\S]*?<nav class="languages"[\s\S]*?<\/footer>/,path('en'));
 assert.deepEqual(
 Array.from(page.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g), m => [m[1], m[2]]),
 [...languages.map(language => [language, url(path(language))]), ['x-default', url(path('en'))]], path('en'));
}
// A link into the guides leads to the guide in the same language.
const facts = page => ({
 cards: Array.from(page.matchAll(/ id="project-([^"]+)"/g), m => m[1]),
 tags: Array.from(page.matchAll(/data-tag="([^"]+)"/g), m => m[1]),
 links: Array.from(page.replace(/<nav class="languages"[\s\S]*?<\/nav>/, '').matchAll(/<a\b[^>]* href="([^"]+)"/g), m => m[1].replace(/^\/(ko|ja)\//, '/')),
 media: Array.from(page.matchAll(/<(?:img|script|link rel="stylesheet")[^>]* (?:src|href)="([^"]+)"/g), m => m[1]),
 details: (page.match(/<dt>/g) ?? []).length,
});
for (const language of languages) {
 const path = homePath(language), page = await artifact('.' + path + 'index.html');
 assert.equal(page.match(/<html lang="([^"]+)"/)[1], language, path);
 assert.doesNotMatch(page, /\{\{\w+\}\}/, path + ' has unfilled copy');
 const translated = projects.map(project => translate(project, language));
 for (const {title, subtitle, description} of translated) {
  for (const text of [title, subtitle, description]) assert.ok(page.includes(escapeHTML(text)), path + ' ' + text);
 }
 checkAlternates(page, homePath);
 // The headline, the shared card and the search result say the same thing.
 const headline = page.match(/<h1 id="hero-title">(.*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim();
 if (language === 'en') assert.equal(headline, 'Make interactive art with AI.');
 for (const start of ['<title>', 'property="og:title" content="', 'name="twitter:title" content="'])
  assert.ok(page.includes(start + headline.replace(/[.。]$/, '') + ' | Wonderworks'), path + ' ' + start);
 assert.equal((page.match(/aria-current="page"/g) ?? []).length, 1, path);
 if (language === 'en') continue;
 assert.deepEqual(facts(page), facts(html), path);
 for (const project of projects) assert.ok(page.includes(`href="${guidePath(project, language)}"`), path + ' ' + project.id);
 const items = checkMetadata(page, url(path), '/media/og-wonderworks-v3.jpg').get('CollectionPage').mainEntity.itemListElement;
 assert.deepEqual(items.map(item => item.name), translated.map(project => project.title), path);
 const labels = Object.entries(locales[language].tags);
 assert.equal(new Set(labels.map(([, label]) => label)).size, labels.length, path + ' has two tags with one name');
 const known = new Set(projects.flatMap(project => Object.values(project.tags).flat()));
 for (const [tag] of labels) assert.ok(known.has(tag), path + ' translates an unused tag: ' + tag);
 const missing = untranslated(projects, language);
 if (missing.length) console.warn(`${path} shows English or outdated text for: ${missing.join(', ')}. Update projects/gallery/src/locales/${language}.ts.`);
}
const llms = await artifact('llms.txt');
const backgrounds=projects.flatMap(p=>p.variants.map(v=>v.id+'.webp')).sort();
assert.deepEqual((await readdir(resolve(root,'media/loading'))).sort(),backgrounds,'One loading scene per variant');
// A blank data URI suppresses a 404, but leaves the tab without an icon.
// Compare file contents too, since some works carry a local copy of the gallery mark.
const icons = new Map([[(await readFile(resolve(root,'mark.svg'))).toString('base64'), 'gallery']]);
for (const p of projects) for (const v of p.variants) {
 const page = await artifact('.' + v.path);
 const scene='/media/loading/'+v.id+'.webp';
 assert.ok(page.includes(`rel="preload" as="image" href="${scene}"`) && page.includes(`--ww-scene:url("${scene}")`),v.id+' must preload its loading scene');
 const webp=await readFile(resolve(root,'.'+scene));
 assert.equal(webp.toString('ascii',8,12),'WEBP',scene);
 const links = page.match(/<link\b[^>]*\brel="icon"[^>]*>/gi) ?? [];
 assert.equal(links.length, 1, v.id+' needs one favicon');
 const href = links[0].match(/href="([^"]+)"/)?.[1];
 assert.ok(href && !href.startsWith('data:,'), v.id+' needs a non-empty favicon');
 const icon = new URL(href, url(v.path));
 const image = icon.protocol === 'data:' ? await (await fetch(icon)).bytes() :
   await readFile(resolve(root,'.'+icon.pathname));
 const key = Buffer.from(image).toString('base64');
 assert.ok(key && (!icons.has(key) || icons.get(key) === p.id), v.id+' shares its favicon with '+icons.get(key));
 icons.set(key,p.id);
 const entities = checkMetadata(page, url(v.path), v.image);
 const work = entities.get('CreativeWork'), webPage = entities.get('WebPage');
 assert.equal(work.url, url(v.path));
 assert.equal(work.image, url(v.image));
 assert.ok(page.includes(`property="og:video" content="${url(v.movie)}"`), v.path);
 assert.deepEqual(work.keywords, [...new Set([...Object.values(p.tags).flat(), ...p.tech])]);
 assert.equal(webPage.url, work.url);
 assert.equal(webPage.mainEntity['@id'], work['@id']);
 assert.equal(page.match(/<html\s+lang="([^"]+)"/)?.[1], work.inLanguage, v.path);
 assert.equal((page.match(/id="ww-guide"/g) ?? []).length, 1, v.path);
 const guide = page.match(/<dialog id="ww-guide"[^>]*>([\s\S]*?)<\/dialog>/)?.[1];
 assert.ok(guide?.includes('data-ww-close') && !guide.includes('id="ww-title"') && page.includes('id="ww-title"'), v.path);
 for (const id of ['ww-tools','ww-open','ww-loading','ww-settings-title','ww-percent']) {
   assert.equal(page.split('id="'+id+'"').length,2,v.id+' single '+id);
 }
 assert.doesNotMatch(page,/id="ww-open" hidden/);
 if(['harbor','skyglider','heel-walk','labyrinth','ocean','commerce-globe','tension'].includes(v.id))
   assert.doesNotMatch(guide, /id="ww-description"/, v.path);
 else assert.match(guide, /id="ww-description">[^<]{1,150}<\/p>/, v.path);
 const touch=touchHints[v.id];
 if(touch){
   assert.ok(guide.includes('id="ww-description"'),v.path);
   for(const lang of languages){
     const hint=touch[lang];
     assert.ok(hint.trim()&&page.includes(JSON.stringify(hint)),v.id+' touch help in '+lang);
     assert.doesNotMatch(hint,/WASD|Spacebar|arrow keys|키보드|스페이스바|マウス|キーボード/i);
   }
 }
 assert.doesNotMatch(guide, /<dl>|<dt>/, v.path);
 assert.ok(guide.includes('id="ww-actions"') && guide.includes('id="ww-content"'), v.path);
 assert.doesNotMatch(guide, /href="\/#project-|ww-tech|Watch recorded preview/, v.path);
 for (const sibling of p.variants) if (sibling !== v) assert.ok(guide.includes(`href="${sibling.path}"`), v.path);
 assert.ok(llms.includes(`[${work.name}](${work.url})`), v.path);
 // The frame can switch to the language of the collection the visitor came from.
 const words = JSON.parse(page.match(/<script id="ww-words">[\s\S]*?\}\)\((\{[\s\S]*\})\)<\/script>/)[1]);
 assert.deepEqual(Object.keys(words), languages.filter(language => language !== 'en'), v.path);
 for (const [language, {home, text}] of Object.entries(words)) {
  assert.equal(home, `${homePath(language)}#project-${p.id}`);
  assert.ok(text['#ww-title'].includes(translate(p, language).title), v.path);
  if (!untranslated([p], language).length) assert.equal('#ww-description' in text, page.includes('id="ww-description"'), `${v.path} ${language} hint`);
 }
}
// Existing bookmarks still resolve, but the workshop offers the complete archive.
const skill=await artifact('./guides/wonderworks-motion/SKILL.md');
assert.match(skill,/^---\nname: wonderworks-motion\ndescription:/);
assert.doesNotMatch(skill,/one self-contained index.html/);
assert.equal(skillsZip,'https://github.com/hsu3046/wonderworks-skills/archive/refs/heads/main.zip');
assert.ok(llms.includes(skillsRepo));
const prompts=new Set();
// Vercel's strict :path* matches /make and its files but misses the bare /make/ directory.
const {redirects}=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
for(const language of languages){
 const folder=guidesPath(language),learn=await artifact('.'+folder+'index.html');
 for(const suffix of ['',':path*']){
  const source=homePath(language)+'make/'+suffix;
  const redirect=redirects.find(rule=>rule.source===source);
  assert.ok(redirect?.permanent&&redirect.destination===folder+suffix,'Missing permanent guide redirect for '+source);
 }
 assert.ok(learn.includes(`href="${skillsZip}" download`),folder);
 assert.doesNotMatch(learn,/wonderworks-motion\/SKILL\.md/);
 const index=checkMetadata(learn,url(folder),'/media/og-wonderworks-v3.jpg').get('CollectionPage').mainEntity;
 assert.equal(index.numberOfItems,projects.length);
 checkAlternates(learn,guidesPath);
 const bundle=await artifact('.'+folder+'prompts.md');
 assert.equal(bundle,projects.map(p=>exercise(p,language).text).join('\n---\n\n'),folder+' prompt bundle is stale or out of order');
 for(const p of projects){
  const path=guidePath(p,language),page=await artifact('.'+path);
  const {question,answer,text,steps,stack,sources,movie,demo}=exercise(p,language);
  const data=checkMetadata(page,url(path),p.image);
  const lesson=data.get('LearningResource');
  assert.equal(page.match(/<html lang="([^"]+)"/)[1],language,path);
  assert.equal(lesson.inLanguage,language,path);
  assert.equal(lesson.url,url(path));
  checkAlternates(page,to=>guidePath(p,to));
  // Search engines ignore a film that the page describes but does not play.
  const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const films=graph.filter(entity=>entity['@type']==='VideoObject');
  assert.deepEqual(films.map(film=>film.contentUrl),p.variants.map(v=>url(v.movie)),path);
  assert.deepEqual(Array.from(page.matchAll(/<video [^>]*src="([^"]+)" poster="([^"]+)"/g),m=>[m[1],m[2]]),p.variants.map(v=>[v.movie,v.image]),path);
  for(const film of films){
    assert.ok(film.name&&film.description&&/^PT[1-9]\d*S$/.test(film.duration)&&Number.isFinite(Date.parse(film.uploadDate)),path);
    assert.ok(lesson.video.some(video=>video['@id']===film['@id']),path);
  }
  assert.equal(lesson.name,question);
  assert.equal(lesson.description,answer);
  assert.equal(lesson.teaches,answer);
  assert.deepEqual(lesson.keywords,p.tech);
  assert.ok(learn.includes(escapeHTML(p.tech.slice(0,2).join(' · '))),path);
  assert.ok(page.includes(escapeHTML(stack))&&text.includes(stack)&&steps[0].prompt.includes(stack),path);
  // The demo is the film that plays on the gallery card.
  assert.equal(movie,p.highlight||p.variants[0].movie);
  await access(resolve(root,'.'+movie));
  assert.ok(page.includes('href="'+movie+'" download'),path);
  // Every guide names two places in the published source.
  assert.equal(sources.length,2);
  for(const {file,symbol,url:link} of sources){
   const local=resolve(repository,sourceFolder(p),file);
   assert.ok((await readFile(local,'utf8')).includes(symbol),local+' missing '+symbol);
   assert.equal(link,'https://github.com/hsu3046/WonderWorks/blob/main/'+relative(repository,local).split(sep).join('/'));
   assert.ok(lesson.citation.includes(link)&&page.includes('href="'+link+'"')&&text.includes(link),path);
  }
  for(const {prompt} of steps){
   assert.doesNotMatch(prompt,/no dependencies|one complete index.html|localhost|127\.0\.0\.1/,path);
   for(const value of [sourceURL(p),demo,p.tech[0],...sources.flatMap(source=>[source.file,source.symbol])])assert.ok(prompt.includes(value),path+' missing '+value);
  }
  assert.equal(data.get('WebPage').mainEntity['@id'],lesson['@id']);
  assert.ok(learn.includes('href="'+path+'"'),path);
  if(language==='en')assert.ok(llms.includes(url(path)),path);
  assert.equal(await artifact('.'+folder+p.id+'.md'),text);
  // A brace here is a placeholder that nothing filled.
  assert.doesNotMatch(text,/[{}]|undefined/,path);
  for(const href of [skillsZip,sourceURL(p),...p.variants.map(v=>v.path)])assert.ok(page.includes('href="'+href+'"'),href);
  assert.equal((page.match(/data-copy="/g)||[]).length,3);
  for(const {prompt} of steps){assert.ok(page.includes(escapeHTML(prompt)),path);prompts.add(prompt);}
 }
}
assert.equal(prompts.size,projects.length*3*languages.length,'Each language has its own prompts');
// Include linked research pages and standalone companion documents in the link audit.
for(const file of await readdir(resolve(root,'experiments'),{recursive:true})){
 if(!file.endsWith('.html'))continue;
 assert.doesNotMatch(await artifact('experiments/'+file),/href=["']https?:\/\/(?:x|twitter)\.com\/[^/"']+\/status\//i,file);
}
assert.equal(titles.size, pages.length, 'Unique title for each page');
assert.equal(descriptions.size, pages.length, 'Unique description for each page');
assert.equal(new Set(pages).size, pages.length, 'Unique canonical for each page');
const sitemap = await artifact('sitemap.xml');
const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const changed = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(match => match[1]);
assert.equal(changed.length, pages.length, 'Each page has a date');
for (const date of changed) assert.ok(/^\d{4}-\d\d-\d\d$/.test(date) && date <= today, date);
assert.deepEqual([...sitemap.matchAll(/<video:content_loc>([^<]+)</g)].map(match => match[1]).sort(), languages.flatMap(() => variants.map(v => url(v.movie))).sort());
assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]), pages);
assert.ok((await artifact('robots.txt')).includes(`Sitemap: ${url('/sitemap.xml')}`));
for (const path of [
 '404.html', 'experiments/november/pendulum-runtime/index.html',
 'experiments/skyglider/character.html', 'experiments/gyeongbokgung/watch/research.html'
]) {
 assert.match(await artifact(path), /<meta name="robots" content="noindex"/);
}
console.log(`Static SEO and asset checks passed for ${projects.length} works, ${variants.length} experiences, ${projects.length} prompt guides in ${languages.length} languages and ${pages.length} canonical pages.`);

for(const path of ['/', ...projects.flatMap(p=>p.variants.map(v=>v.path))]){
 const document=path==='/'?html:await readFile(resolve(root,'.'+path),'utf8');
 assert.equal(document.match(/id="ww-brand"/g)?.length,1,path);
 assert.ok(document.includes('/signature.css'),path);
 if(path!=='/'){
   assert.equal(document.match(/id="ww-back"/g)?.length,1,path);
   const signature=document.split('id="ww-signature"')[1].split('<dialog')[0];
   assert.equal(signature.match(/<a /g)?.length,1,path);
   assert.match(signature,/<a id="ww-back"[^>]* aria-label="Back to Collection"><span id="ww-brand"[^>]*><\/span><\/a>/,path);
   const settings=document.split('id="ww-guide"')[1].split('</dialog>')[0];
   assert.doesNotMatch(settings,/id="ww-travel"|class="ww-step"|rel="(?:prev|next)"/,path);
 }
 if(path.includes('/jelly/')){
   assert.match(document,/<html lang="en"/);
   assert.doesNotMatch(document.replace(/<script id="ww-words">[\s\S]*?<\/script>/,''),/dani-wordmark|[가-힣]/);
 }
}

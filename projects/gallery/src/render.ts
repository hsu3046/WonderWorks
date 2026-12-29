// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {groups} from './tags.ts';
import {sourceURL, type Work as Project} from './catalog.ts';
import {icon, renderIconSprite} from './icons.ts';
import {guidesPath, homePath, languageNames, languages, liveWords, locales, put, translate, type Language} from './locale.ts';
export const escapeHTML=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const attribution=(project:Project,language:Language)=>project.attribution?`<p class="attribution">${escapeHTML(locales[language].attribution?.[project.attribution.label]??project.attribution.label)} <a href="${project.attribution.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(project.attribution.name)} ${icon('link-simple')}</a></p>`:`<p class="attribution">${escapeHTML(locales[language].text.noCredit)}</p>`;
function tag(value:string,language:Language) {
 return `<button type="button" data-tag="${escapeHTML(value)}" aria-pressed="false">#${escapeHTML(locales[language].tags?.[value]??value)}</button>`;
}
function tags(p:Project,language:Language) {
 const {live}=locales[language];
 const lead=[p.tags.theme[0], p.tags.experience[0], p.tags.theme[1] ?? p.tags.technology[0]];
 return `<div class="work-tags">${lead.map(value=>tag(value,language)).join('')}<button type="button" class="expand" aria-controls="detail-${p.id}" aria-expanded="false" aria-label="${escapeHTML(put(live.moreAbout,p))}">${live.more}</button></div>`;
}
function detailTags(p: Project,language:Language) {
 return groups.map(group=>`<div class="work-tags"><span>${locales[language].groups?.[group]??group}</span>${p.tags[group].map(value=>tag(value,language)).join('')}</div>`).join('');
}
const creditRows=(projects:Project[],language:Language)=>projects.map(p=>`<div><dt>${escapeHTML(p.title)}</dt><dd>${attribution(p,language)}</dd></div>`).join('');
export function renderCredits(projects:Project[],language:Language) {
 const {text}=locales[language];
 const limit=10;
 const first=`<dl class="project-credits" aria-label="${escapeHTML(text.creditList)}">${creditRows(projects.slice(0,limit),language)}</dl>`;
 if(projects.length<=limit)return first;
 return first+`<details class="more-credits">
  <summary><span>${escapeHTML(put(text.moreCredits,{count:projects.length-limit}))}</span><span>${escapeHTML(text.fewerCredits)}</span>${icon('arrow-down')}</summary>
  <dl class="project-credits" aria-label="${escapeHTML(text.creditListMore)}">${creditRows(projects.slice(limit),language)}</dl>
 </details>`;
}
export function renderCards(projects:Project[],language:Language) {
 const {text}=locales[language];
 const about=(key:keyof typeof text,p:Project)=>escapeHTML(put(text[key],p));
 return projects.map(p=>`<article class="project-card reveal" id="project-${p.id}" style="--accent:${p.color}">
 <div class="artwork" data-project="${p.id}"><img src="${p.image}" alt="${escapeHTML(p.title+' — '+p.subtitle)}" loading="lazy" width="1536" height="1024"><a class="artwork-open" href="${p.variants[0]!.path}" data-work="${p.id}" aria-keyshortcuts="Space" title="${escapeHTML(text.hold)}" aria-label="${about('launchWork',p)}">${escapeHTML(p.title)}</a>
 <button type="button" hidden class="preview-toggle" data-play="${about('playPreview',p)}" data-pause="${about('pausePreview',p)}" aria-label="${about('playPreview',p)}">${icon('play')}</button></div>
 <div class="project-heading"><div class="project-title-row"><h3>${escapeHTML(p.title)}</h3><span>${p.year}</span></div>${tags(p,language)}</div>
 <div class="project-meta"><div class="work-detail" id="detail-${p.id}">${p.variants.length>1?`<div class="variant-picker" aria-label="${about('variations',p)}">${p.variants.map((v,i)=>`<button data-variant="${v.id}" aria-pressed="${i===0}">${escapeHTML(v.name)}</button>`).join('')}</div>`:''}${p.requiresWebGPU?'<span class="format">'+escapeHTML(text.webgpu)+'</span>':''}<p class="subtitle">${escapeHTML(p.subtitle)}</p><p class="project-description">${escapeHTML(p.description)}</p>${detailTags(p,language)}<dl class="project-specs">${p.specs.map(([name,value])=>`<div><dt>${escapeHTML(name)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}</dl><p class="license">${escapeHTML(p.license)}</p></div><div class="project-actions"><a class="solid-button" href="${p.variants[0]!.path}" data-work="${p.id}" aria-label="${about('launchWork',p)}">${escapeHTML(text.launch)} ${icon('rocket-launch')}</a><a class="outline-button" href="${sourceURL(p)}" target="_blank" rel="noopener noreferrer" title="${escapeHTML(text.source)}" aria-label="${about('downloadWork',p)}">${escapeHTML(text.download)} ${icon('link-simple')}</a><a class="learn-link" href="${guidesPath(language)}${p.id}.html" aria-label="${about('guideWork',p)}">${escapeHTML(text.guide)} ${icon('arrow-right')}</a></div></div></article>`).join('');
}

/** Same-page anchors preserve the visitor's active collection filters. */
export function masthead(language:Language, section:'home'|'guides') {
 const {page}=locales[language];
 const home=section==='home'?'':homePath(language);
 const links=(['collection','guides','credit'] as const).map(key=>{
  const href=key==='guides'?guidesPath(language):home+'#'+key;
  return `<a href="${href}"${key===section?' aria-current="location"':''}>${escapeHTML(page[key])}</a>`;
 });
 return `<header class="masthead"><a id="ww-brand" href="${home||'#top'}">WONDERWORKS</a><nav aria-label="${escapeHTML(page.nav)}">${links.join('')}</nav><span class="header-note">${escapeHTML(page.note)}</span></header>`;
}

export function languageLinks(current:Language,path:(language:Language)=>string) {
 return `<nav class="languages" aria-label="${locales[current].page.language}">${languages.map(language=>
  `<a href="${path(language)}" hreflang="${language}" lang="${language}"${language===current?' aria-current="page"':''}>${languageNames[language]}</a>`).join('')}</nav>`;
}

/** Fill index.html with one language. */
export function renderCollection(html:string,projects:Project[],language:Language) {
 const works=projects.map(project=>translate(project,language));
 const values:Record<string,string>={
  ...locales[language].page, lang:language, masthead:masthead(language,"home"), languages:languageLinks(language,homePath), guidesPath:guidesPath(language),
  heroLink:escapeHTML(put(locales[language].page.heroLink,locales[language].page)),
  words:JSON.stringify({...liveWords(language), titles:projects.map(p=>languages.map(l=>translate(p,l).title))}).replaceAll('<','\\u003c'),
 };
 return html.replace(/\{\{(\w+)\}\}/g,(_,name:string)=>{
  const value=values[name];
  if(value===undefined)throw Error('No collection copy for '+name);
  return value;
 })
  .replace(/<!-- phosphor-icons -->(<!--.*?-->)?/,()=>renderIconSprite())
  .replace('<div id="projects" class="project-grid"></div>',()=>`<div id="projects" class="project-grid">${renderCards(works,language)}</div>`)
  .replace('<div id="project-credits"></div>',()=>`<div id="project-credits">${renderCredits(works,language)}</div>`);
}

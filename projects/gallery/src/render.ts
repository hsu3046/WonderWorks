// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {flatten, groups} from './tags.ts';
import type {Work as Project} from './catalog.ts';
import {icon} from './icons.ts';
export const escapeHTML=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const attribution=(project:Project)=>project.attribution?`<p class="attribution">${project.attribution.label} <a href="${project.attribution.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(project.attribution.name)} ${icon('link-simple')}</a></p>`:'<p class="attribution">See the source notice for credits</p>';
function tag(value:string) {
 const label=escapeHTML(value);
 return `<button type="button" data-tag="${label}" aria-pressed="false">#${label}</button>`;
}
function tags(p:Project) {
 const lead=[p.tags.theme[0], p.tags.experience[0], p.tags.theme[1] ?? p.tags.technology[0]];
 const more=flatten(p.tags).filter(value=>!lead.includes(value));
 return `<div class="work-tags">${lead.map(tag).join('')}<button type="button" class="expand" aria-controls="detail-${p.id}" aria-expanded="false" aria-label="Show details for ${escapeHTML(p.title)}">+${more.length}</button></div>`;
}
function detailTags(p: Project) {
 return groups.map(group=>`<div class="work-tags"><span>${group}</span>${p.tags[group].map(tag).join('')}</div>`).join('');
}
const creditRows=(projects:Project[])=>projects.map(p=>`<div><dt>${escapeHTML(p.title)}</dt><dd>${attribution(p)}</dd></div>`).join('');
export function renderCredits(projects:Project[]) {
 const limit=10;
 const first=`<dl class="project-credits" aria-label="Project inspirations and original code credits">${creditRows(projects.slice(0,limit))}</dl>`;
 if(projects.length<=limit)return first;
 return first+`<details class="more-credits">
  <summary><span>Show more credits (${projects.length-limit})</span><span>Show less</span>${icon('arrow-down')}</summary>
  <dl class="project-credits" aria-label="Additional project credits">${creditRows(projects.slice(limit))}</dl>
 </details>`;
}
export const renderCards=(projects:Project[])=>projects.map(p=>`<article class="project-card reveal" id="project-${p.id}" style="--accent:${p.color}">
 <div class="artwork" data-project="${p.id}"><img src="${p.image}" alt="${escapeHTML(p.title+' — '+p.subtitle)}" loading="lazy" width="1536" height="1024"><div class="artwork-overlay"><div class="artwork-top"><span class="work-number">№ ${p.number}</span>${p.requiresWebGPU?'<span class="format">WebGPU required</span>':''}</div></div><button type="button" class="preview-hint" hidden>${icon('play')}<span class="preview-label">Preview · 0:30</span></button><a class="artwork-open" href="${p.variants[0]!.path}" data-work="${p.id}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHTML(p.title)}">${escapeHTML(p.title)}</a></div>
 <div class="project-heading"><div class="project-title-row"><h3>${escapeHTML(p.title)}</h3><span>${p.year}</span></div>${tags(p)}</div>
 <div class="project-meta">${p.variants.length>1?`<div class="variant-picker" aria-label="${escapeHTML(p.title)} variations">${p.variants.map((v,i)=>`<button data-variant="${v.id}" aria-pressed="${i===0}">${escapeHTML(v.name)}</button>`).join('')}</div>`:''}<div class="work-detail" id="detail-${p.id}"><p class="subtitle">${escapeHTML(p.subtitle)}</p><p class="project-description">${escapeHTML(p.description)}</p>${detailTags(p)}<dl class="project-specs">${p.specs.map(([name,value])=>`<div><dt>${escapeHTML(name)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}</dl><p class="license">${escapeHTML(p.license)}</p></div><div class="project-actions"><a class="solid-button" href="${p.variants[0]!.path}" data-work="${p.id}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHTML(p.title)}">Open experience ${icon('arrow-right')}</a><a class="outline-button" href="${p.source}" download aria-label="Download ${escapeHTML(p.title)} source">${icon('download-simple')} Download source</a></div></div></article>`).join('');

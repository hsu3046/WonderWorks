// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { sourceURL, type Work } from './catalog.ts';
import { escapeHTML as esc, languageLinks, masthead } from './render.ts';
import { icon, renderIconSprite } from './icons.ts';
import { lessons } from './lessons.ts';
import { guidesPath, homePath, locales, put, translate, type Language } from './locale.ts';

export const skillsRepo = 'https://github.com/hsu3046/wonderworks-skills';
export const skillsZip = skillsRepo + '/archive/refs/heads/main.zip';
const skillCount = 19;
const portraitSkill = skillsRepo + '/tree/main/skills/wonder-realtime-portraits';
export const guidePath = (p: Work, language: Language = 'en') => guidesPath(language) + p.id + '.html';
const copyIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g class="copy-sheets"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15.5 5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v10A1.5 1.5 0 0 0 4 15.5h1"/></g>
  <path class="copy-check" d="m4 12 5 5L20 6"/>
</svg>`;

/** A lesson that has no translation yet stays in English. */
export function exercise(p: Work, language: Language = 'en') {
  const { guide, attribution, lessons: translated } = locales[language], original = lessons[p.id];
  if (!original) throw Error('Add a workshop guide for ' + p.id);
  const { question, principle: answer, build, refine, remix, check } = translated?.[p.id] ?? original;
  const stack = p.tech.join(' · '), {title, license} = translate(p, language);
  const folder = sourceURL(p);
  const sources = original.files.map(([file, symbol]) => ({ file, symbol, url: new URL(file, folder.replace('/tree/main/', '/blob/main/') + '/').href }));
  const movie = p.highlight || p.variants[0]!.movie;
  // A prompt pasted from a local preview must still work outside the developer's network.
  const demo = new URL(movie, 'https://wonderworks.aib.vote').href;
  const [first, second] = sources as [typeof sources[number], typeof sources[number]];
  const references = put(guide.references, { folder, demo, symbol1: first.symbol, file1: first.file, symbol2: second.symbol, file2: second.file });
  const words = { title, tool: p.tech[0], references, stack, answer, build, refine, remix, check };
  const steps = [
    { label: guide.build, prompt: put(guide.askBuild, words) },
    { label: guide.refine, prompt: put(guide.askRefine, words) },
    { label: guide.remix, prompt: put(guide.askRemix, words) },
  ];
  const credit = p.attribution;
  const text = ['# ' + title, question, stack, answer, guide.setup, guide.fallback,
    ...(p.id === 'jiwon-cafe' ? ['[wonder-realtime-portraits](' + portraitSkill + ')'] : []),
    ...sources.map(({ file, symbol, url }) => `[${file} · ${symbol}](${url})`),
    ...steps.map(({ label, prompt }, i) => '## 0' + (i+1) + '. ' + label + '\n\n' + prompt), '## ' + guide.check, check,
    ...(credit ? [(attribution?.[credit.label] ?? credit.label) + ' ' + credit.name + ' — ' + credit.url] : []),
    license, guide.rights + ' · https://www.aib.vote'].join('\n\n') + '\n';
  return { question, answer, steps, check, text, stack, sources, movie, demo };
}

function shell(content: string, language: Language, path: (language: Language) => string) {
  const { page } = locales[language], home = homePath(language);
  return `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/signature.css"><link rel="stylesheet" href="/guides/workshop.css">
<script defer src="/guides/copy.js"></script></head>
<body>${renderIconSprite()}${masthead(language, "guides")}
<main>${content}</main>
<footer><a href="${home}#credits">${esc(page.creditsLink)}</a>${languageLinks(language, path)}<a href="https://www.aib.vote/">© 2026 AIB Inc.</a></footer></body></html>`;
}

function toolkit(language: Language) {
  const { guide } = locales[language];
  const instructions = language === 'ko' ? skillsRepo + '/blob/main/README.ko.md' : skillsRepo + '#install';
  return `<section class="toolkit" id="skill"><div><p class="kicker">${esc(guide.skillEyebrow)}</p>
<h2>${esc(put(guide.skillTitle, { count: skillCount }))}</h2><p>${esc(guide.skillWhat)}</p>
<p>${guide.skillHow}</p></div>
<div class="actions"><a class="button" href="${skillsZip}" download>${esc(guide.downloadSkill)} ${icon('download-simple')}</a><a href="${instructions}">${esc(guide.readSkill)}</a></div></section>`;
}

export function workshopIndex(works: Work[], language: Language) {
  const { guide } = locales[language], folder = guidesPath(language);
  return shell(`<section class="intro"><p class="kicker">${esc(guide.eyebrow)}</p>
<h1>${guide.heading}</h1><p>${esc(guide.intro)}</p>
<p>${put(guide.start, { chroma: folder + 'chroma.html', shabon: folder + 'shabon.html' })}</p>
<div class="actions"><a class="button" href="#skill">${esc(guide.getSkill)}</a><a class="button" href="${folder}prompts.md" download="wonderworks-prompts.md">${esc(guide.downloadAll)} ${icon('download-simple')}</a></div></section>
<section id="guides" class="guides" aria-label="${esc(guide.list)}">${works.map(p=>
    `<a href="${guidePath(p, language)}"><img src="${p.image}" alt="" width="600" height="400" loading="lazy"><div><h2>${esc(translate(p, language).title)}</h2><p>${esc(exercise(p, language).question)}</p><small>${esc(p.tech.slice(0, 2).join(' · '))}</small></div></a>`).join('')}</section>${toolkit(language)}`, language, guidesPath);
}

export function workshopPage(original: Work, related: Work[], language: Language) {
  const { guide, text, attribution } = locales[language], p = translate(original, language);
  const { question, answer, steps, check, stack, sources, movie } = exercise(p, language);
  const credit = p.attribution, several = p.variants.length > 1;
  return shell(`<article>
<section class="lead"><div><p class="kicker">${esc(p.title)}</p>
<h1>${esc(question)}</h1><p class="stack">${esc(stack)}</p><p>${esc(answer)}</p>
<div class="actions">${p.variants.map(v=>`<a class="button" href="${v.path}">${esc(several ? put(text.launchWork, { title: v.name }) : text.launch)} ${icon('rocket-launch')}</a>`).join('')}<a href="#prompts">${esc(guide.tryIt)} ${icon('arrow-down')}</a></div></div>
<figure class="films">${p.variants.map(v=>`<video controls muted loop playsinline preload="none" src="${v.movie}" poster="${v.image}" width="900" height="600" aria-label="${esc((several?p.title+' · '+v.name:p.title)+' — '+p.subtitle)}"></video>`).join('')}
<figcaption><a href="${sourceURL(p)}">GitHub ${icon('github-logo')}</a><a href="${movie}" download>${esc(guide.demo)} ${icon('download-simple')}</a></figcaption></figure></section>
<section class="lesson" id="prompts"><div class="steps"><p class="kicker">${esc(guide.exercise)}</p><h2>${esc(guide.prompts)}</h2>
<p>${esc(guide.setup)}</p><p>${esc(guide.fallback)}</p>
<ul class="sources">${sources.map(({ file, symbol, url })=>`<li><a href="${url}">${icon('github-logo')} ${esc(file)} <code>${esc(symbol)}</code></a></li>`).join('')}</ul>
<div class="actions"><a class="button" href="${guidesPath(language)}${p.id}.md" download>${esc(guide.download)} ${icon('download-simple')}</a><a href="#skill">${esc(guide.skill)}</a>${p.id === 'jiwon-cafe' ? `<a href="${portraitSkill}">wonder-realtime-portraits</a>` : ''}</div></div>
<div>${steps.map(({ label, prompt }, i)=>`<section class="prompt"><div><h3><span>0${i+1}</span> ${esc(label)}</h3><button type="button" hidden data-copy="step-${i}" aria-label="${esc(put(guide.copyStep, { number: i+1 }))}" title="${esc(guide.copy)}">${copyIcon}</button></div><p id="step-${i}">${esc(prompt)}</p></section>`).join('')}
<p class="check"><strong>${esc(guide.check)}</strong> ${esc(check)}</p><span role="status" class="status" data-copied="${esc(guide.copied)}" data-failed="${esc(guide.copyFailed)}"></span></div></section>
${toolkit(language)}
<section class="credit"><h2>${esc(guide.original)}</h2><p><a href="${sourceURL(p)}">${esc(put(guide.github, p))} ${icon('github-logo')}</a></p>
${credit?`<p>${esc(attribution?.[credit.label] ?? credit.label)} <a href="${esc(credit.url)}">${esc(credit.name)}</a></p>`:''}
<p>${esc(p.license)} <a href="/experiments/licenses.txt">${esc(guide.assets)}</a></p></section>
<nav class="next" aria-label="${esc(guide.related)}"><strong>${esc(guide.next)}</strong>${related.map(r=>`<a href="${guidePath(r, language)}"><img src="${r.image}" width="90" height="60" alt="" loading="lazy">${esc(translate(r, language).title)}</a>`).join('')}</nav>
</article>`, language, to => guidePath(p, to));
}

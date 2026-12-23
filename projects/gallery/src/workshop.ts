// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { sourceURL, type Work } from './catalog.ts';
import { escapeHTML as esc } from './render.ts';
import { icon, renderIconSprite } from './icons.ts';
import { lessons } from './lessons.ts';

export const skillPath = '/make/wonderworks-motion/SKILL.md';
export const guidePath = (p: Work) => '/make/' + p.id + '.html';
export const guideTitle = 'AI motion graphics prompts for beginners';
export const intro = 'Learn to build interactive art in a browser. Choose a Wonderworks effect, copy three prompts into a coding assistant and make an original variation.';
const copyIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g class="copy-sheets"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15.5 5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v10A1.5 1.5 0 0 0 4 15.5h1"/></g>
  <path class="copy-check" d="m4 12 5 5L20 6"/>
</svg>`;
const labels = ['Build the scene', 'Add motion', 'Make it yours'];
const setup = 'Open a new chat with a coding assistant. Send one prompt at a time in the same chat. Use the chat preview or copy just the HTML into a plain text file named index.html and open it in your browser. No setup or source download required.';

export function exercise(p: Work) {
  const lesson = lessons[p.id];
  if (!lesson) throw Error('Add a beginner lesson for ' + p.id);
  const [question, answer, first, motion, remix, check] = lesson;
  const prompts = [
    'Help me make my first interactive sketch. Give me one complete index.html with inline CSS and JavaScript, no dependencies or remote assets. ' + first + ' Fit a phone or desktop screen. Show me how to open the file.',
    motion + ' Update the same sketch. Support touch and mouse, and give me the full revised HTML.',
    remix + ' Keep the earlier controls working. Give me the complete file and show me one value I can adjust.',
  ];
  const text = ['# ' + p.title, question, answer, setup, ...prompts.map((prompt, i) =>
    '## ' + (i+1) + '. ' + labels[i] + '\n\n' + prompt), '## Check the result', check,
    'Study the full project on GitHub — ' + sourceURL(p),
    ...(p.attribution ? [p.attribution.label + ' ' + p.attribution.name + ' — ' + p.attribution.url] : []),
    p.license, 'Beginner exercise © 2026 AIB Inc. · https://www.aib.vote'].join('\n\n') + '\n';
  return { question, answer, prompts, check, text };
}

function shell(content: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/signature.css"><link rel="stylesheet" href="/make/workshop.css">
<script defer src="/make/copy.js"></script></head>
<body>${renderIconSprite()}<header><a id="ww-brand" href="/">WONDERWORKS</a><nav aria-label="Main"><a href="/#collection">Collection</a><a href="/make/">All guides</a></nav></header>
<main>${content}</main>
<footer><a href="/#credits">Credits and licenses</a><a href="https://www.aib.vote/">© 2026 AIB Inc.</a></footer></body></html>`;
}

const toolkit = `<section class="toolkit" id="skill"><div><p class="kicker">Optional · All projects</p>
<h2>Keep a workshop skill.</h2><p>A skill is a short set of instructions for your AI assistant. This one helps it turn a visual reference into a working sketch, check the motion and explain what to change.</p>
<p>Attach the file to your chat and say “Use this skill with my first prompt.” If your editor supports skills, place the file in a folder named <code>wonderworks-motion</code> inside its skills directory.</p></div>
<div class="actions"><a class="button" href="${skillPath}" download="SKILL.md">Download SKILL.md ${icon('download-simple')}</a><a href="${skillPath}">Read the skill</a></div></section>`;

export function workshopIndex(works: Work[]) {
  return shell(`<section class="intro"><p class="kicker">Wonderworks · Motion workshop</p>
<h1>How did they <em>make that?</em></h1><p>${intro}</p>
<p>Start with <a href="/make/chroma.html">a looping gradient</a> or <a href="/make/shabon.html">a soap bubble</a>. Each exercise starts small and runs in a single HTML file.</p>
<div class="actions"><a class="button" href="#guides">Browse ${works.length} guides</a><a href="#skill">Get the AI skill</a><a class="button" href="/make/prompts.md" download="wonderworks-prompts.md">Download all prompts ${icon('download-simple')}</a></div></section>
<section id="guides" class="guides" aria-label="Project guides">${works.map(p=>
    `<a href="${guidePath(p)}"><img src="${p.image}" alt="" width="600" height="400" loading="lazy"><div><h2>${esc(p.title)}</h2><p>${esc(exercise(p).question)}</p></div></a>`).join('')}</section>${toolkit}`);
}

export function workshopPage(p: Work, related: Work[]) {
  const { question, answer, prompts, check } = exercise(p);
  const credit = p.attribution;
  return shell(`<article>
<section class="lead"><div><p class="kicker">${esc(p.title)}</p>
<h1>${esc(question)}</h1><p>${esc(answer)}</p>
<div class="actions">${p.variants.map(v=>`<a class="button" href="${v.path}">Launch${p.variants.length>1?' '+esc(v.name):''} ${icon('rocket-launch')}</a>`).join('')}<a href="#prompts">Try the prompts ${icon('arrow-down')}</a></div></div>
<div class="films">${p.variants.map(v=>`<video controls muted loop playsinline preload="none" src="${v.movie}" poster="${v.image}" width="900" height="600" aria-label="${esc((p.variants.length>1?p.title+' · '+v.name:p.title)+' — '+p.subtitle)}"></video>`).join('')}</div></section>
<section class="lesson" id="prompts"><div class="steps"><p class="kicker">Beginner exercise</p><h2>Three prompts.</h2>
<p>${setup}</p><p>This is a small study of the effect. The full work uses ${esc(p.tech.join(', '))}.</p>
<div class="actions"><a class="button" href="/make/${p.id}.md" download>Download prompts ${icon('download-simple')}</a><a href="#skill">AI skill</a></div></div>
<div>${prompts.map((prompt, i)=>`<section class="prompt"><div><h3><span>0${i+1}</span> ${labels[i]}</h3><button type="button" hidden data-copy="step-${i}" aria-label="Copy prompt ${i+1}" title="Copy prompt">${copyIcon}</button></div><p id="step-${i}">${esc(prompt)}</p></section>`).join('')}
<p class="check"><strong>Check the result</strong> ${esc(check)}</p><span role="status" class="status"></span></div></section>
${toolkit}
<section class="credit"><h2>Study the original.</h2><p><a href="${sourceURL(p)}">View ${esc(p.title)} on GitHub ${icon('github-logo')}</a></p>
${credit?`<p>${esc(credit.label)} <a href="${esc(credit.url)}">${esc(credit.name)}</a></p>`:''}
<p>${esc(p.license)} <a href="/experiments/licenses.txt">Asset notices</a></p></section>
<nav class="next" aria-label="Related guides"><strong>Try next</strong>${related.map(r=>`<a href="${guidePath(r)}"><img src="${r.image}" width="90" height="60" alt="" loading="lazy">${esc(r.title)}</a>`).join('')}</nav>
</article>`);
}

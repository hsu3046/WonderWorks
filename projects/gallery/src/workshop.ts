// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { sourceURL, type Work } from './catalog.ts';
import { escapeHTML as esc } from './render.ts';
import { icon, renderIconSprite } from './icons.ts';
import { lessons } from './lessons.ts';

export const skillPath = '/make/wonderworks-motion/SKILL.md';
export const guidePath = (p: Work) => '/make/' + p.id + '.html';
export const guideTitle = 'AI motion graphics prompts for beginners';
export const intro = 'Make interactive art with AI. Explore motion graphics with video demos, GitHub source code and prompts that explain how each effect works.';
const copyIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <g class="copy-sheets"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15.5 5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v10A1.5 1.5 0 0 0 4 15.5h1"/></g>
  <path class="copy-check" d="m4 12 5 5L20 6"/>
</svg>`;
const labels = ['Build the effect', 'Refine the effect', 'Make it yours'];
const setup = 'Paste prompt 01 into a coding assistant that can edit files. It includes the GitHub project and video demo. Add your own idea in one sentence, like “Use a moonlit palette.” Use 02 and 03 in the same chat if you want to refine the result.';
const fallback = 'If your assistant cannot open links, attach the MP4 or three frames from it and the two source files below.';

export function exercise(p: Work) {
  const lesson = lessons[p.id];
  if (!lesson) throw Error('Add a workshop guide for ' + p.id);
  const { question, principle: answer, files, build, refine, remix, check } = lesson;
  const stack = p.tech.join(' · ');
  const folder = sourceURL(p);
  const sources = files.map(([file, symbol]) => ({ file, symbol, url: new URL(file, folder.replace('/tree/main/', '/blob/main/') + '/').href }));
  const movie = p.highlight || p.variants[0].movie;
  // A prompt pasted from a local preview must still work outside the developer's network.
  const demo = new URL(movie, 'https://wonderworks.aib.vote').href;
  const references = `GitHub project ${folder}\nVideo demo ${demo}\nIn that folder, trace ${sources.map(s => s.symbol + ' in ' + s.file).join(' and ')}. Explain how they contribute to the effect.`;
  const prompts = [
    [
      `Build an original, interactive browser interpretation of “${p.title}” using ${p.tech[0]}. Explain the key technique in my language as you implement it.`,
      references,
      `Reference techniques — ${stack}\n${answer} Compare the opening, middle and end of the clip with the code. If a link is unavailable, say so and continue from this brief.`,
      build,
      'Render the effect live. Use original or cleared assets and keep required credits. Work in my current setup or create a Vite project with all files and dependencies. Give me exact commands to run it, a preview URL and one parameter I can change with its file and useful range.',
      `Test on phone and desktop if possible. ${check} Fix any failures and tell me what you verified.`,
    ].join('\n\n'),
    `Refine the same ${p.tech[0]} scene. ${refine} Compare it with the reference before and after the change. Explain which code controls the difference.\n\n${references}`,
    `Keep the ${p.tech[0]} implementation and controls. ${remix} Expose the key setting, show me where to change it and repeat this check. ${check}\n\n${references}`,
  ];
  const text = ['# ' + p.title, question, stack, answer, setup, fallback,
    ...sources.map(s => `[${s.file} · ${s.symbol}](${s.url})`),
    ...prompts.map((prompt, i) => '## 0' + (i+1) + '. ' + labels[i] + '\n\n' + prompt),
    '## Check the result', check,
    ...(p.attribution ? [p.attribution.label + ' ' + p.attribution.name + ' — ' + p.attribution.url] : []),
    p.license, 'Workshop guide © 2026 AIB Inc. · https://www.aib.vote'].join('\n\n') + '\n';
  return { question, answer, prompts, check, text, stack, sources, movie, demo };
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
<h2>Give your AI the workflow.</h2><p>This optional skill tells your assistant how to compare the clip with the code, choose the renderer, build the interaction and test your version.</p>
<p>Attach the file to your chat and say “Use this skill with my first prompt.” If your editor supports skills, place the file in a folder named <code>wonderworks-motion</code> inside its skills directory.</p></div>
<div class="actions"><a class="button" href="${skillPath}" download="SKILL.md">Download SKILL.md ${icon('download-simple')}</a><a href="${skillPath}">Read the skill</a></div></section>`;

export function workshopIndex(works: Work[]) {
  return shell(`<section class="intro"><p class="kicker">Wonderworks · Motion workshop</p>
<h1>How did they <em>make that?</em></h1><p>${intro}</p>
<p>Start with <a href="/make/chroma.html">a GLSL ribbon</a> or <a href="/make/shabon.html">a Three.js bubble</a>. Copy the first prompt to take the code and demo links with you.</p>
<div class="actions"><a class="button" href="#guides">Browse ${works.length} guides</a><a href="#skill">Get the AI skill</a><a class="button" href="/make/prompts.md" download="wonderworks-prompts.md">Download all prompts ${icon('download-simple')}</a></div></section>
<section id="guides" class="guides" aria-label="Project guides">${works.map(p=>
    `<a href="${guidePath(p)}"><img src="${p.image}" alt="" width="600" height="400" loading="lazy"><div><h2>${esc(p.title)}</h2><p>${esc(exercise(p).question)}</p><small>${esc(p.tech.slice(0,2).join(" · "))}</small></div></a>`).join('')}</section>${toolkit}`);
}

export function workshopPage(p: Work, related: Work[]) {
  const { question, answer, prompts, check, stack, sources, movie } = exercise(p);
  const credit = p.attribution;
  return shell(`<article>
<section class="lead"><div><p class="kicker">${esc(p.title)}</p>
<h1>${esc(question)}</h1><p class="stack">${esc(stack)}</p><p>${esc(answer)}</p>
<div class="actions">${p.variants.map(v=>`<a class="button" href="${v.path}">Launch${p.variants.length>1?' '+esc(v.name):''} ${icon('rocket-launch')}</a>`).join('')}<a href="#prompts">Try the prompts ${icon('arrow-down')}</a></div></div>
<figure><video controls muted playsinline loop preload="none" poster="${p.image}" src="${movie}" aria-label="${esc(p.title)} motion demo"></video>
<figcaption><a href="${sourceURL(p)}">GitHub ${icon('github-logo')}</a><a href="${movie}" download>Download demo MP4 ${icon('download-simple')}</a></figcaption></figure></section>
<section class="lesson" id="prompts"><div class="steps"><p class="kicker">How to use</p><h2>Start with one prompt.</h2>
<p>${setup}</p><p>${fallback}</p>
<ul class="sources">${sources.map(s=>`<li><a href="${s.url}">${icon('github-logo')} ${esc(s.file)} <code>${esc(s.symbol)}</code></a></li>`).join('')}</ul>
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

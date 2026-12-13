// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {defineConfig} from 'vite';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {projects} from './src/catalog.ts';
import {renderCards,renderIndex,renderCredits} from './src/render.ts';
import {renderIconSprite,icon} from './src/icons.ts';
import {discovery,siteOrigin} from './src/discovery.ts';
import {crawlerApi} from '../crawler/server/plugin.mjs';

const origin=siteOrigin(process.env.PUBLIC_SITE_URL ||
 (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://127.0.0.1:4175'));
const site=discovery(projects,origin);
export default defineConfig({optimizeDeps:{entries:['index.html']},plugins:[crawlerApi(),{
 name:'wonderworks-static-seo',
 transformIndexHtml(html){
  return site.gallery(html)
   .replace('<!-- phosphor-icons -->',()=>renderIconSprite())
   .replace('<div id="projects" class="project-grid"></div>',()=>`<div id="projects" class="project-grid">${renderCards(projects)}</div>`)
   .replace('<div class="hero-bottom" id="project-index" role="group" aria-label="Experience index"></div>',()=>`<div class="hero-bottom" id="project-index" role="group" aria-label="Experience index">${renderIndex(projects)}</div>`)
   .replace('<dl id="project-credits" class="project-credits" aria-label="Project inspirations and original code credits"></dl>',()=>`<dl id="project-credits" class="project-credits" aria-label="Project inspirations and original code credits">${renderCredits(projects)}</dl>`);
 },
 // writeBundle runs after Vite copies public assets, never on dev server shutdown.
 writeBundle(options){
  const directory=resolve(options.dir || 'dist');
  for(const page of site.pages){
   const file=resolve(directory,'.'+page.variant.path);
   if(!existsSync(file))throw Error(`Missing published experiment: ${page.variant.path}. Run npm run build from the repository root first.`);
   writeFileSync(file,site.experiment(readFileSync(file,'utf8'),page));
  }
  writeFileSync(resolve(directory,'sitemap.xml'),site.sitemap);
  writeFileSync(resolve(directory,'robots.txt'),site.robots);
  writeFileSync(resolve(directory,'llms.txt'),site.llms);
  writeFileSync(resolve(directory,'404.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="icon" href="/mark.svg"><title>Page not found — Wonderworks</title><style>body{background:#111215;color:#f2f0ea;font:18px system-ui;padding:10vh 8vw}a{color:#ff976f;display:inline-flex;align-items:center;gap:8px}.icon{width:20px;height:20px;fill:currentColor}.icon-sprite{position:absolute;width:0;height:0;overflow:hidden}</style>${renderIconSprite()}<h1>Page not found.</h1><p>The experience you requested could not be found.</p><a href="/">Back to Wonderworks ${icon('arrow-right')}</a></html>`);
 }
}]});

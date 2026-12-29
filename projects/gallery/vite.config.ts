// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {defineConfig, type Connect} from 'vite';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {projects} from './src/catalog.ts';
import {renderCollection} from './src/render.ts';
import {guidesPath,homePath,languages,type Language} from './src/locale.ts';
import {renderIconSprite,icon} from './src/icons.ts';
import {discovery,siteOrigin} from './src/discovery.ts';
import {crawlerApi} from '../crawler/server/plugin.mjs';

// Static Markdown and text otherwise inherit the browser's fallback encoding.
const textEncoding: Connect.NextHandleFunction = (req,res,next)=>{
 const path=req.url?.split('?')[0] || '';
 if(path.endsWith('.md'))res.setHeader('Content-Type','text/markdown; charset=utf-8');
 if(path.endsWith('.txt'))res.setHeader('Content-Type','text/plain; charset=utf-8');
 next();
};

// Match the production redirects in dev and preview, including old downloads.
const guideRedirects: Connect.NextHandleFunction = (req,res,next)=>{
 const url=req.url||'';
 const path=url.split('?')[0]!;
 for(const language of languages){
  const old=homePath(language)+'make';
  const guides=guidesPath(language);
  if(path===old||path.startsWith(old+'/')||path===guides.slice(0,-1)){
   const tail=path.startsWith(old+'/')?path.slice(old.length+1):'';
   res.writeHead(308,{Location:guides+tail+url.slice(path.length)});
   return res.end();
  }
 }
 next();
};

const origin=siteOrigin(process.env.PUBLIC_SITE_URL ||
 'https://wonderworks.aib.vote');
const site=discovery(projects,origin);
const collection=(template:string,language:Language)=>site.gallery(renderCollection(template,projects,language),language);
export default defineConfig({optimizeDeps:{entries:['index.html']},plugins:[crawlerApi(),{
 name:'wonderworks-static-seo',
 configurePreviewServer(server){
  server.middlewares.use(guideRedirects);
  server.middlewares.use(textEncoding);
 },
 configureServer(server){
  server.middlewares.use(guideRedirects);
  server.middlewares.use(textEncoding);
  server.middlewares.use((req,res,next)=>{
   const path=req.url?.split('?')[0] || '';
   const content=site.workshop.get(path.endsWith('/')?path+'index.html':path);
   if(!content)return next();
   res.setHeader('Content-Type',(path.endsWith('.md')?'text/markdown':'text/html')+'; charset=utf-8');
   res.end(content);
  });
  server.middlewares.use(async(req,res,next)=>{
   const path=req.url?.split('?')[0] || '';
   if(path==='/' || !languages.some(language=>homePath(language)===path))return next();
   try{
    const template=readFileSync(resolve(import.meta.dirname,'index.html'),'utf8');
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(await server.transformIndexHtml(path,template,req.originalUrl));
   }catch(error){next(error);}
  });
 },
 // The build keeps the names until writeBundle, when every asset has its final path.
 transformIndexHtml(html,{server,path}){
  return server?collection(html,languages.find(language=>homePath(language)===path)??'en'):html;
 },
 // writeBundle runs after Vite copies public assets, never on dev server shutdown.
 writeBundle(options){
  const directory=resolve(options.dir || 'dist');
  const template=readFileSync(resolve(directory,'index.html'),'utf8');
  for(const language of languages){
   const folder=resolve(directory,'.'+homePath(language));
   mkdirSync(folder,{recursive:true});
   writeFileSync(resolve(folder,'index.html'),collection(template,language));
  }
  for(const [path,content] of site.workshop){
   const file=resolve(directory,'.'+path);
   mkdirSync(dirname(file),{recursive:true});
   writeFileSync(file,content);
  }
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

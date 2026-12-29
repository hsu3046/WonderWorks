// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Record when each work last changed and what each preview film contains.
// Search metadata reads the result. A deployment has no Git history or ffprobe,
// so run this before publishing a change and commit projects/gallery/src/dates.json.
import {execFile} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {projects,sourceFolder} from '../projects/gallery/src/catalog.ts';
const run=promisify(execFile),cwd=fileURLToPath(new URL('..',import.meta.url));
const git=async(...args)=>(await run('git',args,{cwd,maxBuffer:1<<26})).stdout.trim();
const now=new Date();
if(await git('rev-parse','--is-shallow-repository')==='true')throw new Error('This clone has no full history. Run git fetch --unshallow first.');

/** The last change to any of these paths. Uncommitted work counts as now. */
async function modified(...paths){
  if(await git('status','--porcelain','--',...paths))return now.toLocaleDateString('sv-SE');
  return (await git('log','-1','--format=%aI','--',...paths)).slice(0,10);
}
/** A replaced film keeps the date it was first published under this name. */
async function uploaded(path){return (await git('log','--diff-filter=A','--format=%aI','--',path)).split('\n').pop()||now.toISOString();}

const works=Object.fromEntries(await Promise.all(projects.map(async p=>[p.id,await modified(sourceFolder(p))])));
const films=Object.fromEntries(await Promise.all(projects.flatMap(p=>p.variants).map(async({movie})=>{
  const file='projects/gallery/public'+movie;
  const {stdout}=await run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height:format=duration','-of','json',file],{cwd});
  const {streams:[{width,height}],format}=JSON.parse(stdout);
  return [movie,{uploaded:await uploaded(file),seconds:Math.round(Number(format.duration)),width,height}];
})));
const dates={
  gallery:await modified('projects/gallery/src','projects/gallery/index.html',':!projects/gallery/src/dates.json',':!projects/gallery/src/loads.json'),
  guides:await modified('projects/gallery/src/lessons.ts','projects/gallery/src/workshop.ts','projects/gallery/src/locales','projects/gallery/src/render.ts','projects/gallery/public/signature.css','projects/gallery/public/guides'),
  works,films,
};
const target=new URL('../projects/gallery/src/dates.json',import.meta.url),next=JSON.stringify(dates,null,2)+'\n';
const previous=await readFile(target,'utf8').catch(()=>'');
if(process.argv.includes('--check')){
  if(next!==previous)console.warn('Some dates or films have changed. Run npm run update:dates before publishing.');
}else await writeFile(target,next);
console.log(`${Object.keys(works).length} works and ${Object.keys(films).length} films recorded.`);

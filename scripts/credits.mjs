// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFile,access,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {projects,sourceFolder} from '../projects/gallery/src/catalog.ts';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..');
const file=resolve(root,'projects/gallery/CREDITS.md');
const rows=[];
const documents=new Set(['README.md','SOURCE_NOTICE.md','docs/CREDITS.md','projects/gallery/SOURCE_NOTICE.md',
  'projects/pond/public/models/ATTRIBUTION.md','projects/skyglider/public/assets/ATTRIBUTION.md']);
const readme=await readFile(resolve(root,'README.md'),'utf8');
const titles=readme.split('| Experiment |')[1].split('\n\n')[0].split('\n').slice(2)
  .map(row=>row.split(' | ')[0].slice(2).replace(/^\[([^\]]+)\]\(.*\)$/,'$1'));
assert.deepEqual(titles,projects.map(p=>p.title),'README titles or order differ from the gallery');

for(const project of projects){
  const {title,attribution,license,id}=project;
  assert.ok(attribution?.name && attribution.label && license.trim(), 'Missing credit for '+id);
  assert.equal(new URL(attribution.url).protocol,'https:');
  const folder=sourceFolder(project);
  await access(resolve(root,folder));
  const target=id==='pendulum'?'projects/november/pendulum':folder;
  const notice=await access(resolve(root,target,'SOURCE_NOTICE.md')).then(()=> 'SOURCE_NOTICE.md',()=> 'README.md');
  documents.add(target+'/'+notice);
  const path=target.slice('projects/'.length);
  const source=folder.slice('projects/'.length);
  rows.push(`| [${title}](../${source}/) | ${attribution.label} [${attribution.name}](${attribution.url}) | [Notes](../${path}/${notice}) |`);
}
// Check local references from the source tree, including records embedded in licenses.txt.
for(const document of documents){
  const body=await readFile(resolve(root,document),'utf8');
  for(const [,link] of body.matchAll(/\]\((?!https?:|#|mailto:)([^)#]+)/g)){
    await access(resolve(root,dirname(document),decodeURIComponent(link)));
  }
}
const text=`# Wonderworks credits

[License scope](../../SOURCE_NOTICE.md) · [Code, music and asset notices](SOURCE_NOTICE.md)

Titles link to source folders. Inspiration credits identify visual references. Original code credits identify implementations used in the work. The notes describe adaptations and separate rights.

| Work | Credit | Source notes |
| --- | --- | --- |
${rows.join('\n')}
`;
if(process.argv.includes('--write'))await writeFile(file,text);
else assert.ok(await readFile(file,'utf8')===text,'Credits changed. Run node scripts/credits.mjs --write and review the result.');
console.log('Checked '+rows.length+' project credits and source directories.');

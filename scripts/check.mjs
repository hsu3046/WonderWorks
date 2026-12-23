// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {root,builds} from './link-tools.mjs';
for(const name of [...builds,'shared'].filter(name=>name!=='golden-temple')){const result=spawnSync(`${root}projects/fish/node_modules/.bin/tsc`,['--noEmit','-p',`projects/${name}/tsconfig.json`],{cwd:root,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}
const result=spawnSync(process.execPath,['--test',...['pond','lightning','skyglider'].flatMap(name=>readdirSync(`${root}projects/${name}/tests`).filter(f=>f.endsWith('.test.ts')).map(f=>`projects/${name}/tests/${f}`)),'projects/harbor/tests/environment.test.mjs','projects/november/koenji/walk.test.mjs','projects/afterglow/tests/time.test.mjs','projects/afterglow/tests/live.test.mjs','projects/november/abduction/flight.test.mjs','projects/november/last-train/timing.test.mjs','projects/november/whiteout/physics.test.mjs','projects/november/cd-collection/framing.test.mjs','projects/november/cd-collection/catalog.test.mjs','projects/november/cocoon/suspension.test.mjs','projects/november/commerce-globe/physics.test.mjs','projects/november/quarantine/crowd.test.mjs','projects/november/pendulum/resolution.test.mjs'],{cwd:root,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
const extraSuites=['shared/tests','chroma/tests','foliage/tests','jelly/citrus','jelly/melon','jelly/jelly-shared'];
const motion=spawnSync(process.execPath,['--test',...extraSuites.flatMap(folder=>
 readdirSync(root+'projects/'+folder).filter(f=>f.endsWith('.test.mjs')).map(f=>'projects/'+folder+'/'+f))],
 {cwd:root,stdio:'inherit'});
if(motion.status!==0)process.exit(motion.status||1);
const crawler=spawnSync(process.execPath,['--test',...readdirSync(`${root}projects/crawler/tests`).filter(f=>f.endsWith('.test.mjs')).map(f=>`projects/crawler/tests/${f}`)],{cwd:root,stdio:'inherit'});if(crawler.status!==0)process.exit(crawler.status||1);

const foil=spawnSync('npm',['run','test','--prefix','projects/foil'],{cwd:root,stdio:'inherit'});if(foil.status!==0)process.exit(foil.status||1);

const bloom=spawnSync('npm',['run','test','--prefix','projects/bloom'],{cwd:root,stdio:'inherit'});if(bloom.status!==0)process.exit(bloom.status||1);

const prism=spawnSync('npm',['run','test','--prefix','projects/prism'],{cwd:root,stdio:'inherit'});if(prism.status!==0)process.exit(prism.status||1);

const dearly=spawnSync('npm',['run','test','--prefix','projects/dearly'],{cwd:root,stdio:'inherit'});if(dearly.status!==0)process.exit(dearly.status||1);

const cassette=spawnSync('npm',['run','test','--prefix','projects/cassette'],{cwd:root,stdio:'inherit'});if(cassette.status!==0)process.exit(cassette.status||1);

const temple=spawnSync('npm',['test','--prefix','projects/golden-temple'],{cwd:root,stdio:'inherit'});if(temple.status!==0)process.exit(temple.status||1);

const origami=spawnSync('npm',['test','--prefix','projects/origami'],{cwd:root,stdio:'inherit'});if(origami.status!==0)process.exit(origami.status||1);

for(const name of ['watershed','canopy','christmas','lock-in-youth','aquarium','studio-8277']){
 const suite=spawnSync('npm',['test','--prefix','projects/'+name],{cwd:root,stdio:'inherit'});
 if(suite.status!==0)process.exit(suite.status||1);
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readdirSync} from 'node:fs';
import {root,builds} from './link-tools.mjs';
import {runAll} from './run-all.mjs';
const tests=(folder,ending='.test.mjs')=>readdirSync(`${root}projects/${folder}`).filter(file=>file.endsWith(ending)).map(file=>`projects/${folder}/${file}`);
const node=(name,files)=>[`${name} tests`,process.execPath,'--test',...files];

const types=[...builds,'shared'].filter(name=>name!=='golden-temple')
 .map(name=>[`${name} types`,`${root}projects/fish/node_modules/.bin/tsc`,'--noEmit','-p',`projects/${name}/tsconfig.json`]);
const suites=[
 ['skyline assets','npm','run','verify:assets','--prefix','projects/skyline'],
 ...['pond','lightning','skyglider'].map(name=>node(name,tests(`${name}/tests`,'.test.ts'))),
 node('paragliding',tests('paragliding/tests')),
 node('harbor',['projects/harbor/tests/environment.test.mjs']),
 node('afterglow',tests('afterglow/tests')),
 node('november',['koenji/walk','abduction/flight','last-train/timing','whiteout/physics','cd-collection/framing','cd-collection/catalog',
  'cocoon/suspension','shared/scores','commerce-globe/physics','commerce-globe/tricks','commerce-globe/challenge','commerce-globe/lines','commerce-globe/coast','quarantine/crowd','quarantine/aim','quarantine/foley','quarantine/chorus','quarantine/handling','quarantine/music','quarantine/waves','quarantine/ragdoll','quarantine/ward','quarantine/furniture','quarantine/ammo','quarantine/shells','quarantine/pause','pendulum/resolution'].map(name=>`projects/november/${name}.test.mjs`)),
 ...['shared','chroma','foliage','crawler'].map(name=>node(name,tests(`${name}/tests`))),
 node('jelly',['citrus','melon','jelly-shared'].flatMap(name=>tests(`jelly/${name}`))),
 ...['foil','bloom','prism','dearly','cassette','golden-temple','origami','watershed','canopy','christmas','aquarium','studio-8277','quarks-to-cosmos','soft-serve','moonlit-river','fog-mountain','bukchon-alley','motion-reel','marble-post','chromatography','world-tree','gacha-yokocho', 'plush-parlor', 'pisa', 'reefbreak','parallax','handcraft','chameleon','kuroshio','heel-walk','good-dog','small-hours','karst','labyrinth','formicarium','dinosaur-museum']
  .map(name=>[`${name} tests`,'npm','test','--prefix',`projects/${name}`]),
];
await runAll('Types and tests',[...types,...suites]);

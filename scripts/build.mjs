// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {spawnSync} from 'node:child_process';
import {root,builds} from './link-tools.mjs';
import {runAll} from './run-all.mjs';
function run(command,args){const result=spawnSync(command,args,{cwd:root,stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)throw Error(`${command} ${args.join(' ')} failed (${result.status})`);}
// Each work writes only its own dist folder, so works build side by side. The gallery collects them.
await runAll('Works',[
 ...builds.filter(name=>name!=='gallery').map(name=>[name,'npm','run','build','--prefix',`projects/${name}`,...(name==='jiwon-cafe'?['--','--mode','gallery']:[])]),
 ['kyoto','bash','projects/kyoto/web_build.sh'],
]);
run(process.execPath,['projects/kyoto/verify_web.mjs']);
run(process.execPath,['projects/gallery/scripts/prepare-works.mjs']);
run('npm',['run','build','--prefix','projects/gallery']);
run(process.execPath,['scripts/check-site.mjs']);

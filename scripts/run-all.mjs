// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {spawn} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {root} from './link-tools.mjs';

/**
 * Run commands that do not depend on each other at the same time. Each one's output is held
 * back and printed only if it fails, and every failure is reported, not just the first.
 */
export async function runAll(title,tasks,limit=Math.min(4,availableParallelism())){
 const queue=[...tasks],failed=[],started=performance.now();
 async function worker(){
  for(let task;(task=queue.shift());){
   const [name,command,...args]=task,from=performance.now();
   const {code,output}=await new Promise(resolve=>{
    const chunks=[],child=spawn(command,args,{cwd:root,env:{...process.env,FORCE_COLOR:'0'},stdio:['ignore','pipe','pipe']});
    child.stdout.on('data',data=>chunks.push(data));child.stderr.on('data',data=>chunks.push(data));
    child.on('error',error=>resolve({code:1,output:String(error)}));
    child.on('close',code=>resolve({code,output:Buffer.concat(chunks).toString()}));
   });
   const seconds=((performance.now()-from)/1000).toFixed(1)+'s';
   if(code===0){console.log(`✓ ${name} ${seconds}`);continue;}
   failed.push(name);console.error(`✗ ${name} ${seconds}\n${output.trim()}\n`);
  }
 }
 await Promise.all(Array.from({length:Math.max(1,limit)},worker));
 if(failed.length){console.error(`${title} failed: ${failed.join(', ')}`);process.exit(1);}
 console.log(`${title}: ${tasks.length} passed in ${((performance.now()-started)/1000).toFixed(0)}s`);
}

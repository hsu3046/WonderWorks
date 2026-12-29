// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Run the checks against an immutable view of the sources, on a free loopback port.
import {createServer} from 'vite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const cacheDir=await mkdtemp(join(tmpdir(),'ink-test-'));
const server=await createServer({cacheDir,server:{hmr:false,watch:null,host:'127.0.0.1'},logLevel:'warn'});
try{
  await server.listen(0);
  process.env.INK_ORIGIN='http://127.0.0.1:'+server.httpServer.address().port+'/';
  for(const suite of process.argv.length>2?process.argv.slice(2):['physics','paper','pen-paper','wash','edges','writing','dynamics','layers','spread','shimmer','interface','lettering','viewer']){
    if(!['physics','paper','pen-paper','wash','edges','writing','dynamics','layers','spread','shimmer','interface','lettering','viewer','atlas','film','expression','dilution','pooling','motion','proof','fallback'].includes(suite))throw Error('Unknown suite '+suite);
    await import('./'+suite+'.mjs');
  }
}finally{await server.close();await rm(cacheDir,{recursive:true,force:true})}

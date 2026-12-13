// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Run against the local gallery. Review the files before replacing the shipped probes.
import puppeteer from 'puppeteer-core';
import {findChrome} from './lib/chrome.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const out=process.argv[2]||'baked-probes';
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu','--mute-audio']});
try {
  const p=await browser.newPage();
  await p.goto('http://127.0.0.1:4175/experiments/golden-temple/index.html?liveprobes');
  await p.waitForFunction(()=>window.__READY,{timeout:120000});
  const data=await p.evaluate(()=>{
    const {renderer,modules}=window.__ctx;
    return ['hall','interior'].map(name=>{
      let probe;
      modules[name].object.traverse(o=>{probe??=o.material?.envMap?.renderTarget});
      if(!probe||probe.width!==384||probe.height!==512)throw Error('Missing probe for '+name);
      const pixels=new Uint16Array(probe.width*probe.height*4);
      renderer.readRenderTargetPixels(probe,0,0,probe.width,probe.height,pixels);
      const bytes=new Uint8Array(pixels.buffer);
      let encoded='';
      for(let i=0;i<bytes.length;i+=24576)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
      return [name,encoded];
    });
  });
  for(const [name,encoded] of data){
    const bytes=Buffer.from(encoded,'base64');
    assert.ok(bytes.some(Boolean),'Empty environment for '+name);
    await writeFile(join(out,name+'.bin.gz'),gzipSync(bytes,{level:9}),{flag:'wx'});
  }
} finally {await browser.close()}

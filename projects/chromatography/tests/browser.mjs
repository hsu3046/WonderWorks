// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Dev-only browser harness. Uses the collection's already installed dependencies.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const repo=new URL('../../../projects/golden-temple/',import.meta.url);
const helper=new URL('tools/lib/chrome.mjs',repo);
const installed=existsSync(helper);
const require=createRequire(installed?new URL('package.json',repo):import.meta.url);
const executablePath=process.env.CHROME||(installed?(await import(helper)).findChrome():undefined);
if(!executablePath)throw Error('Set CHROME to the local Chrome executable for browser tests.');
const {default:puppeteer}=await import(process.env.INK_PUPPETEER||require.resolve('puppeteer-core'));
// Static test server runs omit the development socket and ignore file events.
export const base=process.env.INK_ORIGIN||'http://127.0.0.1:'+(Number(process.argv[2])||4317)+'/';
export const sleep=ms=>new Promise(done=>setTimeout(done,ms));
export async function test(action,flags=[]){
  const browser=await puppeteer.launch({executablePath,args:['--enable-gpu','--mute-audio','--disable-background-networking',...flags]});
  try{
    const page=await browser.newPage();
    if(process.env.INK_ARTIFACT)await page.setOfflineMode(true);
    const errors=[];
    if(process.env.INK_TRACE){
      page.on('framenavigated',frame=>console.log('navigation',frame.url()));
      page.on('console',e=>console.log('log',e.text().slice(0,190)));
      page.on('requestfailed',req=>console.log('failed',req.url(),req.failure()?.errorText));
      page.on('error',e=>console.log('crash',e.message));
    }
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,90))});
    await page.setViewport({width:1200,height:900});
    await action(page,browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}

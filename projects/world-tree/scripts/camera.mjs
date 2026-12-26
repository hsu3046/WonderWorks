// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The authoring scripts use the Chrome installation and the existing gallery toolchain.
import {createRequire} from 'node:module';
import {findChrome} from '../../../projects/golden-temple/tools/lib/chrome.mjs';
const local=createRequire(new URL('../../../projects/golden-temple/package.json',import.meta.url));
export async function browser() {
  const {default:chrome}=await import(local.resolve('puppeteer-core'));
  return chrome.launch({executablePath:findChrome(),headless:true,
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update']});
}
export function monitor(page){
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,152))});
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,610))});
  return errors;
}

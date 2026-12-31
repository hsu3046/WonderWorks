// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Use the collection's existing browser toolchain for local QA and filming.
import {createRequire} from 'node:module';
import {findChrome,gpuArgs} from '../../../projects/golden-temple/tools/lib/chrome.mjs';

const require=createRequire(new URL('../../../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));

export function launch(){
  const extra=[];
  if(process.env.CHROME_NO_SANDBOX==='1')extra.push('--no-sandbox');
  if(process.env.ANGLE==='swiftshader')extra.push('--enable-unsafe-swiftshader');
  return puppeteer.launch({
    headless:true,executablePath:findChrome(),
    args:[...gpuArgs(),...extra,'--disable-dev-shm-usage','--window-size=1440,900'],
  });
}

export async function ready(page,url){
  await page.goto(url,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>document.body.dataset.ready||!document.querySelector('#fallback').hidden,{timeout:120000});
  const failure=await page.evaluate(()=>document.body.dataset.ready?'':document.querySelector('#errorText').textContent);
  if(failure)throw Error(failure);
}

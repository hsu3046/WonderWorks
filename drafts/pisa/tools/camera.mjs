// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const shared=resolve('../../projects/golden-temple')
const kit=resolve(process.env.PISA_CAPTURE_KIT??(existsSync(resolve(shared,'node_modules/puppeteer-core'))?shared:'.'))
const require=createRequire(pathToFileURL(resolve(kit,'package.json')))
const finder=resolve(kit,'tools/lib/chrome.mjs')
const chrome=process.env.CHROME_PATH||(existsSync(finder)?(await import(pathToFileURL(finder))).findChrome():undefined)
if(!chrome)throw Error('Set CHROME_PATH to the Chrome executable to run optional browser checks.')
let module
try{module=require.resolve('puppeteer-core')}
catch(err){throw new Error('Set PISA_CAPTURE_KIT to a directory with puppeteer-core to run optional browser checks.',{cause:err})}
const {default:puppeteer}=await import(pathToFileURL(module))
export const launch=(args=[])=>puppeteer.launch({executablePath:chrome,args:['--enable-gpu','--mute-audio','--disable-background-networking',...args]})

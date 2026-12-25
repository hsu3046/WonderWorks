// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Run against a local production preview. No external pages or uploads.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';

const require = createRequire(new URL('../projects/golden-temple/package.json', import.meta.url));
const {default: puppeteer} = await import(require.resolve('puppeteer-core'));
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 4175);
const output = process.env.WW_SCREENSHOTS;
if (output) await mkdir(output, {recursive:true});
const browser = await puppeteer.launch({executablePath:findChrome(), args:['--enable-gpu','--mute-audio']});
const issues = [];
let checked = 0;
try {
  for (const {path} of projects.flatMap(project => project.variants)) {
    const name = path.split('/').at(-2);
    const film = ['abduction','last-train','canopy'].includes(name);
    const idle = film || ['cocoon','membrane','whiteout','cd-collection'].includes(name);
    const settings = {aquarium:'#tabs button:nth-child(5)', prism:'[data-zone="art"]', chroma:'[data-mode="columns"]'};
    // These sliders stay on the picture, so they are tried with the panel closed.
    const outside = {'bukchon-alley':'#time'};
    if (!idle && !(name in settings) && !(name in outside) && !['ocean','harbor','pond','citrus','melon','foliage','lightning','crawler','foil','cassette','origami','moonlit-river','fog-mountain'].includes(name)) continue;
    const page = await browser.newPage();
    page.on('pageerror', error => issues.push([name,error.message]));
    try {
      await page.setViewport({width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true});
      if (idle) await page.evaluateOnNewDocument(() => {
        window.draws = 0;
        const proto = WebGL2RenderingContext.prototype;
        for (const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
          const draw = proto[key];
          proto[key] = function(...args) { window.draws++; return draw.apply(this,args); };
        }
      });
      await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => !document.querySelector('#loading:not([hidden]):not(.hidden)') &&
        (!document.querySelector('#chrome') || document.body.dataset.state === 'ready'), {timeout:60000});
      if (name==='ocean' && await page.$('[data-ww-mode=recording] video')) {
        console.log('ocean recording active, live sliders unavailable on this device');
        continue;
      }
      if (idle) {
        const press = async label => page.evaluate(text => [...document.querySelectorAll('button')]
          .find(button => button.textContent === text)?.click(), label);
        if (name === 'whiteout') await page.click('#ww-game-start');
        if (film) {
          await page.waitForSelector('#ww-player >>> .toggle');
          const start=await page.$('#ww-player >>> .start');
          if(await start.isVisible()) await start.click();
          await page.waitForSelector('#ww-player >>> .toggle[aria-label="Pause"]',{visible:true,timeout:5000});
          await page.click('#ww-player >>> .toggle');
          await page.waitForSelector('#ww-player >>> .toggle[aria-label="Play"]',{timeout:5000});
        } else if (name !== 'cd-collection') await press('Pause');
        const count = await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const start = window.draws;
          await new Promise(resolve => setTimeout(resolve,500));
          return [start, window.draws-start];
        });
        assert.ok(count[0]>0 && count[1]===0, 'Expected an initial frame and no further draws while idle');
        if (film) {
          const playhead = () => page.$eval('#ww-player >>> input', el => el.value);
          const time = await playhead();
          await page.mouse.move(160,411);
          await page.mouse.down();
          await page.mouse.move(270,365,{steps:4});
          await page.mouse.up();
          await page.waitForFunction(n => window.draws > n, {timeout:5000},count[0]);
          assert.equal(await playhead(),time,'Looking around should preserve the paused frame');
          await page.keyboard.press('r');
        } else {
          if (name === 'cd-collection') await page.keyboard.press('Enter');
          else await press(name === 'whiteout' ? 'Resume' : 'Play');
          await page.waitForFunction(n => window.draws > n, {timeout:5000},count[0]);
          console.log(name,'idle and resume OK');
          continue;
        }
      }
      if (name==='aquarium') await page.waitForSelector('#tank-controls:not([hidden])',{timeout:60000});
      if (!film && !(name in outside)) {
        await page.click('#ww-open');
        await page.waitForSelector('#ww-guide[open]');
        if (settings[name]) await page.click(settings[name]);
      }
      // Exercise the public controls, including the shared player's shadow DOM.
      const inputs = await page.$$(film?'#ww-player >>> input[type=range]':outside[name]??'#ww-guide input[type=range]');
      assert.ok(inputs.length,'No sliders');
      for(const input of inputs) {
        const info = await input.evaluate(e => {
          e.scrollIntoView({block:'center',behavior:'instant'});
          e.focus({preventScroll:true});
          return {id:e.id||e.ariaLabel, label:e.labels.length||e.ariaLabel||e.getAttribute('aria-labelledby'),
            w:e.clientWidth,h:e.clientHeight, value:e.valueAsNumber, max:Number(e.max),enabled:!e.disabled};
        });
        assert.ok(info.label && info.w>0 && info.h>=(film?32:36) && info.enabled,JSON.stringify(info));
        await page.keyboard.press(info.value===info.max?'ArrowLeft':'ArrowRight');
        assert.notEqual(await input.evaluate(e=>e.valueAsNumber), info.value, info.id+' did not respond to arrow key');
        checked++;
      }
      // Exercise the native touch path after keyboard focus, away from a thumb.
      const first = inputs[0];
      await first.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const box = await first.boundingBox();
      const before = await first.evaluate(e=>e.valueAsNumber);
      const fraction = await first.evaluate(e=>(e.valueAsNumber-Number(e.min))/(Number(e.max)-Number(e.min)));
      await page.touchscreen.tap(box.x+box.width*(fraction > .5 ? .25 : .75),box.y+box.height/2);
      assert.notEqual(await first.evaluate(e=>e.valueAsNumber),before,name+' did not respond to touch');
      // The line between the picture and the calculation follows a finger.
      if(['moonlit-river','fog-mountain'].includes(name)) {
        await page.evaluate(()=>document.querySelector('[data-chart]').click());
        const grip=await page.waitForSelector('.reveal-line button',{visible:true,timeout:5000});
        const share=()=>grip.evaluate(e=>Number(e.getAttribute('aria-valuenow')));
        const start=await share(), at=await grip.boundingBox(), x=at.x+at.width/2, y=at.y+at.height/2;
        assert.ok(at.width>=44 && at.height>=44,'The grip is too small');
        await page.touchscreen.touchStart(x,y);
        await page.touchscreen.touchMove(x-80,y);
        await page.touchscreen.touchEnd();
        assert.ok(await share()<start-15,name+' did not move the line');
      }
      if(film){
        const pausedDraws=await page.evaluate(()=>window.draws);
        await page.click('#ww-player >>> .toggle[aria-label="Play"]');
        await page.waitForFunction(n=>window.draws>n, {timeout:5000},pausedDraws);
      }
      if(output) await page.screenshot({path:output+'/'+name+'.jpg'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page overflow');
      console.log(name,inputs.length,'sliders OK');
    } catch(error) { issues.push([name,error.message]); }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
console.log('Checked',checked,'sliders');
assert.deepEqual(issues,[]);

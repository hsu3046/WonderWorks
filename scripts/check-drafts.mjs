// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Change each studio in a real browser, reload it and expect the same work back.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findChrome} from '../projects/golden-temple/tools/lib/chrome.mjs';
import {projects} from '../projects/gallery/src/catalog.ts';
const require=createRequire(new URL('../projects/golden-temple/package.json',import.meta.url));
const {default:puppeteer}=await import(require.resolve('puppeteer-core'));
const base='http://127.0.0.1:'+(Number(process.argv[2])||4175);
const photo=new URL('../projects/prism/public/art/cards/vespera.jpg',import.meta.url).pathname;
const press=(page,...selectors)=>page.evaluate(list=>{for(const s of list)document.querySelector(s).click();},selectors);
const type=(page,selector,value)=>page.$eval(selector,(field,text)=>{field.value=text;field.dispatchEvent(new Event('input',{bubbles:true}));},value);
const upload=async(page,selector)=>(await page.$(selector)).uploadFile(photo);
const settled=(page,test)=>page.waitForFunction(test,{timeout:30000});

const studios={
  foil:{
    ready:page=>settled(page,()=>document.querySelector('#loading').hidden),
    async change(page){
      await upload(page,'input[type=file]');
      await settled(page,()=>/picture is ready/i.test(document.querySelector('#status').textContent));
      await type(page,'#letter','안녕, 반짝이는 하루 🌸');await type(page,'#gloss','31');
    },
    read:()=>[document.querySelector('#letter').value,document.querySelector('#gloss').value],
    discard:page=>press(page,'#sample'),
    pictures:true,shared:'card=broken',
  },
  bloom:{
    ready:page=>settled(page,()=>document.querySelector('#scene canvas, canvas')),
    change:page=>page.evaluate(()=>{for(const id of ['templates','palettes'])document.getElementById(id).querySelectorAll('button')[2].click();document.querySelector('#wind').click();}),
    read:()=>[...document.querySelectorAll('#templates button,#palettes button')].map(b=>b.getAttribute('aria-pressed')).concat(document.querySelector('#wind').checked),
    shared:'garden=broken',
  },
  prism:{
    ready:page=>settled(page,()=>document.querySelector('#loading').hidden),
    async change(page){
      await type(page,'#glare','81');await press(page,'#finishes button:nth-child(4)');await upload(page,'#file');
      await settled(page,()=>document.querySelector('#source').textContent==='vespera.jpg');
    },
    discard:page=>press(page,'#sample'),
    read:()=>[document.querySelector('#glare').value,document.querySelector('#finish-label').textContent,document.querySelector('#source').textContent],
    pictures:true,
  },
  cassette:{
    ready:page=>settled(page,()=>document.querySelector('#loading').hidden),
    async change(page){await press(page,'#shells button:nth-child(3)');await type(page,'#holo','20');await type(page,'#title','밤 산책');},
    read:()=>[document.querySelector('#shell-name').textContent,document.querySelector('#holo').value,document.querySelector('#holo-value').textContent,document.querySelector('#title').value],
  },
  origami:{
    ready:page=>settled(page,()=>document.querySelector('#stage').dataset.ready==='true'),
    async change(page){await press(page,'[data-color="#304d65"]','#patterns [data-value=seigaiha]');await type(page,'#progress','1000');},
    read:()=>[document.querySelector('#color-name').textContent,document.querySelector('#patterns [aria-pressed=true]').dataset.value,document.querySelector('#progress').value,document.querySelector('#stage').classList.contains('flying')],
  },
  dearly:{
    ready:page=>settled(page,()=>document.querySelector('#stamp-book button')),
    async change(page){
      await type(page,'#to','할머니');await type(page,'#message','보고 싶어요');await press(page,'[data-paper=rose]','[data-stamp=moon]');
      await page.focus('#envelope');await page.keyboard.press('Enter');
    },
    read:()=>[document.querySelector('#to').value,document.querySelector('#message').value,document.querySelector('#preview-to').textContent,document.querySelector('#envelope').className,document.querySelector('#attached-stamp').hidden],
  },
};
const kept=page=>page.evaluate(()=>document.documentElement.hasAttribute('data-ww-draft'));
const stored=page=>page.evaluate(()=>localStorage.getItem(`wonderworks.${document.body.dataset.wwWork}.draft.v1`));
const pictures=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('wonderworks.drafts',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('pictures');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{const all=open.result.transaction('pictures').objectStore('pictures').getAll();all.onsuccess=()=>{open.result.close();resolve(all.result.map(p=>p.id+' '+p.blob.size));};};
}));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

const browser=await puppeteer.launch({executablePath:findChrome(),args:['--enable-gpu']});
const failures=[];
async function check(id){
  const studio=studios[id],{path}=projects.flatMap(p=>p.variants).find(v=>v.id===id);
  const context=await browser.createBrowserContext(),page=await context.newPage();
  page.on('pageerror',error=>failures.push([id,error.message]));
  page.on('dialog',dialog=>dialog.accept());
  try{
    await page.goto(base+path,{waitUntil:'load'});await studio.ready(page);await pause(600);
    assert.equal(await stored(page),null,'Opening a studio saves nothing');
    assert.equal(await kept(page),false);
    const untouched=await page.evaluate(studio.read);
    await studio.change(page);const made=await page.evaluate(studio.read);
    assert.notDeepEqual(made,untouched);
    if(studio.pictures)await pause(700);
    // Leaving before the timer fires still saves the last change.
    await page.reload({waitUntil:'load'});await studio.ready(page);
    await page.waitForFunction(()=>/^Welcome back/.test(document.querySelector('#status').textContent),{timeout:9000});
    if(id==='origami')await pause(2200);
    assert.deepEqual(await page.evaluate(studio.read),made,'The work returns after a reload');
    if(studio.pictures)assert.equal((await pictures(page)).length,1);
    if(process.env.WW_SCREENSHOTS)await page.screenshot({path:`${process.env.WW_SCREENSHOTS}/draft-${id}.png`});
    // Someone else's link and the gallery preview share this browser's storage.
    for(const visit of [studio.shared&&'#'+studio.shared,studio.pictures&&'?preview'].filter(Boolean)){
      const before=await stored(page),picture=await pictures(page),visitor=await context.newPage();
      await visitor.goto(base+path+visit,{waitUntil:'load'});await studio.ready(visitor);
      for(const change of [studio.change,studio.discard].filter(Boolean)){
        await change(visitor);await pause(700);
        assert.ok(await stored(page)===before,`${visit} leaves the work alone`);
        assert.deepEqual(await pictures(page),picture,`${visit} leaves its picture alone`);
      }
      await visitor.close();
    }
    await page.evaluate(()=>document.querySelector('#ww-open').click());
    await page.waitForSelector('#ww-start-over',{visible:true,timeout:3000});
    await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.click('#ww-start-over')]);
    await studio.ready(page);await pause(600);
    assert.equal(await stored(page),null);assert.equal(await kept(page),false);
    assert.deepEqual(await page.evaluate(studio.read),untouched,'Start over returns to a new work');
    if(studio.pictures)assert.deepEqual(await pictures(page),[]);
    if(id==='dearly'){
      await studio.change(page);await page.$eval('#letter-form',form=>form.requestSubmit());
      await page.reload({waitUntil:'load'});await studio.ready(page);
      assert.deepEqual(await page.evaluate(studio.read),untouched,'A sealed letter does not come back to the desk');
      assert.equal(await page.$eval('#letter-count',count=>count.textContent),'1');
    }
  }catch(error){failures.push([id,error.message]);}
  await context.close();
}
try{await Promise.all(Object.keys(studios).filter(id=>process.argv.length<4||process.argv.slice(3).includes(id)).map(check));}finally{await browser.close();}
if(failures.length){console.error(failures);process.exit(1);}
console.log('Unfinished work survives a reload in '+(process.argv.length<4?'every studio':process.argv.slice(3).join(', '))+'.');

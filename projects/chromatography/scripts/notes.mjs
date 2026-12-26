// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// A local, printable companion. All embedded images come from Press.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {inks,papers,reviewURL} from '../src/catalog.ts';
import {writingSamples} from '../src/writing.ts';
import {describe,flakeName,shade,sheen,copyNote} from '../src/inkLabels.ts';
const root=resolve(import.meta.dirname,'..');
const data=(file,type='jpeg')=>'data:image/'+type+';base64,'+readFileSync(join(root,file)).toString('base64');
const esc=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const slug=(key,title)=>`<a href="${reviewURL(key)}" target="_blank" rel="noreferrer noopener">${esc(title)} ↗</a>`;
const src=readFileSync(join(root,'docs/INK.md'),'utf8').trim().split('\n## ');
const inline=s=>esc(s).replaceAll(/\[([^\]]+)\]\((https:\/\/[^)]+)\)/g,(_,title,href)=>`<a target="_blank" rel="noopener noreferrer" href="${href}">${title}</a>`)
  .replaceAll(/\[([^\]]+)\]\(\.\.\/[^)]+\)/g,(_,label)=>label)
  .replaceAll(/\*\*([^*]+)\*\*/g,(_,t)=>'<strong>'+t+'</strong>')
  .replaceAll(/\x60([^\x60]+)\x60/g,(_,t)=>'<code>'+t+'</code>');
const paras=n=>src[n].split('\n').slice(1).filter(l=>l&&!l.startsWith('|')&&!l.startsWith('!')&&!l.startsWith('©')).map(l=>'<p>'+inline(l.replace(/^- /,''))+'</p>');
const table=n=>{
  const rows=src[n].split('\n').filter(l=>l.startsWith('|')&&!l.includes('---')&&!l.includes('![')).map(l=>l.split('|').slice(1,-1).map(s=>inline(s.trim())));
  if(n===3)rows.pop();
  const tr=(row,tag)=>'<tr>'+row.map(cell=>'<'+tag+'>'+cell+'</'+tag+'>').join('')+'</tr>';
  return `<div class="scroll"><table><thead>${tr(rows[0],'th')}</thead><tbody>${rows.slice(1).map(r=>tr(r,'td')).join('')}</tbody></table></div>`;
};
const stocks=['Tomoe','Midori','Leuchtturm','Rhodia','Step','Office'];
const observations=[
  'Strong red sheen on a thin, smooth sheet.',
  'The cream surface brings out both shading and shimmer.',
  'More texture under the nib and a little sheen at the edge.',
  'Fine writing stays crisp with little red sheen.',
  'A copy paper that shows sheen with little feathering.',
  'Fine lines feather between small flecks of gold.'
];
function figure(name,title,note=''){
  return `<figure><button class="plate" type="button" aria-label="Enlarge ${esc(title.replace(/<[^>]*>/g,''))}"><img loading="lazy" width="1200" height="900" alt="${esc(title.replace(/<[^>]*>/g,''))}" src="${data('docs/plates/'+name+'.jpg')}"></button><figcaption>${title}<small>${note}</small></figcaption></figure>`;
}
function card(ink,k){
  const links=writingSamples(ink.id).map(([title,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`).join(' · ');
  const row=Math.floor(k/6),col=k%6;
  const mica=ink.mica?flakeName[ink.mica[0]]+' shimmer':'';
  const properties=[describe[ink.kind],ink.split?'Colour separation':'',mica].filter(Boolean).join(' · ');
  const show=[['Flow',describe[ink.flow]],['Drying time',(ink.dryNote??ink.dry)+' s'],['Shading',shade[ink.shade]],['Sheen',sheen[ink.sheen?.[0]??0]],['Water resistance',describe[ink.resistance]+(ink.id==='fire'?' (est.)':'')]];
  return `<article data-index="${esc(ink.ko)}"><div class="swatch" style="background-position:${col*20}% ${row*100/6}%"></div>
    <div class="maker">${String(k+1).padStart(2,'0')} · ${esc(ink.maker)}</div>
    <h3>${slug(ink.review,ink.name)}</h3><div class="props">${properties}</div>
    <dl>${show.map(([key,v])=>`<dt>${key}</dt><dd>${v}</dd>`).join('')}</dl><small>${esc(copyNote(ink))}${links?' '+links:''}</small></article>`;
}
const h=(n,id,title)=>`<h2 id="${id}"><i>${n}</i> ${title}</h2>`;
const html=String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ink Flow Simulator · Ink and paper studies</title><link rel="icon" href="data:,">
<style>
:root{--ink:#1a302e;--pine:#0e5a59;--rule:#cecfc4;--paper:#f8f7f1;--copper:#a54b2e;--serif:Baskerville,Georgia,serif;color:var(--ink);background:var(--paper);font:16px/1.86 'Avenir Next','Helvetica Neue',system-ui,sans-serif;word-break:normal;overflow-wrap:anywhere}
*{box-sizing:border-box}body{margin:0 auto;padding:0 clamp(18px,5vw,84px);max-width:1440px}a{color:var(--pine);text-underline-offset:.26em;text-decoration-thickness:1px}a:hover{color:var(--copper)}
header,footer,nav,.controls{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
header,footer{padding:22px 0;border-bottom:1px solid var(--rule);font:italic 25px var(--serif)}header span:last-child,footer span:last-child{font:600 11px sans-serif;letter-spacing:.16em}
nav{gap:15px 27px;justify-content:start;font-size:13px;font-weight:600;padding:17px 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}nav a,h3 a,footer a{text-decoration:none}
.hero{display:grid;grid-template-columns:.78fr 1.22fr;gap:clamp(20px,3.5vw,58px);align-items:center;padding:4vw 0 3vw}.hero img{width:100%;box-shadow:1px 4px 15px #33280a19}
h1,h2,h3,p,figure,dl{margin:0}h1{font-weight:620;font-size:clamp(33px,4.2vw,59px);line-height:1.18;letter-spacing:-.05em;margin:17px 0 23px}h2{font-size:clamp(25px,3vw,37px);font-weight:600;letter-spacing:-.045em;line-height:1.28;margin:66px 0 22px;scroll-margin:20px}h2 i{font:italic 1.13em var(--serif);color:var(--copper);margin-right:12px}
.k,.maker{color:#697164;font:600 11px/1.4 sans-serif;text-transform:uppercase;letter-spacing:.12em}p{margin-bottom:1em;max-width:80ch}strong{font-weight:650}section{padding-bottom:8px}.muted{color:#5b695f;font-size:14px;max-width:86ch}
.grid,.index{display:grid;gap:28px 20px;grid-template-columns:repeat(3,minmax(0,1fr));margin:28px 0}.grid.pair{grid-template-columns:1fr 1fr}.plate{border:0;background:none;padding:0;display:block;width:100%;cursor:zoom-in}.plate img{width:100%;height:auto;display:block;box-shadow:0 1px 7px #2b1f0b12}
figcaption{font-weight:600;margin-top:11px;line-height:1.45}small{display:block;font-weight:400;color:#59645e;font-size:14px;margin-top:5px}table{width:100%;border-collapse:collapse;font-size:14px;white-space:nowrap;text-align:right}th,td{border-bottom:1px solid var(--rule);padding:10px 12px;font-variant-numeric:tabular-nums}th{background:#e5ebe3;font-weight:600}th:first-child,td:first-child{text-align:left}.scroll{overflow-x:auto;margin:18px 0;max-width:100%}summary{cursor:pointer;color:var(--pine);font-weight:600}
.index{grid-template-columns:repeat(4,minmax(0,1fr));gap:40px 26px}.swatch{width:100%;aspect-ratio:2.4;background-image:url(${data('public/inks.webp','webp')});background-size:600% 700%;box-shadow:0 1px 6px #30210912;margin-bottom:16px}.maker{letter-spacing:.09em;color:#5e675e}
h3{font:italic 25px/1.15 var(--serif);letter-spacing:-.02em;margin:6px 0}h3 a{color:var(--ink)}h3 a:hover{text-decoration:underline}
.props{color:var(--copper);font-size:13px}
dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.04fr);gap:0 8px;margin:10px 0;font-size:13px;line-height:1.65;border-top:1px solid var(--rule);padding-top:9px}
dt{color:#626c63}dd{text-align:right;margin:0;font-weight:550}input{background:transparent;border:0;border-bottom:1px solid #829289;width:min(340px,80vw);padding:7px 0;font:inherit;font-size:16px;color:inherit}
code{font-size:.94em;overflow-wrap:anywhere}.controls{margin:28px 0 16px}.controls span{font-size:14px}.controls[hidden],[hidden]{display:none!important}
footer{border-top:1px solid var(--rule);border-bottom:0;margin-top:60px;padding-bottom:40px;font-size:20px}
dialog{background:#fffefb;color:var(--ink);border:0;max-width:95vw;max-height:94dvh;padding:8px}dialog::backdrop{background:#1c2a28ad}dialog img{display:block;max-width:90vw;max-height:80dvh}dialog button{display:block;margin:4px 0 4px auto;color:#173530;background:none;font:inherit;border:0;cursor:pointer}
@media(max-width:970px){.index{grid-template-columns:repeat(3,minmax(0,1fr))}.grid{grid-template-columns:1fr 1fr}.hero{grid-template-columns:1fr 1fr}}
@media(max-width:700px){:root{font-size:15px}header,footer{font-size:20px}header span:last-child,footer span:last-child{letter-spacing:.07em;font-size:10px}.hero{padding:32px 0 25px;display:flex;flex-direction:column;align-items:start;gap:4px}.hero p{margin-bottom:12px}.hero h1{margin:12px 0 15px}nav{gap:9px 17px;line-height:1.55}h2{margin:42px 0 15px}.grid,.grid.pair{grid-template-columns:1fr}.index{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 15px}h3{font-size:21px}.maker{font-size:10px}.props{font-size:12px}dl{font-size:12px}th,td{padding:7px 10px}.swatch{margin-bottom:10px}}
@media(max-width:374px){.index{grid-template-columns:1fr}.index dl{font-size:14px}.swatch{aspect-ratio:2.4}}
@media print{body{max-width:none;padding:0}.index{grid-template-columns:repeat(3,minmax(0,1fr))}article,figure,table{break-inside:avoid}.controls,nav,dialog{display:none}*{print-color-adjust:exact}}
</style></head>
<body><header id="top"><span>Ink Flow Simulator</span><span>AIB · FIELD NOTES</span></header>
<div class="hero"><div><div class="k">42 inks &nbsp; / &nbsp; 6 papers</div><h1>As the ink dries</h1>
<p>What makes the edge of a teal stroke glow red while the specks inside flash gold? Follow one ink across six papers, then watch two dyes meet on a wet sheet.</p>
<p class="muted">These studies draw on Kelli McCown’s <a href="https://mountainofink.com/">Mountain of Ink</a> reviews and DrawME’s watercolour model. All images were made in Chromatography.</p></div>
<img src="${data('public/poster.jpg')}" alt="Tide, a study of teal and copper ink"></div>
<nav><a href="#paper">01 Paper</a><a href="#wet">02 Wet ink</a><a href="#blend">03 Mixing</a><a href="#index">04 Ink library</a><a href="#model">05 Model and tests</a></nav>
<section>${h('01','paper','One ink on six papers')}
<p>Every sheet carries the same brush marks and drops of ${slug('jherbin-1670-emerald-of-chivor','J. Herbin Emerald of Chivor')}. The five lines of writing use EF, F, M, B and Flex from top to bottom. Select a paper name to read its review.</p>
<div class="grid">${stocks.map((name,i)=>figure(name,slug(papers[i].review,papers[i].name+' · '+papers[i].label),observations[i])).join('')}</div>
${paras(3)[0]}${paras(3)[1]}
<div class="grid pair">${figure('TomoeBack','Tomoe River · Back','A faint outline shows through the thin sheet.')}${figure('OfficeBack','Wow Office Works · Back','Dark colour penetrates the absorbent fibres.')}</div>
<div class="grid pair">${figure('Paper-and-ink','Six papers under the same light','Emerald of Chivor, Manyo Haha and Kon-peki. Select the image for a closer look.')}<div>${paras(3)[2]}${paras(3)[5]}</div></div>
<div class="grid pair">${figure('Writing-on-paper','Writing on three papers','Compare the front and back of each line. Enlarge the image to see the individual marks.')}<div>${paras(3)[6]}${paras(3)[7]}</div></div>
<details><summary>Compare the six paper settings</summary>${table(3)}${paras(3)[3]}</details></section>
<section>${h('02','wet','What changes with water and light?')}
<div class="grid pair">${figure('Sailor',slug('sailor-haha','Sailor Manyo Haha'),'Green appears along a wash of pale blue and violet.')}${figure('Dyes','Emerald of Chivor × Yama-budo','The two colours meet on a sheet already damp with water.')}</div>
${paras(2).slice(1,4).join('')}
<div class="grid pair">${figure('Ink-expression','Kon-peki · Five nib widths','From EF to Flex, followed by three swatches with silver shimmer.')}<div><h3>One slider, five marks</h3><p>Choose <strong>Fountain pen</strong> and move the <strong>Width</strong> slider. The highlighted mark follows the width. You can also tap EF, F, M, B or Flex to land on that exact setting.</p><p>A nib lays down less water than a brush, giving the line a softer rim. The handwriting follows one pressure trace. The loops use mouse speed and direction. Look for the contrast between a slow downstroke and a light upstroke at Flex.</p><p>The bottom row compares one, two and four passes. Extra ink stays wet longer. Enlarge the image to see individual silver flakes.</p></div></div>
<div class="grid pair">${figure('Ink-pooling','Kon-peki · A pause in the stroke','Compare a single sweep, a two-second pause and six marks held for different lengths of time.')}<div><h3>Hold, then drag</h3><p>Use an 86 px brush, 61% ink load and 21% water. Hold the mouse button down and pause halfway for two seconds. When you move again, the brush draws a dark trail from the pool. Lift the brush to stop the supply. The colour keeps moving inside the stroke.</p>${paras(2)[4]}</div></div>
<div class="grid pair">${figure('Kiwa-guro','Kiwa-guro · One continuous stroke','112 px brush, 74% ink load and 10% water, shown dry.')}<div><h3>Where the brush rests</h3><p>The mouse paused 22 times for about 0.34 seconds each without releasing the button. Follow the width and direction of each dark patch. The brush draws wet ink forward and leaves the bound black pigment behind.</p>${paras(2)[5]}</div></div>
<div class="grid pair">${figure('Ink-timing','The same wet edge at three speeds','Each crop shows the same fibres. Widths describe the whole stroke.')}<div><h3>How far does the edge travel?</h3><p>Four wet passes make a stroke 85.85 px wide. After half a second it has widened by just 0.02 px on <strong>Normal</strong>, 2.42 px on <strong>Fast dry</strong> and 0.45 px on <strong>Instant dry</strong>.</p><p>On Normal, the margin takes about four seconds to settle in this example. Instant dry stops the spread just after lift. Colour can keep developing after the edge stops moving.</p></div></div>
<div class="grid pair">${figure('Ink-motion','Kon-peki · After 2.3 seconds','Normal, Fast dry and Instant dry from top to bottom. The second drop is in flight.')}<div><h3>When the rim turns indigo</h3><p>Normal gives the colour time to emerge. Fast dry speeds up the transition. Instant dry fixes wet ink in place immediately. New strokes dry about an eighth of a second after you lift.</p><p>A drop falls from the same height and at the same speed on every setting. Hold and move the dropper to choose where the next drop lands.</p></div></div>
<div class="grid pair">${figure('Ink-drops','Five drops of the same size','Fast dry, shown 0.16, 2 and 10 seconds after landing.')}<div><h3>Three kinds of change</h3><p>In the second column, the pale blue edge of Manyo Haha turns green. In the third, Apache Sunset develops a red rim.</p><p>In the last column, gold flakes are present in Emerald of Chivor from the start. The copper sheen takes time to appear.</p></div></div>
<div class="grid pair">${figure('Water-ratios','Kon-peki · Four water ratios','The same brush and dropper at each dilution. Select the image to enlarge it.')}<div><h3>Where water meets the paper</h3><p>A wetter stroke wicks a little further at first. Colour keeps mixing inside the line and the paper stays wet longer. Look at the palest stroke. The paper darkens as light catches water between the fibres. The gloss fades first.</p><p>See the <a href="#model">measurements</a> for a comparison of wet areas after identical strokes.</p></div></div></section>
<section>${h('03','blend','Three ways to mix a lilac')}
<div class="grid pair">${figure('Lilacs','Dark Lilac 2016 and three recipes','From the left, the reference ink, 3 ∶ 1, 2 ∶ 1 and 6 ∶ 2 ∶ 1.')}<div>${paras(4)[0]}<p>Raising the proportion of navy Shin-kai in the grape-coloured Yama-budo deepens the violet. In the third recipe, just one part in nine of teal Fire &amp; Ice produces a stronger blue cast. The studio adjusts these particular mixes to follow that shift.</p>
<p>Open <strong>Mix → Recipes</strong>, choose a recipe and select <strong>Compare mixes</strong>. Compare the premix with layers painted while wet and layers separated by drying.</p></div></div>
${table(4)}${paras(4).slice(1).join('')}</section>
<section>${h('04','index','Ink library')}
<p>Choose any name to open its review. Each swatch and drop uses the bottled ink on Tomoe River. In the live studio, Shimmer starts on Auto. Choose As bottled to match these samples. The drying times refer to the pen and paper used in the reviews. Lighting, pressure and paper all affect colour.</p>
${paras(2).slice(-1)[0]}${paras(3)[4]}
<div class="controls" hidden><input type="search" id="search" aria-label="Search inks" placeholder="Search by ink, brand or property"><span id="count" aria-live="polite">42 / 42</span></div>
<div class="index">${inks.map(card).join('')}</div>
<p id="empty" hidden>No matching inks. Try a shorter name or a different property.</p></section>
<section>${h('05','model','The model behind the marks')}
${paras(5).join('')}
<h2>Measurements from the studio</h2>${paras(6).join('')}</section>
<footer><a href="#top">Ink Flow Simulator ↑</a><span>© 2026 <a href="https://www.aib.vote">AIB Inc.</a> · GNU GPL v3</span></footer>
<dialog><button type="button">Close ✕</button><img alt=""></dialog>
<script>
const q=s=>document.querySelector(s), cards=[...document.querySelectorAll('article')];
q('.controls').hidden=false;
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s'’\-]/g,'');
q('#search').oninput=e=>{
  let n=0;
  for(const card of cards){
    card.hidden=!clean(card.textContent+card.dataset.index).includes(clean(e.target.value));
    if(!card.hidden)n++;
  }
  q('#count').textContent=n+' / '+cards.length;q('#empty').hidden=n>0;
};
const modal=q('dialog');
document.querySelectorAll('.plate').forEach(button=>button.onclick=()=>{
  q('dialog img').src=button.firstChild.src;q('dialog img').alt=button.firstChild.alt;modal.showModal();
});
modal.onclick=()=>modal.close();
</script></body></html>`;
writeFileSync(join(root,'dist','Ink-Notes.html'),html);
console.log('Ink-Notes.html',Buffer.byteLength(html),'bytes');

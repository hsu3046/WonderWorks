// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bottles,inks,papers,quick,reviewURL} from '../src/catalog.ts';
import {formula,powders,rgb,single,sum,tint,trials,validRecipe} from '../src/mix.ts';
import {nibDensity,comparisons,writingSamples} from '../src/writing.ts';
import {Stroke,tip,nibs,nibStop,penAt,penStep,legacyPenPosition} from '../src/brush.ts';
import {Drop,flight} from '../src/drop.ts';
import {layers,plates} from '../src/studies.ts';

const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const dose=dabs=>dabs.reduce((a,d)=>a+d[4]*d[2]**2*d[6],0);
test('All 42 samples round-trip to colour targets and link to specific review pages',()=>{
  assert.equal(inks.length,42);assert.equal(inks.length,bottles.size);
  assert.equal(papers.length,6);
  assert.equal(new Set(quick).size,12);
  assert.ok(quick.every(name=>bottles.has(name)));
  for(const stock of [...inks,...papers]){
    assert.match(stock.hex,/^[0-9a-f]{6}$/);
    assert.match(reviewURL(stock.review),/^https:\/\/mountainofink\.com\/blog\/[a-z0-9-]+$/);
  }
  for(const ink of inks){
    const v=formula(single(ink.id));
    assert.equal(tint(v.od),'#'+ink.hex);
    assert.ok(v.fast.every((f,i)=>f>=0&&f<=v.od[i]));
    assert.ok(Object.values(v).flat().every(Number.isFinite));
    assert.equal(v.mica.some(Boolean),!!ink.mica);
    assert.equal(v.sheen[3]>0,!!ink.sheen);
    assert.equal(v.fringe[3]>0,!!ink.split);
    assert.equal(v.seconds,ink.dry);
  }
});
test('Paper response follows the deposited ink and keeps unmatched observations explicit',()=>{
  assert.deepEqual(inks.filter(i=>!i.copy).map(i=>i.id),['nitrogen','fire','caffe','autumn']);
  assert.equal(new Set(papers.map(p=>p.grain.seed)).size,papers.length);
  for(const paper of papers){
    assert.ok(paper.uptake>0&&paper.uptake<1&&paper.grain.length>0&&paper.grain.variation>0);
  }
  const response=id=>formula(single(id)).paper;
  assert.ok(response('kelp')[0]>response('black')[0]&&response('kelp')[1]<response('black')[1]);
  assert.ok(response('kon')[1]>response('kiwa')[1]&&response('blood')[1]>response('kon')[1]);
  const combo=formula([{id:'blood',parts:2},{id:'kiwa',parts:1}],'gold',1.4).paper;
  combo.forEach((v,i)=>close(v,(2*response('blood')[i]+response('kiwa')[i])/3));
});
test('Written colour follows each ink without changing brush colour, flow or mobile fraction',()=>{
  assert.equal(Object.keys(nibDensity).length,8);
  const paired=['chivor','copper','lustre','sands'];
  assert.deepEqual(papers.map(p=>!!p.officeStudy),[false,false,false,false,false,true]);
  for(const {id,hex,copy} of inks){
    const ink=formula(single(id));
    const links=writingSamples(id);
    assert.equal(!!comparisons[id],!copy);
    assert.equal(!!links.length,!!nibDensity[id]);
    for(const [title,url] of links)assert.ok(title&&new URL(url).protocol==='https:');
    assert.equal(ink.paper[2]!==ink.paper[1],paired.includes(id));
    for(let i=0;i<3;i++){
      const factor=nibDensity[id]?.[i]??1;
      close(Math.exp(-ink.od[i]),rgb(hex)[i]);
      close(ink.penOD[i],ink.od[i]*factor);
      close(ink.penFast[i],ink.fast[i]*factor);
      assert.ok(ink.penFast[i]>=0&&ink.penFast[i]<=ink.penOD[i]);
    }
  }
  const a=formula(single('chivor')),b=formula(single('nitrogen'));
  const blend=formula([{id:'chivor',parts:3},{id:'nitrogen',parts:1}]);
  for(const key of ['penOD','penFast','od','fast','paper']){
    blend[key].forEach((v,i)=>close(v,(3*a[key][i]+b[key][i])/4));
  }
  close(blend.flow,(3*a.flow+b.flow)/4);
  close(blend.seconds,(3*a.seconds+b.seconds)/4);
  close(b.paper[1],.8);
  assert.ok(formula(single('fire')).paper[0]>b.paper[0]);
});
test('Absorption is additive, normalized by parts, and independent of entry order',()=>{
  for(let i=0;i<inks.length;i++)for(let j=i+1;j<inks.length;j++){
    const a=inks[i],b=inks[j];
    const f=[{id:a.id,parts:4},{id:b.id,parts:2}];
    const v=formula(f),w=formula(f.toReversed().map(p=>({...p,parts:p.parts/2})));
    Object.values(v).flat().forEach((n,k)=>close(n,Object.values(w).flat()[k]));
    if(![a.id,b.id].includes('yama')||![a.id,b.id].includes('shin')){
      v.od.forEach((n,c)=>close(Math.exp(-n),rgb(a.hex)[c]**(2/3)*rgb(b.hex)[c]**(1/3)));
    }
  }
});
test('Mixing study anchors, proportions, endpoint and invalid values',()=>{
  assert.deepEqual(trials.map(t=>tint(formula(t).od)),['#a454a3','#954f91','#5b499d']);
  assert.deepEqual(trials.map(sum),[4,3,9]);
  for(const r of trials)assert.ok(validRecipe(r));
  for(const bad of [[],null,[null],single('missing'),single('__proto__'),[...single('kon'),...single('kon')],
     [...trials[2],...single('haha')],...[0,1.5,-1,13,NaN,Infinity].map(parts=>[{id:'kon',parts}])]){
    assert.equal(validRecipe(bad),false);
  }
  assert.throws(()=>formula([]));assert.throws(()=>formula(single('not-listed')));
  assert.equal(tint(formula(single('yama')).od),'#8b2b79');
});
test('Automatic mica matches all inks, native loads and the final blend',()=>{
  const foil=r=>powders[formula(r,'auto').mica.findIndex(Boolean)];
  const palette=new Set();
  for(const ink of inks){
    const r=single(ink.id),auto=formula(r,'auto'),bottled=formula(r);
    assert.equal(auto.mica.filter(Boolean).length,1);
    palette.add(foil(r));
    if(ink.mica)assert.deepEqual(auto.mica,bottled.mica);
    assert.deepEqual({...auto,mica:bottled.mica},bottled,'only the finish can change');
    const faded=formula(r,'auto',.35);
    auto.mica.forEach((v,i)=>close(faded.mica[i],v*.35));
  }
  assert.deepEqual(palette,new Set(powders));
  for(const [id,color] of [['kon','silver'],['haha','green'],['sunset','gold'],['neko','blue']])
    assert.equal(foil(single(id)),color);
  const blends=[1,12].map(n=>[{id:'kon',parts:n},{id:'sunset',parts:13-n}]);
  assert.notEqual(foil(blends[0]),foil(blends[1]));
  for(const r of blends)assert.equal(foil(r.toReversed()),foil(r));
});
test('Mica settles independently of hue and surface sheen',()=>{
  const duo=[...single('chivor'),...single('lightning')],original=formula(duo);
  assert.ok(original.mica[0]>0&&original.mica[1]>0);
  const faded=formula(duo,'original',.2);
  faded.mica.forEach((n,i)=>close(n,original.mica[i]*.2));
  assert.deepEqual(formula(duo,'none').mica,[0,0,0,0]);
  const green=formula(duo,'green',1.25);
  assert.deepEqual(green.mica,[0,0,0,1.25]);
  assert.deepEqual(green.sheen,original.sheen);assert.deepEqual(faded.od,green.od);
});
const draw=(n,tool='brush',p=.5,dilute=0,nib=2,id='kon')=>{
  const pen=new Stroke({nib,size:40,flow:100,tool,dilute},formula(single(id)),919);
  const out=[];
  for(let i=0;i<=n;i++)out.push(...pen.move({x:100+i*800/n,y:425,p,t:i*1200/n}));
  return out;
};
test('Dose follows travel, pressure, liquid and nib rather than event count',()=>{
  const a=draw(12),b=draw(300);close(dose(a)/dose(b),1,.035);
  close(dose(draw(300,'brush',.5,70))/dose(b),.3);
  assert.equal(dose(draw(80,'water')),0);
  assert.ok(draw(80,'water').some(d=>d[5]>0));
  assert.ok(dose(draw(80,'nib',.9,0,4))>dose(draw(80,'nib',.1,0,4))*2);
  assert.ok(dose(draw(100,'nib',.5,0,2,'chivor'))>dose(draw(100,'nib',.5,0,2,'warning'))*1.6);
  for(let i=1;i<4;i++){
    const config={tool:'nib',size:48,nib:i};
    assert.ok(tip(config)>tip({...config,nib:i-1}));
  }
});
test('All three ink tools deliver water separately and repeat a path with a fixed seed',()=>{
  for(const tool of ['brush','nib','drop']){
    const neat=draw(87,tool),wash=draw(87,tool,.5,70),dilute=draw(87,tool,.5,95);
    assert.deepEqual(wash,draw(87,tool,.5,70));
    assert.equal(neat.length,dilute.length);
    for(const [i,d] of neat.entries()){
      assert.deepEqual(d.slice(0,4),dilute[i].slice(0,4),'same initial footprint');
      close(wash[i][4],.3*d[4]);close(dilute[i][4],.05*d[4]);
      assert.ok(d[5]<wash[i][5]&&wash[i][5]<dilute[i][5]);
      assert.equal(d[12],0);assert.equal(wash[i][12],.7);assert.equal(dilute[i][12],.95);
    }
  }
  assert.ok(draw(19,'water').every(d=>d[12]===1&&d[4]===0));
});
function penProbe(nib,dx,dy,rate,steps=48,hardware){
  const pen=new Stroke({nib,tool:'nib',flow:87,dilute:8,size:48},formula(single('kon')),319,!hardware);
  const marks=[];
  for(let i=0;i<=steps;i++){
    const distance=360*i/steps;
    marks.push(...pen.move({x:480+dx*distance,y:450+dy*distance,t:distance/rate,p:.5,...hardware}));
  }
  // Orthogonal projection of the ellipse onto the cross-stroke axis.
  const widths=marks.slice(Math.floor(marks.length*.2)).map(([, ,r,angle,,,aspect])=>{
    const a=dx*Math.cos(angle)+dy*Math.sin(angle);
    return 2*r*Math.sqrt(a*a+aspect*aspect*(1-a*a));
  });
  return {width:widths.reduce((a,b)=>a+b)/widths.length,dose:dose(marks),marks};
}
test('One continuous slider selects a grade without jumps in width, contact or feed',()=>{
  const ink=formula(single('kon')),grades=new Set();
  let previous,contact;
  for(let value=0;value<=100;value+=penStep){
    const setup={tool:'nib',...penAt(value),flow:100,dilute:21};
    const radius=tip(setup),i=Math.round(setup.nib);
    assert.equal(i,Math.min(4,Math.floor(value/20)));grades.add(nibs[i]);
    const pen=new Stroke(setup,ink,300,true);
    const mark=pen.move({x:200,y:200,p:.5,t:0})[0];
    assert.ok(mark.every(Number.isFinite));
    if(previous!==undefined){
      assert.ok(radius>previous&&radius-previous<.21);
      assert.ok(Math.abs(mark[4]-contact[4])<.009&&Math.abs(mark[6]-contact[6])<.01);
    }
    previous=radius;contact=mark;
  }
  assert.deepEqual([...grades],nibs);
  for(let grade=0;grade<nibs.length;grade++){
    assert.equal(penAt(nibStop(grade)).nib,grade);
    close(tip({tool:'nib',...penAt(nibStop(grade))}),tip({tool:'nib',nib:grade,size:48}));
    assert.equal(legacyPenPosition(grade,48),nibStop(grade));
    for(const multiplier of [5,48,130])assert.equal(Math.round(penAt(legacyPenPosition(grade,multiplier)).nib),grade);
  }
  close(tip({tool:'nib',...penAt(50)}),3.45);
});
test('Pen width and dose follow hand motion across pointer sampling rates',()=>{
  const contrast=[];
  for(let nib=0;nib<5;nib++){
    const down=penProbe(nib,0,1,.6),up=penProbe(nib,0,-1,.6);
    const slow=penProbe(nib,1,0,.16),fast=penProbe(nib,1,0,1.9);
    const sparse=penProbe(nib,1,0,.76,11),dense=penProbe(nib,1,0,.76,570);
    close(sparse.width/dense.width,1,.015);
    close(sparse.dose/dense.dose,1,.02);
    assert.ok(slow.width>fast.width*1.12&&slow.dose>fast.dose);
    assert.ok(down.width>up.width*1.05);
    contrast.push(down.width/up.width);
  }
  assert.ok(contrast[0]<1.23&&contrast[4]>2);
  assert.ok(contrast.every((v,i)=>!i||v>contrast[i-1]));
});
test('Stylus tilt rotates the footprint, with pressure opening the tines',()=>{
  const run=(tiltX,tiltY,p=.5,nib=3)=>penProbe(nib,1,0,.6,80,{tiltX,tiltY,p});
  const wide=run(58,0),thin=run(0,58);
  assert.ok(wide.width>thin.width*1.5);
  assert.deepEqual(wide,run(58,0));
  const hard=run(0,0,.88,4),light=run(0,0,.12,4);
  assert.ok(hard.width>light.width*1.8&&hard.dose>light.dose*2);
  assert.ok(hard.marks.every(d=>d.length===13&&d.every(Number.isFinite)&&d[2]<12));
});
test('A pen at rest feeds briefly. Repeated identical positions do not add ink indefinitely',()=>{
  const pen=new Stroke({nib:1,size:37,flow:105,tool:'nib',dilute:0},formula(single('ox')),32);
  const point={x:3,y:4,p:.7,t:66};
  assert.ok(pen.move(point).length);
  assert.equal(pen.move(point).length,0);
  const first=pen.hold(.2);assert.ok(first[0][4]>pen.hold(.2)[0][4]);
  for(let i=0;i<12;i++)pen.hold(.2);
  assert.deepEqual(pen.hold(.2),[]);
});
test('Pressed mouse feeds the same patch by elapsed time, with a soft limit and no extra pen pressure',()=>{
  const draw=(tool,hz,seconds,speed=0,jitter=0)=>{
    const ink=formula(single('kon'));
    const s=new Stroke({tool,size:43,dilute:21,flow:61,nib:2},ink,73,true);
    const pt={x:140,y:400,p:.5,t:0};
    const start=s.move(pt),holds=[];
    for(let i=1;i<=hz*seconds;i++){
      const t=i/hz;
      s.move({...pt,x:pt.x+t*speed+jitter*Math.sin(i),t:t*1000});
      holds.push(...s.hold(1/hz));
    }
    return {start,holds,mass:holds.reduce((a,d)=>a+d[4],0)};
  };
  for(const tool of ['brush','nib']){
    const tap=draw(tool,32,.0625),brief=draw(tool,32,.5),rest=draw(tool,32,2),long=draw(tool,32,4);
    assert.equal(tap.holds.length,0,'a tap has no terminal dab');
    assert.ok(brief.mass>0&&rest.mass>brief.mass*2&&long.mass>rest.mass*1.2);
    assert.ok(long.holds.at(-1)[2]>tap.start[0][2]*1.10,'a wet deposit widens');
    for(const hz of [15,30,60,120])close(draw(tool,hz,2).mass,rest.mass);
    close(draw(tool,32,2,0,.35).mass,rest.mass);
    assert.ok(draw(tool,32,2,35).mass>draw(tool,32,2,490).mass);
    assert.equal(draw(tool,32,2,490).mass,0);
    close(draw(tool,32,10).mass,draw(tool,32,60).mass);
  }
  const clear=draw('water',32,2);
  assert.ok(clear.holds.length>0&&clear.mass===0&&clear.holds.every(d=>d[5]>0));
});
test('A pause releases a finite, directional load into the returning brush',()=>{
  const f=formula(single('kiwa'));
  const s=new Stroke({tool:'brush',size:54,flow:68,dilute:25,nib:2},f,73,true);
  const at=(x,y,t)=>s.move({x,y,p:.5,t});
  at(120,450,0);
  const first=at(350,450,220);
  assert.ok(first.every(d=>d.length===13&&d[7]===1));
  for(let i=0;i<64;i++){
    const marks=s.hold(1/32);
    if(i>2)assert.equal(marks[0][7],5);
  }
  const out=at(910,730,2950);
  const pulls=out.filter(d=>d.length===16);
  assert.ok(pulls.length>5&&pulls.length<out.length/2);
  for(const [i,d] of pulls.entries()){
    assert.ok(d[14]>0&&d[15]>0);
    close(d[14],2*d[15],.0001);
    assert.ok(d[13]>0&&d[13]<(pulls[i-1]?.[13]??1));
  }
  assert.equal(out.at(-1).length,13,'the brush runs out of pooled ink');
});
test('Dropper releases by time, keeps its aim and wets only after contact',()=>{
  const f=formula(single('kon'));
  const s=new Stroke({tool:'drop',size:64,flow:100,dilute:0,nib:2},f,73,true);
  const start=s.move({x:160,y:460,p:.5,t:0});
  assert.equal(start.length,1);
  const d=new Drop(start[0],f,12);
  for(let n=1;n<=48;n++)assert.deepEqual(s.move({x:160+15*n,y:460,p:.5,t:n*10}),[]);
  assert.deepEqual(s.hold(.66),[]);
  const next=s.hold(.04);
  assert.equal(next.length,1);assert.equal(next[0][0],880);
  assert.equal(d.mark[0],160);assert.notEqual(d.mark[10],next[0][10]);
  assert.deepEqual(d.take(12+flight-.001),[]);assert.equal(d.landed,false);
  const snapshot=d.remaining();
  const contact=d.take(12+flight);
  assert.ok(d.landed&&!d.complete);
  assert.equal(contact.length,1);assert.equal(contact[0][13],0);
  const rest=d.remaining();
  assert.deepEqual([...contact,...rest],snapshot);
  assert.deepEqual(d.take(Infinity),rest);
  assert.ok(d.complete);assert.deepEqual(d.take(Infinity),[]);
  const bands=snapshot.filter(m=>m.length===15);
  assert.equal(bands.length,6);
  for(let i=1;i<bands.length;i++)assert.equal(bands[i-1][14],bands[i][13]);
  assert.equal(bands.at(-1)[14],1);
  assert.ok(snapshot.some(v=>v.length===13&&v[2]<6));
  assert.deepEqual(new Drop(start[0],f,15).take(Infinity),snapshot);
});
test('An ordinary rim, a true split and a neutral pigment have distinct optical behaviour',()=>{
  const blue=formula(single('kon')),duo=formula(single('haha')),pigment=formula(single('kiwa'));
  assert.equal(blue.fringe[3],0);
  assert.ok(blue.fast[1]/blue.od[1]>blue.fast[0]/blue.od[0]+.14);
  assert.ok(blue.fringe[1]>1.6*blue.od[1]);
  assert.equal(duo.fringe[3],1);
  assert.deepEqual(pigment.fringe.slice(0,3),pigment.od);
  pigment.fast.forEach((f,c)=>close(f,.54*pigment.od[c]));
  const mix=formula([...single('kon'),...single('haha')]);
  mix.fringe.forEach((v,i)=>close(v,(blue.fringe[i]+duo.fringe[i])/2));
});
test('Reference sheets have finite, repeatable geometry and every colour is reachable',()=>{
  const recipe=trials[2],parts=recipe.map(a=>({ink:formula(single(a.id)),weight:a.parts/sum(recipe)}));
  for(const plate of plates){
    const spec={plate,ink:formula(recipe),second:formula(single('haha')),parts};
    const commands=layers(spec);
    assert.deepEqual(commands,layers(spec));
    if(plate==='archive')assert.equal(commands[0].touches.length,inks.length);
    for(const sample of commands.flatMap(c=>c.touches)){
      assert.ok(sample.marks.every(d=>(d.length===12||d.length===13)&&d.every(Number.isFinite)&&d[2]>0&&d[4]>=0&&d[5]>=0));
    }
  }
});

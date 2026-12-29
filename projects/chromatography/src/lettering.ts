// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Adapted from the attached handwriting-kit / pen.js, Han Seung Woo.
import {clamp,random,Stroke,type Point,type Setup} from './brush.ts';
import {extract,type Glyph} from './glyph.ts';
import type {Dab} from './engine.ts';
import type {Formula} from './mix.ts';

export const fonts=[
  ['나눔손글씨 붓','NanumBrushScript-Regular.ttf','사람은 늘 그대로'],
  ['고운바탕','GowunBatang-Regular.ttf','마음에 남는 글씨'],
  ['よもぎ · Yomogi','Yomogi-Regular.ttf','春の雨、花の香り'],
  ['Caveat','Caveat.ttf','After the rain']
] as const;
const pending=new Map<number,Promise<FontFace>>();
const cache=new Map<string,Glyph>();
function font(index:number){
  let ready=pending.get(index);
  if(!ready){
    const file=fonts[index][1];
    const url=document.getElementById('ink-file-'+file)?.textContent||'./fonts/'+file;
    const face=new FontFace('InkHand'+index,'url("'+url+'")');
    ready=face.load().then(f=>{document.fonts.add(f);return f}).catch(()=>{
      pending.delete(index);throw Error('Could not load '+fonts[index][0]+'. Try again.');
    });
    pending.set(index,ready);
  }
  return ready;
}

export interface Writing {marks:Dab[];times:number[];duration:number}
interface Path {points:Point[];radius:number}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export async function compose(text:string,choice:number,size:number,ink:Formula,settings:Setup,current:()=>boolean){
  const lines=text.normalize('NFC').trim().split(/\r?\n/);
  if(!lines[0])throw Error('Enter a message.');
  if(lines.length>5||text.length>64)throw Error('Use up to 5 lines and 64 characters.');
  const runs: {glyph:Glyph;face:number}[][]=[];
  let seed=1;
  for(const c of text)seed=Math.imul(seed,31)+c.charCodeAt(0)|0;
  const rand=random(seed);
  let start=performance.now();
  for(const line of lines){
    const row=[];
    for(const c of line){
      if(!/[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}a-zA-Z0-9\s.,!?'"…、。ー·:;()〜~&-]/u.test(c))
        throw Error('Unsupported character: '+c);
      const face=/\p{Script=Hangul}/u.test(c)?(choice===1?1:0):
        /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}、。ー〜]/u.test(c)?2:
        /[a-zA-Z]/.test(c)&&choice===2?3:choice;
      const key=face+c;
      let glyph=cache.get(key);
      if(!glyph){
        const loaded=await font(face);
        if(!current())return;
        glyph=extract(c,loaded.family);
        if(cache.size>=384)cache.delete(cache.keys().next().value!);
        cache.set(key,glyph);
        if(performance.now()-start>14){
          await new Promise(requestAnimationFrame);start=performance.now();
          if(!current())return;
        }
      }
      row.push({glyph,face});
    }
    runs.push(row);
  }
  const paths:Path[]=[];
  // Nominal em size is larger for the short brush and Latin handwriting.
  runs.forEach((row,line)=>{
    let x=0;
    for(const {glyph,face} of row){
      const formal=face===1,jitter=formal?.3:1;
      const em=size*[1.56,1,1.04,1.46][face];
      const s=em/240*(1+(rand()-.5)*.045*jitter);
      const y=line*size*1.42+(rand()-.5)*size*.028*jitter;
      const angle=(rand()-.5)*.035*jitter;
      const all=glyph.paths.flat();
      if(!all.length){x+=glyph.advance*em/240*.86;continue}
      const mean=all.reduce((v,p)=>v+p.r,0)/all.length;
      for(const path of glyph.paths){
        const avg=formal?mean:path.reduce((v,p)=>v+p.r,0)/path.length;
        const points=path.map(p=>({
          x:x+s*(p.x-angle*p.y),y:y+s*(p.y+angle*p.x),
          p:clamp(.5+.62*(p.r/avg-1)+(rand()-.5)*.04,.12,.95),t:0
        }));
        if(points.length===1)points.push({...points[0],x:points[0].x+size*.018,y:points[0].y+size*.02});
        paths.push({points,radius:size*[.035,.027,.024,.034][face]});
      }
      x+=glyph.advance*em/240;
    }
  });
  const samples=paths.flatMap(p=>p.points);
  if(!samples.length)throw Error('Enter a message.');
  const xs=samples.map(p=>p.x),ys=samples.map(p=>p.y);
  const left=Math.min(...xs),top=Math.min(...ys);
  const w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  const fit=Math.min(1,1080/Math.max(1,w),780/Math.max(1,h));
  if(size*fit<36)throw Error('Split long lines with Enter to keep the strokes legible.');
  const marks:Dab[]=[],times:number[]=[];
  let prev:Point|undefined,length=0;
  for(const path of paths){
    const radius=Math.max(1.2,path.radius*fit);
    const pen=new Stroke({...settings,tool:'nib',nib:2.5,size:100*(radius/4.55-.52)},ink,++seed);
    for(const [i,p] of path.points.entries()){
      p.x=600+(p.x-left-w/2)*fit;p.y=450+(p.y-top-h/2)*fit;
      const step=prev?distance(p,prev)*(i===0?.42:1):0;
      p.t=i?prev!.t+step/(.55+.5*Math.sin(Math.PI*i/path.points.length)):0;
      const dabs=pen.move(p);
      dabs.forEach((dab,j)=>{marks.push(dab);times.push(length+step*(j+1)/dabs.length)});
      length+=step;prev=p;
    }
  }
  const duration=clamp(length/2100,.85,6);
  return {marks,times:times.map(v=>v*duration/length),duration};
}

// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// All plates are made from the same marks as a live pen or brush. No bitmaps.
import {inks} from './catalog.ts';
import {formula, single, trials, type Formula} from './mix.ts';
import type {Dab, Impression, Press} from './engine.ts';
import {clamp, nibStop, penAt, random, Stroke} from './brush.ts';

export const plates=['tide','swab','meeting','methods','lilacs','archive','blank'] as const;
export type Plate=typeof plates[number];
export type Study={plate:Plate; ink:Formula; second:Formula; parts?:Component[]};
export type Layer={touches:Impression[];steps:number;dry:boolean;tilt?:[number,number]};
type Knot=[number,number,number,number]; // x, y, brush radius, load
const paint=(id:string)=>formula(single(id));

/** Catmull-Rom sampling retains pressure changes and tapers. */
function stroke(knots:Knot[],seed:number,nib=false,water=.95){
  const marks:Dab[]=[];
  const rnd=random(seed*18797);
  let charge=0;
  const at=(i:number)=>knots[clamp(i,0,knots.length-1)];
  const sample=(i:number,t:number):Knot=>{
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    return b.map((v,j)=>v+.5*t*(c[j]-a[j]+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j])))) as Knot;
  };
  let prev=knots[0],dist=0;
  for(let i=0;i<knots.length-1;i++){
    const a=at(i),b=at(i+1);
    const samples=Math.ceil(12+Math.hypot(a[0]-b[0],a[1]-b[1])*1.8);
    for(let n=0;n<samples;n++){
      const [x,y,r,load]=sample(i,n/samples);
      const radius=Math.max(.78,r);
      const dx=x-prev[0],dy=y-prev[1],ds=Math.hypot(dx,dy);
      dist+=ds;
      prev=[x,y,r,load];
      if(dist<radius*(nib?.24:.096))continue;
      const angle=Math.atan2(dy,dx);
      const aspect=nib?.87:.65;
      const feed=dist/(radius*aspect*(nib?1.82:1.72));
      charge+=(rnd()-.5)*.11-charge*.135;
      const variation=1+charge;
      marks.push([x,y,radius,nib?.51:angle,Math.max(.002,load*feed*variation),water*feed,aspect,nib?0:1,
        nib?0:.84*Math.cos(angle),nib?0:.84*Math.sin(angle),seed,Math.max(8,radius*.9)]);
      dist=0;
    }
  }
  return marks;
}
function hit(x:number,y:number,r:number,amount:number,seed:number,water=.95,kind=2):Dab{
  return [x,y,r,0,amount,water,1,kind,0,0,seed,22];
}
function splashes(x:number,y:number,r:number,seed:number,count:number,size=9){
  const out:Dab[]=[],rand=random(seed*1167);
  for(let j=0;j<count;j++){
    const direction=rand()*6.2832, distance=Math.pow(rand(),.73)*r;
    const u=Math.cos(direction),v=Math.sin(direction);
    const rad=1+size*rand()**3;
    const shape=1+rand()**2*.55;
    out.push([x+u*distance,y+v*distance*.81,rad,direction,.36+rand()*.91,.24+rand()*.47,shape,2,u*.4,v*.4,rand()*31,1]);
  }
  return out;
}
function tide():Layer[] {
  const cloud=paint('haha'), turquoise=paint('chivor'),fire=paint('fire'), rust=paint('copper'),
    gilded=paint('sands'), lilac=paint('neko'),blue=paint('shin');
  return [
    {steps:12,dry:true,touches:[
      {ink:cloud,marks:[
        ...stroke([[117,623,6,.06],[202,458,51,.11],[329,282,100,.22],[500,227,114,.33],[660,300,76,.48],[781,449,53,.36],[950,461,11,.04]],18),
        ...stroke([[154,697,1,.28],[247,515,34,.31],[389,370,131,.51],[496,420,147,.67],[626,573,97,.65],[851,629,38,.36],[1083,449,2,.15]],23),
        hit(566,352,185,.30,61,1.26,4),hit(732,553,140,.31,45,1.32,4)
      ]},
      {ink:lilac,marks:[hit(676,284,101,.45,84,.99,4),hit(497,500,158,.27,64,1.05,4),...splashes(840,592,160,27,21,9)]}
    ]},
    {steps:9,dry:false,tilt:[.1,.04],touches:[
      {ink:turquoise,marks:[
        ...stroke([[112,636,1,.22],[149,527,11,.21],[238,379,36,.34],[383,273,92,.62],[533,281,101,.60],[642,396,115,.75],[744,530,89,.69],[892,565,59,.92],[1036,477,25,1.15],[1084,330,.8,.43]],51),
        ...stroke([[171,697,1,.27],[291,487,54,.25],[407,378,98,.43],[522,404,93,.68],[673,573,62,.95],[807,641,22,.58],[966,586,1.6,.45]],44),
        ...splashes(319,252,128,64,47,14),...splashes(884,637,162,32,36,12),
        hit(970,604,23,1.38,36),hit(282,180,16,1.14,82)
      ]},
      {ink:fire,marks:[
        ...stroke([[135,588,2,.65],[344,386,69,.39],[461,423,89,.42],[589,563,78,.63],[738,630,49,.4],[884,575,13,.25],[1002,400,2,.35]],11),
        hit(316,444,89,.32,11,.95,4),...splashes(274,534,171,43,39)
      ]},
      {ink:blue,marks:[
        ...stroke([[365,369,18,.23],[448,392,46,.31],[493,479,42,.72],[594,609,54,.67],[751,679,25,.76],[899,624,1,.23]],29),
        hit(497,558,63,.55,25,.95,4),...splashes(571,663,119,17,31,14)
      ]}
    ]},
    {steps:15,dry:false,tilt:[-.23,.14],touches:[
      {ink:rust,marks:[
        ...stroke([[444,672,1,.38],[579,615,21,.65],[742,382,58,.65],[827,285,88,.70],[956,246,53,.62],[1044,336,7,.48],[1033,437,1,.24]],52),
        hit(891,348,89,.56,44,1.04,4),hit(944,418,30,1.22,76),hit(1005,184,13,.99,31),
        ...splashes(954,262,150,63,52,10),...splashes(838,404,103,115,34,8)
      ]},
      {ink:gilded,marks:[
        ...stroke([[366,726,.9,.78],[552,657,13,.84],[735,469,34,.93],[845,344,49,.75],[975,301,23,.96],[1102,372,1,.67]],67),
        ...stroke([[137,614,.71,.94],[248,381,3,.65],[420,296,9,.72],[572,382,5,.65],[751,590,3,.92],[921,600,.71,.49]],61,true),
        ...splashes(796,310,220,33,47,7),hit(924,180,24,1.02,6)
      ]},
      {ink:cloud,marks:[
        hit(402,317,97,0,42,1.91,4),hit(392,383,73,0,4,1.76,4),
        hit(591,454,46,.01,9,1.86,4),hit(813,518,54,.01,32,1.27,4),
        hit(742,309,64,.06,36,1.45,4),hit(563,184,51,0,29,1.47,4)
      ]}
    ]},
    {steps:1,dry:false,touches:[
      {ink:turquoise,marks:[
        ...stroke([[94,563,1,.55],[219,344,2.2,.45],[435,218,2.1,.82],[582,293,5.8,.71],[641,495,3,.7],[490,681,1,.51],[314,721,1,.51],[248,630,1.38,.6],[362,460,2,.7],[660,240,1,.8],[848,184,.6,.21]],5,true,.56),
        ...stroke([[777,707,1,.32],[993,585,1.1,.69],[1060,402,2.2,.83],[992,256,.86,.73],[834,219,.86,.51]],19,true,.61),
        hit(190,381,13,.93,2),hit(186,413,4,1.2,3),...splashes(1016,518,127,24,36,7)
      ]},
      {ink:rust,marks:[
        ...stroke([[184,651,.9,.36],[340,615,1.35,.69],[533,496,2,.74],[752,250,2.27,.9],[936,153,.76,.82],[1052,221,1,.75]],38,true,.65),
        ...splashes(412,656,100,8,19,9),hit(344,667,12,.96,72)
      ]}
    ]}
  ];
}

export function swatch(x:number,y:number,width:number,height:number,ink:Formula,seed:number,columns=8){
  const marks:Dab[]=[],rnd=random(seed*1723);
  const spacing=width/(columns+.65);
  for(let i=0;i<columns;i++){
    const dx=x+(i+.85)*spacing;
    const top=y+height*(.08*rnd()+.04),bottom=y+height*(.94-.065*rnd());
    const span=spacing*(.71+rnd()*.18), skew=height*.11;
    const middle=.44+Math.sin(seed+i)*.15;
    const load=ink.flow*(.57+rnd()*.19);
    const path:Knot[]=[[dx-skew,bottom,span*.96,load*1.28],
      [dx-skew*.11+(rnd()-.5)*13,top+height*middle,span,load*.96],
      [dx+skew,top,span*(.89+rnd()*.09),load*1.23]];
    marks.push(...stroke(i%2?path.reverse():path,seed+i*19,false,.78));
    marks.push(hit(dx-skew,bottom,span*.65,load*.45,rnd()*95,.26,1),
               hit(dx+skew,top,span*.65,load*.42,rnd()*95,.24,1));
  }
  return marks;
}
// An original, continuous "flow" specimen. Lift a flex nib for the hairlines
// and lean on the descenders. Same route and timing for every nib width.
export function hand(ink:Formula, nib:number, y:number, from:number, length:number, seed:number){
  const pen=new Stroke({...penAt(nibStop(nib)),tool:'nib',flow:100,dilute:0},ink,seed);
  const out:Dab[]=[];
  type Point3=[number,number,number]; // x, baseline offset, pressure
  const path:Point3[]=[
    [0,7,.26],[22,6,.23],[48,2,.2],[72,-13,.17],[93,-25,.15],[103,-26,.21],
    [107,-23,.46],[100,-14,.76],[77,1,.86],[53,18,.75],[48,27,.44],[59,28,.2],
    [79,17,.18],[87,9,.26],[84,5,.4],[77,5,.28],[94,3,.23],[114,-5,.21],
    [143,-24,.14],[157,-27,.24],[163,-23,.48],[151,-12,.79],[124,4,.88],[117,12,.63],
    [126,16,.31],[149,8,.23],[165,-1,.22],[182,-10,.3],[189,-9,.56],
    [176,-7,.74],[159,7,.90],[163,16,.67],[178,16,.41],[198,4,.23],[201,-6,.31],
    [195,-9,.5],[194,-4,.45],[208,0,.30],[220,-2,.2],[238,-10,.21],[244,-9,.55],
    [232,4,.88],[225,15,.65],[234,16,.3],[251,7,.25],[271,-9,.2],[274,-9,.56],
    [259,8,.89],[258,16,.62],[271,17,.36],[293,6,.27],[303,-7,.22],
    [300,-9,.49],[295,-5,.42],[306,1,.31],[332,1,.21],[361,-6,.17],
    [398,-8,.19],[431,0,.19],[460,3,.15],[480,-2,.14]
  ];
  const rnd=random(seed+127);
  let t=0;
  const at=(i:number)=>path[clamp(i,0,path.length-1)];
  for(let i=0;i<path.length-1;i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    const steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])*.8)+4;
    for(let n=0;n<steps;n++){
      const u=n/steps;
      const [x,dy,p]=b.map((v,j)=>v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))));
      t+=1.8+p*.82;
      out.push(...pen.move({x:from+x*length/480,y:y+dy+.67*Math.sin(seed+x*.037)+.16*rnd(),p:clamp(p),t,tiltX:0,tiltY:0}));
    }
  }
  return out;
}
function specimen(ink:Formula):Layer[]{
  const marks=swatch(128,143,718,243,ink,25,9);
  marks.push(hit(988,230,68,1.11*ink.flow,15),hit(931,366,36,ink.flow,27),hit(1063,339,19,1.1*ink.flow,96),...splashes(974,282,123,18,12,4));
  for(let i=0;i<5;i++)marks.push(...hand(ink,i,489+70*i,145,480,i*3));
  // A continuous loop specimen. Spacing whole round imprints by angular
  // increments would leave a ladder of bands on its faster vertical runs.
  const curl:Knot[]=[];
  const rand=random(84021);
  for(let i=0;i<=80;i++){
    const phase=26.85*i/80;
    const x=791+197*i/80+19*Math.cos(phase)+1.9*(rand()-.5);
    const y=644+Math.sin(phase)*(77+rand()*7)+3.1*Math.sin(phase*.38);
    const turn=Math.abs(Math.sin(phase));
    curl.push([x,y,12.5+1.5*rand(),.42+.26*turn+.11*rand()]);
  }
  marks.push(...stroke(curl,19,false,.57));
  return [{touches:[{ink,marks}],steps:14,dry:false}];
}
function compare(){
  const touches:Impression[]=[single('lilac'),...trials].map((r,i)=>{
    const ink=formula(r);
    const x=75+i*276;
    // Keep the path and deposited dose identical for all four colours.
    const marks=swatch(x,212,206,320,ink,39,5);
    for(const m of marks)m[4]*=.95/ink.flow;
    marks.push(hit(x+90,641,49,1.22,34+i),hit(x+167,603,14,.77,2+i),hit(x+163,648,8,.73,7+i));
    return {ink,marks};
  });
  return [{touches,steps:12,dry:false}];
}
function contact(a:Formula,b:Formula):Layer[]{
  // Two offset sides of a spreading pool. The water goes down first so it
  // can connect the drops. No colour field or blend mask is precomputed.
  const pool:Dab[]=[
    hit(540,463,191,0,193,1.25,4),hit(698,435,169,0,21,1.34,4),
    hit(599,316,108,0,74,1.28,4),hit(616,559,135,0,117,1.21,4),
    hit(366,519,186,0,92,1.18,4),hit(860,383,171,0,181,1.14,4)
  ];
  const touches:Impression[]=[];
  for(const [i,ink] of [a,b].entries()){
    const dir=i===0?1:-1;
    const drops=[
      hit(600-dir*212,450+dir*83,139,ink.flow*.53,5+i*19,1.08,4),
      hit(600-dir*333,450+dir*124,82,.93,99-i,1.19),
      hit(600-dir*94,450-dir*6,106,.57,154+i*11,1.29,4),
      hit(600-dir*56,450+dir*115,47,.67,33+i*65,1.16),
      ...splashes(600-dir*295,450+dir*112,196,85+i,43,14)
    ];
    // Opposing tangential impulses curl the two fronts past one another.
    for(const m of drops){m[8]=dir*1.29;m[9]=-dir*.59;}
    const tongues=stroke([
      [600-dir*338,450+dir*128,5,.4],[600-dir*245,450+dir*52,63,.52],
      [600-dir*89,450-dir*49,42,.35],[600+dir*31,450-dir*88,25,.37],
      [600+dir*89,450-dir*69,2,.47]
    ],94+i*13,false,1.11);
    const jet=splashes(600-dir*31,450-dir*36,128,148+i,37,16);
    for(const m of jet){m[8]=dir*1.6;m[9]=-dir*.46;}
    touches.push({ink,marks:[...drops,...tongues,...jet]});
  }
  return [{touches:[{ink:a,marks:pool}],steps:21,dry:false},{touches,steps:2,dry:false}];
}
export type Component={ink:Formula;weight:number};
/** Three repetitions of the same application path. Only the order of wetting,
 *  drying and combining the components differs. The right panel is staged first
 *  so that drying one of its layers cannot dry the other two panels. */
function methods(mixed:Formula,parts:Component[]):Layer[]{
  const out:Layer[]=[];
  const wet:Impression[]=[];
  const strokes=(i:number,x:number,scale:number)=>{
    const t=i/(parts.length-1),dir=1-2*t;
    const marks=[
      hit(x-dir*45,353+dir*21,110,1.48*scale,41+i*27,.32+scale*1.56,4),
      hit(x+dir*66,266-dir*46,19,.98*scale,83+i,.22+scale*.75),
      hit(x+dir*42,256-dir*63,7,.8*scale,26+i,.28+scale*.62),
      ...stroke([[x-142,602+dir*47,4,.53*scale],[x-76,596+dir*34,34,1.49*scale],
         [x+3,593,47,1.43*scale],[x+86,580-dir*34,29,1.85*scale],[x+143,573-dir*45,1,.55*scale]],
         73+i*42,false,.25+scale*1.04)
    ];
    marks[0][8]=dir*1.1;marks[0][9]=-dir*.28;
    return marks;
  };
  for(const [i,{ink,weight}] of parts.entries()){
    const glaze={ink,marks:strokes(i,970,weight)};
    if(i+1<parts.length)out.push({touches:[glaze],steps:18,dry:true});
    else wet.push(glaze);
    wet.push({ink,marks:strokes(i,600,weight)});
    wet.push({ink:mixed,marks:strokes(i,230,weight)});
  }
  const pool=[hit(600,369,164,0,48,1.46,4),hit(600,589,107,0,72,1.25,4)];
  out.push({touches:[{ink:mixed,marks:pool}],steps:23,dry:false});
  out.push({touches:wet,steps:6,dry:false});
  return out;
}
export function layers(study:Study):Layer[]{
  switch(study.plate){
    case 'blank':return [];
    case 'tide':return tide();
    case 'meeting':return contact(study.ink,study.second);
    case 'swab':return specimen(study.ink);
    case 'methods':return methods(study.ink,study.parts&&study.parts.length>1?study.parts:
      [{ink:study.ink,weight:.5},{ink:study.second,weight:.5}]);
    case 'lilacs':return compare();
    case 'archive':return [{
      touches:inks.map((each,i)=>{
        const ink=paint(each.id);
        return {ink,marks:swatch(56+i%7*158,68+Math.floor(i/7)*129,136,95,ink,i+1,5)};
      }),steps:13,dry:false}];
  }
}
export function print(press:Press,study:Study){
  press.clear();
  for(const layer of layers(study)){
    for(const impression of layer.touches)press.deposit(impression);
    for(let i=0;i<layer.steps;i++)press.step(.125,...(layer.tilt??[0,0] as const));
    if(layer.dry)press.dry();
  }
}

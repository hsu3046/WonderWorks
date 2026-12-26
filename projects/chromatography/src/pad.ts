// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {bottles, papers} from './catalog.ts';
import {HZ, type Dab, type Press} from './engine.ts';
import {formula, powders, single, sum, validRecipe, type Powder, type Recipe} from './mix.ts';
import {plates,print,type Plate} from './studies.ts';
import {instantRate,instantTicks,type DryingRate} from './drying.ts';

export type Fill={recipe:Recipe; powder:Powder; amount:number};
export const bottle=(id:string):Fill=>({recipe:single(id),powder:'auto',amount:1});
export const mixOf=(v:Fill)=>formula(v.recipe,v.powder,v.amount);
export const blankFill=()=>bottle('chivor');
type Print={marks:Dab[];fill:Fill};
const quantize=(marks:Dab[])=>marks.map(d=>d.map(round) as Dab);
// Preserve forces already recorded in old pages. New ticks only store time.
type Command=Print|{wait:number;speed:number;x?:number;y?:number}|'dry';
export type Page={
  plate:Plate; sample:Fill; second:string; paper:number; commands:Command[];
};
export const opening=():Page=>({plate:'tide',sample:blankFill(),second:'yama',paper:0,commands:[]});
export const range=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&v>=min&&v<=max;
export const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function validFill(v:unknown):v is Fill{
  return record(v)&&validRecipe(v.recipe)&&typeof v.powder==='string'&&['auto','original','none',...powders].includes(v.powder)&&range(v.amount,0,2);
}
function validMark(d:unknown):d is Dab{
  if(!Array.isArray(d)||(d.length!==12&&d.length!==13&&d.length!==15&&d.length!==16)||!d.every(a=>typeof a==='number'&&Number.isFinite(a)))return false;
  return range(d[0],-300,1500)&&range(d[1],-300,1200)&&range(d[2],.1,256)&&range(d[3],-7,7)
    &&range(d[4],0,15)&&range(d[5],0,12)&&range(d[6],.1,2)&&range(d[7],0,5)
    &&range(d[8],-3,3)&&range(d[9],-3,3)&&range(d[10],0,1024)&&range(d[11],1,256)
    &&(d.length===12||range(d[12],0,1))
    &&(d.length!==15||(d[7]===2&&range(d[13],0,1)&&range(d[14],0,1)&&d[14]>d[13]))
    &&(d.length!==16||(d[7]===1&&range(d[13],0,1)&&Math.hypot(d[14],d[15])<=d[2]*1.3));
}
export function validPage(v:unknown):v is Page{
  if(!record(v)||!plates.some(p=>p===v.plate)||!validFill(v.sample)||typeof v.second!=='string'||!bottles.has(v.second)||
    !range(v.paper,0,papers.length-1)||!Number.isInteger(v.paper)||!Array.isArray(v.commands)||v.commands.length>20000)return false;
  let steps=0,marks=0;
  return v.commands.every((c:unknown)=>{
    if(c==='dry')return ++steps<=24000;
    if(!record(c))return false;
    if('wait' in c)return !('marks' in c)&&range(c.wait,1,24000)&&Number.isInteger(c.wait)&&(steps+=c.wait)<=24000&&
      range(c.speed,1,16)&&((!('x' in c)&&!('y' in c))||(range(c.x,-1,1)&&range(c.y,-1,1)));
    return validFill(c.fill)&&Array.isArray(c.marks)&&(marks+=c.marks.length)<=90000&&c.marks.every(validMark);
  });
}
function snapshot(page:Page):Page{
  // Commands and ink recipes are immutable after insertion. Only copy the index.
  return {...page,commands:[...page.commands]};
}
export const round=(n:number)=>Math.round(n*10000)/10000;
function tick(press:Press,c:Extract<Command,{wait:number}>){press.step(c.speed/HZ,c.x,c.y);}

// Only a deliberate instant finish changes the clock on undo. Automatic
// finishes belong to the stroke, so one undo still removes one gesture.
type Revision={page:Page;speed?:DryingRate};
export class Pad {
  private past:Revision[]=[];
  private future:Revision[]=[];
  private quietTicks=0;
  private readonly press:Press;
  page:Page;
  wet=false;
  constructor(press:Press,page:Page){
    this.press=press;
    this.page=page;
  }
  begin(pending:Print[]=[],speed?:DryingRate){
    const before=snapshot(this.page);
    for(const {fill,marks} of pending)if(marks.length)before.commands.push({fill,marks:quantize(marks)});
    this.past.push({page:before,speed});
    if(this.past.length>32)this.past.shift();
    this.future.length=0;
  }
  get canUndo(){return !!this.past.length;}
  get canRedo(){return !!this.future.length;}
  get empty(){return this.page.plate==='blank'&&!this.page.commands.some(c=>c!=='dry'&&'marks' in c);}
  async recall(forward:boolean,speed:DryingRate){
    const next=(forward?this.future:this.past).pop();
    if(!next)return speed;
    (forward?this.past:this.future).push({page:snapshot(this.page),speed:next.speed===undefined?undefined:speed});
    this.page=next.page;
    await this.replay();
    return next.speed??speed;
  }
  put(fill:Fill,marks:Dab[]){
    if(!marks.length)return;
    const dabs=quantize(marks);
    const last=this.page.commands.at(-1);
    if(last&&last!=='dry'&&'marks' in last&&last.fill===fill&&last.marks.length+dabs.length<1000)
      this.page.commands[this.page.commands.length-1]={fill,marks:last.marks.concat(dabs)};
    else this.page.commands.push({fill,marks:dabs});
    this.quietTicks=0;
    this.press.deposit({ink:mixOf(fill),marks:dabs});
    this.wet=true;
  }
  move(speed:DryingRate,applying=false){
    if(!this.wet)return false;
    const q=this.page.commands,c=q.at(-1);
    const event={wait:1,speed};
    if(c&&c!=='dry'&&'wait'in c&&c.x===undefined&&speed===c.speed)
      q[q.length-1]={...event,wait:c.wait+1};
    else q.push(event);
    tick(this.press,event);
    // Wait for the tip to lift or the last contact ring to land. Record
    // the finish once, independent of ink depth and the GPU dry probe.
    if(speed!==instantRate||applying)this.quietTicks=0;
    else if(++this.quietTicks>=instantTicks){
      this.dry();
      return true;
    }
    return false;
  }
  dry(){
    if(!this.wet)return;
    this.press.dry();
    this.wet=false;
    this.page.commands.push('dry');
  }
  async stock(index:number){
    if(this.page.paper===index)return;
    this.begin();
    this.page={...this.page,paper:index};
    await this.replay();
  }
  async start(plate:Plate,sample:Fill,second:string){
    this.begin();
    this.page={plate,sample,second,paper:this.page.paper,commands:[]};
    await this.replay();
  }
  async replay(){
    this.quietTicks=0;
    const page=this.page,press=this.press;
    press.stock(papers[page.paper]);
    const {recipe,powder,amount}=page.sample;
    const parts=recipe.map(p=>({ink:formula(single(p.id),powder,amount),weight:p.parts/sum(recipe)}));
    print(press,{plate:page.plate,ink:mixOf(page.sample),second:formula(single(page.second),powder==='auto'?'auto':'original'),parts});
    this.wet=page.plate!=='blank';
    let budget=0;
    for(const c of page.commands){
      if(c==='dry'){
        press.dry();this.wet=false;
      }else if('marks'in c){
        press.deposit({ink:mixOf(c.fill),marks:c.marks});this.wet=true;
      }else{
        for(let i=0;i<c.wait;i++){
          tick(press,c);
          // Bound queued work on long documents without changing the time step.
          if(++budget>=64){await press.finish();budget=0;}
        }
      }
    }
    press.draw();
    await press.finish();
  }
}

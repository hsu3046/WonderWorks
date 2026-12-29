// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {compose,fonts,type Writing} from './lettering.ts';
import {clamp,type Setup} from './brush.ts';
import {tint,type Formula} from './mix.ts';
import {all,field,on,pressed,q,setRange} from './layout.ts';

export const letterForm=()=>`
  <div class="font-grid" role="group" aria-label="Handwriting style">
    ${fonts.map(([name],i)=>`<button data-face="${i}">${name}</button>`).join('')}
  </div>
  <textarea id="words" aria-label="Text to write" maxlength="64" rows="2" spellcheck="false"></textarea>
  ${field('letter-size','Size',48,240,4)}
  <canvas id="proof" width="1200" height="900" aria-label="Handwriting preview"></canvas>
  <div id="letter-status" role="status"></div>
  <div class="bar"><button id="overprint">Add to sheet</button><button class="primary" id="write-new">Write on new sheet</button></div>`;

let choice=0,text:string=fonts[0][2],size=144;
export function letterDialog(ink:Formula,setup:Setup,canOverlay:boolean,write:(result:Writing,fresh:boolean)=>void){
  const words=q<HTMLTextAreaElement>('#words'),proof=q<HTMLCanvasElement>('#proof');
  const status=q('#letter-status'),slider=q<HTMLInputElement>('#letter-size');
  const ctx=proof.getContext('2d')!,dialog=q<HTMLDialogElement>('#dialog');
  const add=q<HTMLButtonElement>('#overprint'),fresh=q<HTMLButtonElement>('#write-new');
  const color=tint(ink.od);
  let version=0,timer=0,plan:Writing|undefined,dx=0,dy=0;
  const faces=all('[data-face]');
  words.value=text;
  const active=()=>dialog.open&&proof.isConnected;
  function render(){
    ctx.clearRect(0,0,1200,900);
    if(!plan)return;
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const [x,y,r] of plan.marks){
      ctx.moveTo(x+dx+r,y+dy);
      ctx.arc(x+dx,y+dy,r,0,2*Math.PI);
    }
    ctx.fill();
  }
  function update(){
    const id=++version;
    clearTimeout(timer);
    plan=undefined;render();add.disabled=fresh.disabled=true;
    setRange('letter-size',size,size+' px');
    faces.forEach((button,i)=>pressed(button,i===choice));
    status.textContent='Preparing strokes…';
    const current=()=>id===version&&active();
    timer=window.setTimeout(async()=>{
      try{
        const next=await compose(text,choice,size,ink,setup,current);
        if(!next||!current())return;
        plan=next;dx=dy=0;render();
        add.disabled=!canOverlay;fresh.disabled=false;
        status.textContent='Tap the preview to position the text.';
      }catch(e){
        if(current())status.textContent=e instanceof Error?e.message:'Could not prepare this text.';
      }
    },110);
  }
  proof.onpointerdown=e=>{
    if(!plan)return;
    const rect=proof.getBoundingClientRect();
    const xs=plan.marks.map(m=>m[0]),ys=plan.marks.map(m=>m[1]);
    dx=clamp((e.clientX-rect.left)*1200/rect.width-600,20-Math.min(...xs),1180-Math.max(...xs));
    dy=clamp((e.clientY-rect.top)*900/rect.height-450,20-Math.min(...ys),880-Math.max(...ys));
    render();
  };
  faces.forEach((button,i)=>button.onclick=()=>{
    if(fonts.some(f=>f[2]===text))words.value=text=fonts[i][2];
    choice=i;update();
  });
  words.oninput=()=>{text=words.value;update()};
  slider.oninput=()=>{size=slider.valueAsNumber;update()};
  function submit(newPage:boolean){
    if(!plan||!active())return;
    for(const mark of plan.marks){mark[0]+=dx;mark[1]+=dy}
    write(plan,newPage);
  }
  on('overprint',()=>submit(false));on('write-new',()=>submit(true));
  update();
}

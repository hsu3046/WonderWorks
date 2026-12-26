// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Keep the paper coordinate under the cursor or between two fingers fixed.
// This camera belongs only to the reference image, never to the live page.
type Point={x:number;y:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const between=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const limit=(v:number,bound:number)=>Math.min(bound,Math.max(-bound,v));

export function sheetZoom(view:HTMLElement,controls:HTMLElement,turn:(direction:number)=>void){
  const [less,fit,more]=controls.querySelectorAll('button');
  const pointers=new Map<number,Point>();
  const origin={x:0,y:0};
  let start:Point|null=null,moved=false;
  let image:HTMLImageElement|null=null,scale=1,x=0,y=0;
  function render(){
    if(!image?.naturalWidth||!view.clientWidth||!view.clientHeight)return;
    const ratio=Math.min(view.clientWidth/image.naturalWidth,view.clientHeight/image.naturalHeight)*scale;
    const width=image.naturalWidth*ratio,height=image.naturalHeight*ratio;
    x=limit(x,Math.max(0,(width-view.clientWidth)/2));
    y=limit(y,Math.max(0,(height-view.clientHeight)/2));
    image.style.width=width+'px';
    image.style.height=height+'px';
    image.style.transform=`translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`;
    if((scale<=1&&document.activeElement===less)||(scale>=6&&document.activeElement===more))fit.focus({preventScroll:true});
    less.disabled=scale<=1;more.disabled=scale>=6;
    fit.textContent=Math.round(scale*100)+'%';
    view.classList.toggle('enlarged',scale>1);
  }
  function zoom(target:number,from=origin,to=from){
    if(!image)return;
    const next=Math.min(6,Math.max(1,target));
    x=to.x+(x-from.x)*next/scale;
    y=to.y+(y-from.y)*next/scale;
    scale=next;render();
  }
  function position(e:MouseEvent){
    const r=view.getBoundingClientRect();
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
  }
  less.onclick=()=>zoom(scale/1.5);
  more.onclick=()=>zoom(scale*1.5);
  fit.onclick=()=>zoom(1);
  const observer=new ResizeObserver(render);
  observer.observe(view);
  view.onwheel=e=>{
    if(!image||!e.deltaY)return;
    e.preventDefault();
    const amount=e.deltaY*(e.deltaMode===1?16:1);
    zoom(scale*Math.exp(-limit(amount,180)*.0035),position(e));
  };
  view.onpointerdown=e=>{
    if(!image||e.button!==0||pointers.size>=2)return;
    const pt=position(e);
    view.setPointerCapture(e.pointerId);
    if(!pointers.size){start=pt;moved=false}else start=null;
    pointers.set(e.pointerId,pt);
  };
  view.onpointermove=e=>{
    const last=pointers.get(e.pointerId);
    if(!last)return;
    const pt=position(e);
    if(start&&distance(start,pt)>5)moved=true;
    pointers.set(e.pointerId,pt);
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==pt)!;
      zoom(scale*distance(other,pt)/Math.max(1,distance(other,last)),between(other,last),between(other,pt));
    }else if(scale>1&&(!start||moved))zoom(scale,last,pt);
  };
  view.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||!start)return;
    const pt=position(e),dx=pt.x-start.x,dy=pt.y-start.y;
    start=null;
    if(scale===1&&Math.abs(dx)>55&&Math.abs(dx)>1.7*Math.abs(dy))turn(dx<0?1:-1);
    else if(!moved&&Math.hypot(dx,dy)<6)zoom(scale===1?2.5:1,pt);
  };
  view.onlostpointercapture=view.onpointercancel=e=>{
    if(pointers.delete(e.pointerId))start=null;
  };
  return {
    show(next:HTMLImageElement|null){
      pointers.clear();start=null;image=next;
      scale=1;x=0;y=0;
      view.classList.toggle('is-photo',!!next);
      view.classList.remove('enlarged');
      if(!next)fit.textContent='100%';
      render();
    },
    key(key:string){
      if(!image)return false;
      if(key==='+'||key==='=')zoom(scale*1.5);
      else if(key==='-')zoom(scale/1.5);
      else if(key==='0')zoom(1);
      else if(scale>1&&key.startsWith('Arrow')){
        x+=key==='ArrowLeft'?72:key==='ArrowRight'?-72:0;
        y+=key==='ArrowUp'?72:key==='ArrowDown'?-72:0;
        render();
      }else return false;
      return true;
    },
    disconnect(){observer.disconnect()}
  };
}

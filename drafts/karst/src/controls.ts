// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {walkKeys} from '../runtime/walk-keys';
import {button,byId,type Hud} from './hud';
import {clamp,type Input} from './route';

interface Actions {
  ready:()=>boolean;
  look:(x:number,y:number)=>void;
  aim:(x:number,y:number)=>void;
  tap:(x:number,y:number)=>void;
  wheel:(units:number)=>void;
  restart:(centre:boolean)=>void;
  invalidate:()=>void;
}

/** Pointer capture is per finger. The left thumb can steer at the same time
 * as the other hand looks around or holds one of the two vertical controls. */
export function controls(hud:Hud,canvas:HTMLCanvasElement,action:Actions){
  const {ready,invalidate}=action;
  const keys=walkKeys({
    ready, begin:invalidate, play:()=>hud.onPause(),
    aim:{tap:.024,slow:.71,fast:1.97,wait:.17,rise:.54,nod:.76},
    fast:'+','steady':'-',say:text=>hud.say(text==='+'?hud.t.fast:hud.t.slow),
  });
  const held=new Set<string>();
  const pointers=new Map<number,{x:number;y:number;dx:number;dy:number;walk:boolean;drag:boolean}>();
  let walking=-1, side=0,ahead=0,turnH=0,turnV=0;
  const ring=byId('walk'), stick=ring.querySelector('i')!;
  const eventToNdc=(x:number,y:number,handle=action.tap)=>{
    const r=canvas.getBoundingClientRect();
    handle(clamp((x-r.left)*2/r.width-1,-1,1),clamp(1-(y-r.top)*2/r.height,-1,1));
  };
  // Track the light even with no button down. Touch is reserved for
  // steering. A mouse can remain over a HUD icon while switching the lamp.
  const aim=(e:PointerEvent)=>{
    if(ready() && e.pointerType==='mouse')eventToNdc(e.clientX,e.clientY,action.aim);
  };
  window.addEventListener('pointermove',aim);
  window.addEventListener('pointerdown',aim);
  document.documentElement.addEventListener('pointerleave',e=>{
    if(e.pointerType==='mouse')action.aim(0,0);
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!ready() || e.button!==0)return;
    canvas.focus({preventScroll:true});
    const walk=e.pointerType==='touch' && walking<0 && e.clientX<innerWidth*.43;
    if(walk) walking=e.pointerId;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,dx:0,dy:0,walk,drag:false});
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const anchor=pointers.get(e.pointerId);
    if(!ready() || !anchor)return;
    const dx=e.clientX-anchor.x,dy=e.clientY-anchor.y,d=Math.hypot(dx,dy);
    if(d<(e.pointerType==='touch'?7:3) && !anchor.drag)return;
    anchor.drag=true;
    hud.experienced();
    if(anchor.walk){
      side=dx/Math.max(d,44);
      ahead=-dy/Math.max(d,44);
      ring.hidden=false;
      ring.style.left=anchor.x+'px';
      ring.style.top=anchor.y+'px';
      stick.style.transform='translate('+side*37+'px,'+(-ahead*37)+'px)';
    }else{
      canvas.classList.add('drag');
      const k=(e.pointerType==='touch'?2.15:1.85)/Math.max(340,Math.min(canvas.clientWidth,canvas.clientHeight));
      action.look((dx-anchor.dx)*k,-(dy-anchor.dy)*k);
      anchor.dx=dx;anchor.dy=dy;
    }
    invalidate();
  });
  function end(e:PointerEvent){
    const p=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(!p)return;
    if(p.walk){walking=-1;side=ahead=0;ring.hidden=true;}
    if(!p.drag && e.type==='pointerup' && ready())eventToNdc(e.clientX,e.clientY);
    if(!pointers.size)canvas.classList.remove('drag');
    invalidate();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(event,end);
  canvas.addEventListener('wheel',e=>{
    if(!ready() || e.ctrlKey || e.metaKey || !e.deltaY)return;
    e.preventDefault();
    const scale=e.deltaMode===1?.36:e.deltaMode===2?4:.012;
    hud.experienced();
    action.wheel(clamp(e.deltaY*scale,-9,9));
    invalidate();
  },{passive:false});
  for(const [id,code] of [['ascend','rise'],['descend','sink']]){
    const el=button(id);
    el.addEventListener('pointerdown',e=>{
      if(!ready())return;
      el.setPointerCapture(e.pointerId);
      held.add(code);
      hud.experienced();
      invalidate();
    });
    const up=()=>{held.delete(code);invalidate();};
    for(const event of ['lostpointercapture','pointercancel','pointerup'])el.addEventListener(event,up);
    el.addEventListener('click',e=>{
      if(e.detail===0){held.add(code);invalidate();window.setTimeout(up,266);}
    });
  }
  window.addEventListener('keydown',e=>{
    if(e.isComposing || e.ctrlKey || e.altKey || e.metaKey || !ready())return;
    const target=e.target as HTMLElement;
    if(target.closest?.('input,select,textarea,[contenteditable]'))return;
    if(e.repeat)return;
    if(e.key==='?' || e.code==='F1') { e.preventDefault(); hud.open(false); return; }
    switch(e.code){
      case 'KeyB': hud.branch();break;
      case 'KeyL': hud.onLamp(); break;
      case 'KeyM': button('sound').click();break;
      case 'KeyT': hud.onTour();break;
      case 'KeyN': hud.open(true);break;
      case 'KeyC': hud.onShot();break;
      case 'KeyH': hud.toggleHidden();break;
      case 'KeyF': hud.full();break;
      case 'KeyR': action.restart(true);break;
      case 'Home': action.restart(false);break;
      case 'Escape': if(hud.hidden)hud.toggleHidden();else release();break;
      case 'KeyQ': case 'KeyE': held.add(e.code); break;
      case 'KeyA': case 'KeyS': case 'KeyW': case 'KeyD':
      case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown': break;
      case 'Enter': if(target===canvas) hud.onTour(); else return; break;
      default:return;
    }
    e.preventDefault();
    hud.experienced();
    invalidate();
  });
  window.addEventListener('keyup',e=>{held.delete(e.code);});
  function release(){
    keys.release();
    held.clear();
    walking=-1;
    ring.hidden=true;
    pointers.clear();
    canvas.classList.remove('drag');
    side=ahead=turnH=turnV=0;
  }
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  return {
    release,
    get looking(){return Boolean(turnH||turnV);},
    update(dt:number):Input{
      [turnH,turnV]=keys.look(dt);
      if(turnH||turnV)action.look(-turnH,turnV);
      const rise=Number(held.has('KeyE')||held.has('rise'))-Number(held.has('KeyQ')||held.has('sink'));
      return {ahead:keys.ahead+ahead,side:keys.side+side,fast:keys.fast,rise};
    },
  };
}

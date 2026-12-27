// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { createDraft } from '../runtime/draft.ts';
import { kinds, prizes, type Kind } from './prizes.ts';
import { clamp, type Win } from './machine.ts';
import type { Wardrobe } from './fabric.ts';

const node=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
type Keepsakes = Partial<Record<Kind,{count:number;scale:number;mass:number}>>;

export function clean(value:unknown):Keepsakes {
  const bag:Keepsakes={};
  if(typeof value!=='object'||!value)return bag;
  for(const kind of kinds){
    const win=(value as Keepsakes)[kind];
    if(!win||!Number.isSafeInteger(win.count)||win.count<1||
      !Number.isFinite(win.scale)||win.scale<.4||win.scale>1.7||
      !Number.isFinite(win.mass)||win.mass<.006||win.mass>.5)continue;
    bag[kind]={count:win.count,scale:win.scale,mass:win.mass};
  }
  return bag;
}
export function specs(kind:Kind,scale:number,mass:number) {
  return '약 '+Math.round(prizes[kind].length*scale/10)+' cm · '+Math.round(mass*1000)+' g';
}

function table(wardrobe:Wardrobe) {
  const canvas=node<HTMLCanvasElement>('turntable');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setSize(640,640,false);
  renderer.setClearColor(0xffffff,0);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.12,.12,.12,-.12,.02,2);
  const key=new T.DirectionalLight(0xffeee8,1.72),side=new T.DirectionalLight(0xffe1d7,.75);
  key.position.set(-.32,.61,.68);side.position.set(.55,.11,-.33);
  scene.add(key,side,new T.HemisphereLight(0xf1f6ff,0xffdcd0,1.04));
  const models=new Map(kinds.map(k=>[k,wardrobe.stitch(k)]));
  let current:Kind='rabbit',yaw=0,pitch=.105,pointer=-1,px=0,py=0;
  function render(){
    const obj=models.get(current)!.obj;
    obj.rotation.y=yaw;
    camera.position.set(0,Math.sin(pitch),Math.cos(pitch));
    const center=current==='rabbit'?.024:.004;
    camera.position.y+=center;
    camera.lookAt(0,center,0);
    camera.zoom=current==='seal'?.90:current==='rabbit'?.955:current==='chick'?1.32:1.14;
    camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function show(k:Kind) {
    scene.remove(models.get(current)!.obj);
    current=k;scene.add(models.get(current)!.obj);
    yaw=.18;pitch=.105;render();
  }
  const squeeze=node<HTMLButtonElement>('squeeze');
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  const point=new T.Vector3(),inward=new T.Vector3(),direction=new T.Vector3();
  let hold='',last=0,began=0,releaseAt=0,frame=0;
  let gesture:'pending'|'turn'|'press'='pending',touched=0,pressure=0,local=false;
  function animate(time:number) {
    const filling=models.get(current)!.filling;
    const dt=clamp((time-last)/1000,0,.05);
    const down=!!hold||time<releaseAt;
    if(local)filling.touch(point,inward,down?pressure:0,dt);
    else filling.squeeze(down,dt,(time-began)/1000,current);
    last=time;
    if(!hold&&time-releaseAt>500) {
      frame=0;filling.reset();render();return;
    }
    render();frame=requestAnimationFrame(animate);
  }
  function push(source:string) {
    if(hold)return;
    local=source==='finger';
    hold=source;squeeze.ariaPressed=String(!local);began=performance.now();
    if(!frame){last=began;frame=requestAnimationFrame(animate);}
  }
  function letGo(source:string) {
    if(!hold||source!==hold)return;
    hold='';squeeze.ariaPressed='false';
    releaseAt=Math.max(began+(local?150:210),performance.now());
  }
  function stop() {
    if(frame)cancelAnimationFrame(frame);
    hold='';frame=0;squeeze.ariaPressed='false';pointer=-1;releaseAt=0;
    models.get(current)!.filling.reset();
  }
  squeeze.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    event.preventDefault();squeeze.setPointerCapture(event.pointerId);push('p'+event.pointerId);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const){
    squeeze.addEventListener(event,e=>letGo('p'+e.pointerId));
  }
  squeeze.addEventListener('keydown',event=>{
    if(event.code==='Space'||event.code==='Enter'){
      event.preventDefault();if(!event.repeat)push(event.code);
    }
  });
  squeeze.addEventListener('keyup',event=>letGo(event.code));
  squeeze.addEventListener('click',event=>{if(!event.detail){push('tap');letGo('tap');}});
  squeeze.addEventListener('blur',()=>{if(!local)letGo(hold);});
  for(const surface of [squeeze,canvas])surface.addEventListener('contextmenu',event=>event.preventDefault());
  window.addEventListener('blur',()=>{letGo(hold);pointer=-1;});
  node('collection').addEventListener('close',stop);
  stop();
  function findCloth(e:PointerEvent){
    const rect=canvas.getBoundingClientRect();
    ndc.set(2*(e.clientX-rect.x)/rect.width-1,1-2*(e.clientY-rect.y)/rect.height);
    ray.setFromCamera(ndc,camera);
    const obj=models.get(current)!.obj;
    const hit=ray.intersectObject(obj,false)[0];
    if(!hit){pressure=0;return false;}
    obj.worldToLocal(point.copy(hit.point));
    direction.copy(ray.ray.direction).applyQuaternion(obj.quaternion.clone().invert());
    // Average the finger direction with the local normal at a grazing angle.
    inward.copy(hit.normal??hit.face!.normal).negate().lerp(direction,.65).normalize();
    pressure=e.pointerType==='pen'?.45+.55*e.pressure:1;
    return true;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer!==-1)return;
    e.preventDefault();
    pointer=e.pointerId;px=e.clientX;py=e.clientY;canvas.setPointerCapture(pointer);
    gesture='pending';touched=performance.now();
    if(!hold&&findCloth(e))push('finger');
    else gesture='turn';
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    if(gesture==='pending'){
      if(Math.hypot(e.clientX-px,e.clientY-py)<5)return;
      gesture=performance.now()-touched<185?'turn':'press';
      if(gesture==='turn'){letGo('finger');releaseAt=0;}
    }
    if(gesture==='press'){findCloth(e);return;}
    yaw+=(e.clientX-px)*.018;pitch=clamp(pitch+(e.clientY-py)*.012,-1.38,1.38);
    px=e.clientX;py=e.clientY;render();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const){
    canvas.addEventListener(event,e=>{if(pointer===e.pointerId){letGo('finger');pointer=-1;}});
  }
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowRight':yaw+=.24;break;
      case 'ArrowLeft':yaw-=.24;break;
      case 'ArrowUp':pitch=clamp(pitch+.2,-1.38,1.38);break;
      case 'ArrowDown':pitch=clamp(pitch-.2,-1.38,1.38);break;
      default:return;
    }
    e.preventDefault();render();
  });
  return {
    show,stop,
    photo(k:Kind) {
      const thumb=document.createElement('canvas');
      thumb.width=thumb.height=272;
      show(k);
      thumb.getContext('2d')!.drawImage(canvas,0,0,272,272);
      thumb.setAttribute('aria-hidden','true');
      return thumb;
    },
    dispose(){stop();for(const model of models.values())model.dispose();renderer.dispose();},
  };
}

export function collection(wardrobe:Wardrobe,notify:(message:string)=>void) {
  let bag:Keepsakes={};
  const storage=createDraft({work:'plush-parlor',read:()=>bag,validate:clean,delay:80,
    onError:()=>notify('이 브라우저에서는 보관함을 저장할 수 없어요. 탭을 열어 두세요.')});
  bag=storage.load()??{};
  let shelf:ReturnType<typeof table>|undefined;
  const cards=node('cards'),tableView=node('inspection'),hint=node('collection-hint');
  const items=new Map<Kind,{button:HTMLButtonElement;count:HTMLElement;star:SVGSVGElement}>();
  let selected:Kind|undefined;
  function update() {
    const total=Object.values(bag).reduce((sum,entry)=>sum+entry.count,0);
    node('total').textContent=String(total);
    node('bag').ariaLabel='인형 보관함, '+total+'개';
    node('distinct').textContent=Object.keys(bag).length+' / '+kinds.length;
    for(const [kind,{count,star}] of items) {
      count.textContent=bag[kind]?bag[kind]!.count+'개 획득':'미획득';
      count.classList.toggle('won',!!bag[kind]);
      star.style.display=bag[kind]?'':'none';
    }
  }
  function take(win:Win) {
    const {kind,scale,mass}=win;
    bag[kind]={scale,mass,count:(bag[kind]?.count??0)+1};
    update();storage.save();
  }
  function inspect(k:Kind){
    if(!shelf)return;
    selected=k;
    const p=prizes[k],win=bag[k];
    cards.hidden=hint.hidden=true;tableView.hidden=false;
    node('specimen').textContent=p.label;
    node('measure').textContent=(win?'최근 획득 · '+specs(k,win.scale,win.mass):'전시용 견본 · '+specs(k,1,p.mass))+'\n인형을 꾹 누르거나 밀어서 돌려 보세요.';
    node('turntable').style.backgroundColor=p.color+'65';
    shelf.show(k);node('turntable').focus({preventScroll:true});
  }
  function list(){
    shelf?.stop();
    tableView.hidden=true;
    cards.hidden=hint.hidden=false;
    if(selected)items.get(selected)?.button.focus({preventScroll:true});
    selected=undefined;
  }
  function open(){
    list();
    if(!shelf){
      shelf=table(wardrobe);
      for(const k of kinds){
        const p=prizes[k],button=document.createElement('button'),title=document.createElement('span');
        const count=document.createElement('small');
        const star=document.createElementNS('http://www.w3.org/2000/svg','svg');
        const icon=document.createElementNS(star.namespaceURI,'use');
        icon.setAttribute('href','#i-star');star.append(icon);star.setAttribute('aria-hidden','true');
        title.textContent=p.label;
        button.style.setProperty('--tint',p.color+'83');
        button.append(shelf.photo(k),title,count,star);
        button.addEventListener('click',()=>inspect(k));
        cards.append(button);items.set(k,{button,count,star});
      }
    }
    update();
  }
  node('all').addEventListener('click',list);
  node('collection').addEventListener('cancel',event=>{if(selected){event.preventDefault();list();}});
  update();
  return {take,open,dispose:()=>shelf?.dispose()};
}

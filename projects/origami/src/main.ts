// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createCue } from '../../shared/runtime/sound';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createFlight, flightDuration } from './crane/flight.ts';
import { models, validateDraft } from './models.ts';
import { createDraft } from '../../shared/runtime/draft.ts';
import { lessonSteps, durationSeconds } from './crane/lesson.ts';
import { paperFrame, locate, foldCount } from './crane/view.ts';
import type { Model, Pattern } from './models.ts';
import { paperTexture } from './paper.ts';
import './style.css';
function get<T extends HTMLElement>(id:string):T{const e=document.getElementById(id);if(!e)throw Error(`Missing ${id}`);return e as T;}
const stage=get('stage'),loading=get('loading'),progress=get<HTMLInputElement>('progress'),play=get<HTMLButtonElement>('play');
const status=get('status');let statusTimer=0;
function announce(text:string){status.textContent=text;clearTimeout(statusTimer);statusTimer=window.setTimeout(()=>status.textContent='',4500);}
const colors=[['朱 · Vermilion','#b63828'],['藍 · Indigo','#304d65'],['苔 · Moss','#697659'],['藤 · Wisteria','#8c809e'],['金 · Gold','#b59a59'],['墨 · Ink','#424845']];
let model:Model=models[0]!,pattern:Pattern='asanoha',color=colors[0]![1]!,value=0,playing=false,speed=1;
// Nothing is saved until the visitor changes something.
let opened=false;
const draft=createDraft({work:'origami',read:()=>({color,pattern,value}),validate:validateDraft,onError:announce});
let renderer:THREE.WebGLRenderer|undefined;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false});}catch{loading.textContent='The 3D view is unavailable. Try a browser that supports WebGL.';}
if(renderer)start(renderer);
function start(renderer:THREE.WebGLRenderer){
 renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 // The lamp and paper stay fixed while the visitor orbits a paused fold.
 renderer.shadowMap.autoUpdate=false;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 stage.prepend(renderer.domElement);
 const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(32,1,.1,60);camera.position.set(4.3,3.4,-5.6);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.3,0);controls.enableDamping=false;controls.enablePan=false;controls.minDistance=3.6;controls.maxDistance=11;controls.minPolarAngle=.15;controls.maxPolarAngle=Math.PI*.85;controls.rotateSpeed=.65;controls.zoomSpeed=.7;controls.update();controls.saveState();
 scene.add(new THREE.HemisphereLight(0xf7f3e6,0x697667,2.0));
 const light=new THREE.DirectionalLight(0xfff4df,3.0);light.position.set(-3,7,4);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-5;light.shadow.camera.right=5;light.shadow.camera.top=5;light.shadow.camera.bottom=-5;light.shadow.normalBias=.025;light.shadow.bias=-.00015;light.shadow.radius=3;scene.add(light);
 const fill=new THREE.DirectionalLight(0xe8efff,1);fill.position.set(4,2,-4);scene.add(fill);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.14}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.05;floor.receiveShadow=true;scene.add(floor);
 const group=new THREE.Group();group.position.y=.2;scene.add(group);
 const materials=[new THREE.MeshStandardMaterial({roughness:.94,side:THREE.FrontSide}),new THREE.MeshStandardMaterial({roughness:.94,side:THREE.BackSide})];
 let geometry=new THREE.BufferGeometry(),wireGeometry=new THREE.BufferGeometry();
 const front=new THREE.Mesh(geometry,materials[0]),back=new THREE.Mesh(geometry,materials[1]);front.castShadow=back.castShadow=true;front.receiveShadow=back.receiveShadow=false;group.add(front,back);
 for(const material of materials){material.onBeforeCompile=shader=>{shader.vertexShader='attribute float layerDepth;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z -= layerDepth * 0.0000007 * gl_Position.w;');};}
 const wire=new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:0x493c2a,transparent:true,opacity:.48}));group.add(wire);
 let frame=0,last=0,contextLost=false,geometryDirty=true;
 function request(){if(!frame&&!document.hidden&&!contextLost)frame=requestAnimationFrame(render);}
 let paper:ReturnType<typeof paperTexture>;
 function updateMaterial(){
  // Both faces are printed on the same stock and share one GPU texture.
  land();
  paper=paperTexture(color,pattern);geometryDirty=true;
  materials[0].map?.dispose();
  materials.forEach(m=>{m.map=paper.texture;m.needsUpdate=true;});request();
 }
 const hinge=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xfff4d4,dashSize:.054,gapSize:.032,transparent:true,opacity:.95,depthTest:false}));group.add(hinge);
 function replaceAttribute(g:THREE.BufferGeometry,name:string,data:Float32Array,size:number){
  const old=g.getAttribute(name);if(old&&old.array.length===data.length){(old.array as Float32Array).set(data);old.needsUpdate=true;}else g.setAttribute(name,new THREE.BufferAttribute(data,size));
 }
 function rebuild(){geometryDirty=true;request();}
 function updateGeometry(){
  const data=paperFrame(value);
  paper.setMarks(data.marks);
  replaceAttribute(geometry,'position',data.positions,3);replaceAttribute(geometry,'uv',data.uv,2);replaceAttribute(geometry,'layerDepth',data.depth,1);
  replaceAttribute(geometry,'normal',data.normals,3);geometry.computeBoundingSphere();front.geometry=back.geometry=geometry;
  replaceAttribute(wireGeometry,'position',data.edges,3);wireGeometry.computeBoundingSphere();wire.geometry=wireGeometry;
  replaceAttribute(hinge.geometry,'position',data.crease,3);hinge.geometry.computeBoundingSphere();hinge.computeLineDistances();hinge.visible=value<1&&data.fraction<.1;
  // The finishing mesh has no rank offsets. Keep its coincident edges subtle.
  wire.material.opacity=data.step<38 ? .48 : .14;
  renderer.shadowMap.needsUpdate=true;
  geometryDirty=false;
 }
 // The finale has its own clock. Keep the lesson at 100% and leave
 // the inspection camera, paper and fold geometry untouched.
 const fly=get<HTMLButtonElement>('flight');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let flock:ReturnType<typeof createFlight>|undefined;
 let flightTime:number|undefined;
 function land(){
  if(flightTime===undefined)return;
  renderer.shadowMap.needsUpdate=true;
  flightTime=undefined;
  if(flock)flock.root.visible=false;
  group.visible=true;
  floor.material.opacity=.14;
  stage.classList.remove('flying');
  stage.style.removeProperty('opacity');
  stage.parentElement!.style.removeProperty('--sky');
  fly.textContent='Take flight';
  request();
 }
 function launch(){
  if(!flock){flock=createFlight();scene.add(flock.root);}
  flock.start(camera,group.position,paper.texture);
  group.visible=false;
  stage.classList.add('flying');
  fly.textContent='Land';
  flightTime=0;
  request();
 }
 function animateFlight(dt:number){
  if(flightTime===undefined)return;
  const waiting=flightTime<0;
  flightTime+=dt;
  if(flightTime<0)return;
  if(waiting)launch();
  renderer.shadowMap.needsUpdate=true;
  if(flightTime>=flightDuration){land();return;}
  const sky=THREE.MathUtils.smoothstep(flightTime,0,1.6)*(1-THREE.MathUtils.smoothstep(flightTime,8.45,flightDuration));
  stage.parentElement!.style.setProperty('--sky',String(sky));
  floor.material.opacity=.14*(1-sky);
  if(flightTime>9.1){
   flock!.root.visible=false;
   group.visible=true;
   stage.classList.remove('flying');
   stage.style.opacity=String(THREE.MathUtils.smoothstep(flightTime,9.1,flightDuration));
  }else flock!.update(camera,flightTime);
 }
 fly.addEventListener('click',()=>{if(flightTime!==undefined&&flightTime>=0)land();else launch();});
 controls.addEventListener('start',land);
 reduced.addEventListener('change',land);
 let lastStep=-1,lastPercent=-1,lastPlayState="";
 function ui(){
  if(opened)draft.save();
  const position=Math.round(value*1000),percent=Math.round(value*100);
  if(progress.valueAsNumber!==position)progress.value=String(position);
  if(percent!==lastPercent){lastPercent=percent;get('percent').textContent=`${percent}%`;}
  const playState=playing?'playing':value>=1?'finished':'paused';
  if(lastPlayState!==playState){
   lastPlayState=playState;
   play.innerHTML=playing?'Pause <span>Ⅱ</span>':value>=1?'Replay <span>▶</span>':'Play <span>▶</span>';
   play.setAttribute('aria-pressed',String(playing));
  }
  const step=value>=1?foldCount:locate(value).index;
  if(step===lastStep)return;
  land();
  lastStep=step;
  fly.hidden=value<1;
  if(value===1&&!reduced.matches)flightTime=-1.5;
  const current=locate(value);get('phase').textContent=value>=1?'Finished crane':`${String(current.index+1).padStart(2,'0')} / ${foldCount} · ${lessonSteps[current.index]!.name}`;
  get('fold-detail').textContent=lessonSteps[current.index]!.detail;
  get('fold-quality').textContent=lessonSteps[current.index]!.approximate?'Simplified motion':'Folding guide';
 }
 const crease = createCue('#capture', mix => {
  mix.burst({filter:'bandpass',hz:1800+Math.random()*550,to:5600,level:.3,attack:.045,length:.27});
  mix.burst({hz:920,to:240,level:.2,delay:.084,length:.12});
 });
 let lastFold=0;
 function render(now:number){
  frame=0;const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  if(playing){value=Math.min(1,value+dt*speed/durationSeconds);geometryDirty=true;if(value===1)playing=false;ui();}
  const fold=Math.floor(value*foldCount+1e-5);
  if(fold!==lastFold){lastFold=fold;crease();}
  if(geometryDirty)updateGeometry();animateFlight(dt);renderer.render(scene,camera);if(stage.dataset.ready!=='true'){loading.classList.add('hidden');stage.dataset.ready='true';}
  if(playing||flightTime!==undefined)request();else last=0;
 }
 controls.addEventListener('change',request);
 const observer=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,2));camera.aspect=w/h;camera.fov=Math.min(55,(w<500?42:32)*Math.max(1,.85/camera.aspect));camera.updateProjectionMatrix();const narrow=w<500;controls.touches.ONE=narrow?null:THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;renderer.domElement.style.touchAction=narrow?"pan-y":"none";stage.style.touchAction=narrow?"pan-y":"none";const hint=document.querySelector(".stage-tools span");if(hint)hint.textContent=narrow?"Two fingers to rotate or zoom":"Drag to rotate · Scroll to zoom";request();});observer.observe(stage);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;}else request();});
 renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;cancelAnimationFrame(frame);frame=0;loading.classList.remove('hidden');loading.textContent='The 3D view was interrupted. Please reload the page.';});
 const duration=document.querySelector('.duration');if(duration)duration.textContent=`${foldCount} steps · ${Math.floor(durationSeconds/60)}m ${durationSeconds%60}s`;
 const kept=draft.load();if(kept)pattern=kept.pattern;
 get('models').innerHTML=models.filter(m=>m.id==='crane').map((m,i)=>`<button class="model" data-model="${m.id}" aria-pressed="${i===0}" aria-label="Select ${m.label}"><svg viewBox="0 0 54 52" aria-hidden="true"><path d="${m.icon}"/></svg><span><b lang="ja">${m.jp}</b><small>${m.label}</small></span></button>`).join('');
 function setModel(m:Model){model=m;playing=false;value=0;camera.position.set(0,7.85,3.2);controls.target.set(0,.3,0);controls.update();controls.saveState();get('japanese').textContent=m.jp;get('description').textContent=m.description;document.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===m.id)));rebuild();ui();}
 document.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.addEventListener('click',()=>{const selected=models.find(m=>m.id===b.dataset.model);if(selected)setModel(selected);}));
 get('colors').innerHTML=colors.map(([name,hex],i)=>`<button class="color" style="--swatch:${hex}" data-color="${hex}" aria-label="${name}" aria-pressed="${i===0}"></button>`).join('');
 function setColor(hex:string,name:string){color=hex;if(opened)draft.save();get('color-name').textContent=name;get<HTMLInputElement>('custom').value=hex;document.querySelectorAll<HTMLButtonElement>('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===hex)));updateMaterial();}
 document.querySelectorAll<HTMLButtonElement>('[data-color]').forEach(b=>b.addEventListener('click',()=>setColor(b.dataset.color!,b.getAttribute('aria-label')!)));
 get<HTMLInputElement>('custom').addEventListener('input',e=>setColor((e.target as HTMLInputElement).value,'Custom colour'));
 function choices<T extends string>(id:string,options:readonly (readonly [T,string])[],initial:T,onChange:(v:T)=>void){
  const parent=get(id);for(const [id,label]of options){const button=document.createElement('button');button.textContent=label;button.dataset.value=id;button.setAttribute('aria-pressed',String(id===initial));button.addEventListener('click',()=>{parent.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));onChange(id);});parent.append(button);}
 }
 choices<Pattern>('patterns',[['plain','Plain'],['asanoha','麻の葉'],['seigaiha','青海波']],pattern,p=>{pattern=p;draft.save();updateMaterial();});
 get('shapes').innerHTML='<span class=paper-square>□ One square sheet</span>';get('shape-note').textContent='Start with a square, ideally 15 × 15 cm.';
 progress.addEventListener('input',()=>{playing=false;value=Number(progress.value)/1000;geometryDirty=true;ui();request();});
 play.addEventListener('click',()=>{if(value>=1)value=0;playing=!playing;geometryDirty=true;ui();request();});
 function step(direction:number){playing=false;value=Math.max(0,Math.min(1,(direction>0?Math.floor(value*foldCount+1e-5)+1:Math.ceil(value*foldCount-1e-5)-1)/foldCount));geometryDirty=true;ui();request();}
 get('prev').addEventListener('click',()=>step(-1));get('next').addEventListener('click',()=>step(1));
 document.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(button=>button.addEventListener('click',()=>{playing=false;value=(button.dataset.jump==='end'?foldCount:Number(button.dataset.jump))/foldCount;geometryDirty=true;ui();request();}));
 get('speed').addEventListener('click',()=>{speed=speed===1?2:speed===2?5:speed===5?10:1;get('speed').textContent=`${speed}×`;});
 get('reset').addEventListener('click',()=>{land();controls.reset();request();});
 stage.addEventListener('keydown',e=>{land();if(e.key.toLowerCase()==='r'){controls.reset();request();return;}if(!e.key.startsWith('Arrow'))return;e.preventDefault();const offset=camera.position.clone().sub(controls.target);const spherical=new THREE.Spherical().setFromVector3(offset);spherical.theta+=e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0;spherical.phi=THREE.MathUtils.clamp(spherical.phi+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),.15,Math.PI*.85);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));controls.update();request();});
 get('capture').addEventListener('click',()=>{
  try{
   land();
   if(contextLost)throw Error('Please reload the 3D view.');if(geometryDirty)updateGeometry();renderer.render(scene,camera);
   const canvas=document.createElement('canvas');canvas.width=renderer.domElement.width;canvas.height=renderer.domElement.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Unable to create the image.');
   ctx.fillStyle='#dce0d9';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(renderer.domElement,0,0);ctx.fillStyle='#656f62';ctx.font=`${Math.round(canvas.width*.018)}px serif`;ctx.fillText(`${model.jp} / ORI — © 2026 AIB Inc.`,canvas.width*.05,canvas.height*.94);
   canvas.toBlob(blob=>{if(!blob){announce('Unable to save the image. Please try again.');return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`ori-${model.id}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);announce('Image saved.');},'image/png');
  }catch(error){announce(error instanceof Error?error.message:'Unable to save the image.');}
 });
 const sources=get<HTMLDialogElement>('sources');get('about').addEventListener('click',()=>{land();playing=false;ui();sources.showModal();});get('close').addEventListener('click',()=>sources.close());
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);frame=0;last=0;});window.addEventListener('pageshow',request);
 if(kept)setColor(kept.color,colors.find(([,hex])=>hex===kept.color)?.[0]??'Custom colour');else updateMaterial();
 setModel(model);
 if(kept){
  value=kept.value;ui();rebuild();
  // A crane finished on an earlier visit should not take off by itself.
  land();
  announce('Welcome back. Your paper is just as you left it.');
 }
 opened=true;request();
}

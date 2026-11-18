// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { models } from './models.ts';
import { lessonSteps, durationSeconds } from './crane/lesson.ts';
import { paperFrame, locate, foldCount } from './crane/view.ts';
import type { Model, Pattern } from './models.ts';
import { paperTexture } from './paper.ts';
import './style.css';
function get<T extends HTMLElement>(id:string):T{const e=document.getElementById(id);if(!e)throw Error(`Missing ${id}`);return e as T;}
const stage=get('stage'),loading=get('loading'),progress=get<HTMLInputElement>('progress'),play=get<HTMLButtonElement>('play');
const status=get('status');let statusTimer=0;
function announce(text:string){status.textContent=text;clearTimeout(statusTimer);statusTimer=window.setTimeout(()=>status.textContent='',4500);}
const colors=[['朱 · 주홍','#b63828'],['藍 · 남색','#304d65'],['苔 · 이끼','#697659'],['藤 · 등꽃','#8c809e'],['金 · 금빛','#b59a59'],['墨 · 먹색','#424845']];
let model:Model=models[0]!,pattern:Pattern='asanoha',color=colors[0]![1]!,value=0,playing=false,speed=1;
let renderer:THREE.WebGLRenderer|undefined;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false});}catch{loading.textContent='3D 화면을 열 수 없습니다. WebGL을 지원하는 브라우저에서 다시 열어 주세요.';}
if(renderer)start(renderer);
function start(renderer:THREE.WebGLRenderer){
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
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
 const wire=new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:0x493c2a,transparent:true,opacity:.14}));group.add(wire);
 let frame=0,last=0,contextLost=false,geometryDirty=true;
 function request(){if(!frame&&!document.hidden&&!contextLost)frame=requestAnimationFrame(render);}
 function updateMaterial(){
  materials.forEach(m=>{m.map?.dispose();m.map=paperTexture(color,pattern);m.needsUpdate=true;});request();
 }
 const hinge=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xb4432b,dashSize:.045,gapSize:.025,transparent:true,opacity:.7,depthTest:false}));group.add(hinge);
 function replaceAttribute(g:THREE.BufferGeometry,name:string,data:Float32Array,size:number){
  const old=g.getAttribute(name);if(old&&old.array.length===data.length){(old.array as Float32Array).set(data);old.needsUpdate=true;}else g.setAttribute(name,new THREE.BufferAttribute(data,size));
 }
 function rebuild(){geometryDirty=true;request();}
 function updateGeometry(){
  const data=paperFrame(value);
  replaceAttribute(geometry,'position',data.positions,3);replaceAttribute(geometry,'uv',data.uv,2);replaceAttribute(geometry,'layerDepth',data.depth,1);
  geometry.computeVertexNormals();geometry.computeBoundingSphere();front.geometry=back.geometry=geometry;
  replaceAttribute(wireGeometry,'position',data.edges,3);wireGeometry.computeBoundingSphere();wire.geometry=wireGeometry;
  replaceAttribute(hinge.geometry,'position',data.crease,3);hinge.geometry.computeBoundingSphere();hinge.computeLineDistances();hinge.visible=value<1&&data.fraction<.1;
  wire.material.opacity=.1;geometryDirty=false;
 }
 function ui(){
  progress.value=String(Math.round(value*1000));get('percent').textContent=`${Math.round(value*100)}%`;
  const current=locate(value);get('phase').textContent=value>=1?'완성 · 날개를 펼친 학':`${String(current.index+1).padStart(2,'0')} / ${foldCount} · ${lessonSteps[current.index]!.name}`;
  get('fold-detail').textContent=lessonSteps[current.index]!.detail;
  get('fold-quality').textContent=lessonSteps[current.index]!.approximate?'참고 동작 · 경로 단순화':'접기 과정';
  play.innerHTML=playing?'잠시 멈춤 <span>Ⅱ</span>':value>=1?'다시 접기 <span>▶</span>':'접기 재생 <span>▶</span>';play.setAttribute('aria-pressed',String(playing));
 }
 function render(now:number){
  frame=0;const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  if(playing){value=Math.min(1,value+dt*speed/durationSeconds);geometryDirty=true;if(value===1)playing=false;ui();}
  if(geometryDirty)updateGeometry();renderer.render(scene,camera);loading.classList.add('hidden');stage.dataset.ready='true';
  if(playing)request();else last=0;
 }
 controls.addEventListener('change',request);
 const observer=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=Math.min(55,(w<500?42:32)*Math.max(1,.85/camera.aspect));camera.updateProjectionMatrix();const narrow=w<500;controls.touches.ONE=narrow?null:THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;renderer.domElement.style.touchAction=narrow?"pan-y":"none";stage.style.touchAction=narrow?"pan-y":"none";const hint=document.querySelector(".stage-tools span");if(hint)hint.textContent=narrow?"한 손가락 스크롤 · 두 손가락 회전·확대":"드래그하여 회전 · 스크롤하여 확대";request();});observer.observe(stage);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0;}else request();});
 renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;cancelAnimationFrame(frame);frame=0;loading.classList.remove('hidden');loading.textContent='그래픽 연결이 중단되었습니다. 페이지를 새로고침해 주세요.';});
 const duration=document.querySelector('.duration');if(duration)duration.textContent=`${foldCount}단계 · ${Math.floor(durationSeconds/60)}분 ${durationSeconds%60}초`;
 get('models').innerHTML=models.filter(m=>m.id==='crane').map((m,i)=>`<button class="model" data-model="${m.id}" aria-pressed="${i===0}" aria-label="${m.label} 선택"><svg viewBox="0 0 54 52" aria-hidden="true"><path d="${m.icon}"/></svg><span><b>${m.jp}</b><small>${m.label}</small></span></button>`).join('');
 function setModel(m:Model){model=m;playing=false;value=0;camera.position.set(3.2,3.4,6);controls.target.set(0,.3,0);controls.update();controls.saveState();get('japanese').textContent=m.jp;get('description').textContent=m.description;document.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===m.id)));rebuild();ui();}
 document.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.addEventListener('click',()=>{const selected=models.find(m=>m.id===b.dataset.model);if(selected)setModel(selected);}));
 get('colors').innerHTML=colors.map(([name,hex],i)=>`<button class="color" style="--swatch:${hex}" data-color="${hex}" aria-label="${name}" aria-pressed="${i===0}"></button>`).join('');
 function setColor(hex:string,name:string){color=hex;get('color-name').textContent=name;get<HTMLInputElement>('custom').value=hex;document.querySelectorAll<HTMLButtonElement>('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===hex)));updateMaterial();}
 document.querySelectorAll<HTMLButtonElement>('[data-color]').forEach(b=>b.addEventListener('click',()=>setColor(b.dataset.color!,b.getAttribute('aria-label')!)));
 get<HTMLInputElement>('custom').addEventListener('input',e=>setColor((e.target as HTMLInputElement).value,'나만의 색'));
 function choices<T extends string>(id:string,options:readonly (readonly [T,string])[],initial:T,onChange:(v:T)=>void){
  const parent=get(id);for(const [id,label]of options){const button=document.createElement('button');button.textContent=label;button.dataset.value=id;button.setAttribute('aria-pressed',String(id===initial));button.addEventListener('click',()=>{parent.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));onChange(id);});parent.append(button);}
 }
 choices<Pattern>('patterns',[['plain','무지'],['asanoha','麻の葉'],['seigaiha','青海波']],'asanoha',p=>{pattern=p;updateMaterial();});
 get('shapes').innerHTML='<span class=paper-square>□ 정사각형 · 한 장</span>';get('shape-note').textContent='학의 실제 접기 순서에 맞춰 정사각형을 사용합니다.';
 progress.addEventListener('input',()=>{playing=false;value=Number(progress.value)/1000;geometryDirty=true;ui();request();});
 play.addEventListener('click',()=>{if(value>=1)value=0;playing=!playing;geometryDirty=true;ui();request();});
 function step(direction:number){playing=false;value=Math.max(0,Math.min(1,(direction>0?Math.floor(value*foldCount+1e-5)+1:Math.ceil(value*foldCount-1e-5)-1)/foldCount));geometryDirty=true;ui();request();}
 get('prev').addEventListener('click',()=>step(-1));get('next').addEventListener('click',()=>step(1));
 document.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(button=>button.addEventListener('click',()=>{playing=false;value=(button.dataset.jump==='end'?foldCount-1:Number(button.dataset.jump))/foldCount;geometryDirty=true;ui();request();}));
 get('speed').addEventListener('click',()=>{speed=speed===1?2:speed===2?5:speed===5?10:1;get('speed').textContent=`${speed}×`;});
 get('reset').addEventListener('click',()=>{controls.reset();request();});
 stage.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r'){controls.reset();request();return;}if(!e.key.startsWith('Arrow'))return;e.preventDefault();const offset=camera.position.clone().sub(controls.target);const spherical=new THREE.Spherical().setFromVector3(offset);spherical.theta+=e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0;spherical.phi=THREE.MathUtils.clamp(spherical.phi+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),.15,Math.PI*.85);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));controls.update();request();});
 get('capture').addEventListener('click',()=>{
  try{
   if(contextLost)throw Error('그래픽 연결을 확인해 주세요.');if(geometryDirty)updateGeometry();renderer.render(scene,camera);
   const canvas=document.createElement('canvas');canvas.width=renderer.domElement.width;canvas.height=renderer.domElement.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('이미지를 만들 수 없습니다.');
   ctx.fillStyle='#dce0d9';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(renderer.domElement,0,0);ctx.fillStyle='#656f62';ctx.font=`${Math.round(canvas.width*.018)}px serif`;ctx.fillText(`${model.jp} / ORI — © 2026 AIB Inc.`,canvas.width*.05,canvas.height*.94);
   canvas.toBlob(blob=>{if(!blob){announce('이미지 저장에 실패했습니다. 다시 시도해 주세요.');return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`ori-${model.id}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);announce('작품 이미지를 저장했습니다.');},'image/png');
  }catch(error){announce(error instanceof Error?error.message:'이미지 저장에 실패했습니다.');}
 });
 const sources=get<HTMLDialogElement>('sources');get('about').addEventListener('click',()=>{playing=false;ui();sources.showModal();});get('close').addEventListener('click',()=>sources.close());
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);frame=0;last=0;});window.addEventListener('pageshow',request);
 updateMaterial();setModel(model);ui();request();
}

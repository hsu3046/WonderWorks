// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {mountExplorer} from './explorer';
import {projects} from './catalog';
import {createPreviews} from './previews';
const query=<T extends HTMLElement>(selector:string)=>{const result=document.querySelector<T>(selector);if(!result)throw new Error(`Missing element: ${selector}`);return result;};
const grid=query('#projects');
// Works and the way back from them follow the language of this page.
try{localStorage.setItem('ww-language',document.documentElement.lang);}catch{/* Same-site links can also read the referring page's language. */}
document.querySelectorAll<HTMLAnchorElement>('.languages a').forEach(link=>{
 const home=link.pathname;
 link.addEventListener('click',()=>{link.href=home+location.search+location.hash;});
});
const previews=createPreviews();
for(const project of projects){
 const card=query(`#project-${project.id}`),host=card.querySelector<HTMLElement>('.artwork')!;
 const first=project.variants[0]!;
 previews.add(host,project.highlight?{...first,name:project.title,movie:project.highlight}:first);
 card.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach(button=>button.addEventListener('click',()=>{
  const variant=project.variants.find(item=>item.id===button.dataset.variant);
  if(!variant)return;
  previews.select(host,variant);
  card.querySelectorAll<HTMLAnchorElement>('a[data-work]').forEach(a=>a.href=variant.path);
  card.querySelectorAll('[data-variant]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 }));
}
mountExplorer(projects,grid,previews.filtersChanged);
const observers=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observers.unobserve(entry.target);}}),{threshold:.08});
document.querySelectorAll('.reveal').forEach(e=>observers.observe(e));
// Keep filtering, links and manual previews available independently of WebGL.
// A visit directly to a card or guide may never need the 3D scene.
const canvas=query<HTMLCanvasElement>('#sculpture');
let hero: ReturnType<typeof import('./sculpture').createSculpture> | undefined;
let suspended=false,disposed=false;
const firstView=new IntersectionObserver(([entry])=>{
 if(!entry.isIntersecting)return;
 firstView.disconnect();
 canvas.setAttribute('aria-busy','true');
 void import('./sculpture').then(({createSculpture})=>{
  if(disposed)return;
  hero=createSculpture(canvas);
  if(suspended)hero.setActive(false);
 }).catch((error:unknown)=>{
  if(disposed)return;
  console.warn('Sculpture unavailable',error);
  canvas.hidden=true;
  query<HTMLImageElement>('.stage-fallback').hidden=false;
 }).finally(()=>canvas.removeAttribute('aria-busy'));
});
firstView.observe(canvas);

// Restore the gallery and visible previews when returning from an experience.
window.addEventListener('pagehide',event=>{
 if(event.persisted){
  suspended=true;
  previews.suspend(true);
  hero?.setActive(false);
 }else{
  disposed=true;
  firstView.disconnect();
  observers.disconnect();
  previews.dispose();
  hero?.dispose();
 }
});
window.addEventListener('pageshow',event=>{
 if(event.persisted){
  suspended=false;
  previews.suspend(false);
  hero?.setActive(true);
 }
});

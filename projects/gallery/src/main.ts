// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {mountExplorer} from './explorer';
import {projects} from './catalog';
import {createSculpture} from './sculpture';
import {createPreviews} from './previews';
const query=<T extends HTMLElement>(selector:string)=>{const result=document.querySelector<T>(selector);if(!result)throw new Error(`Missing element: ${selector}`);return result;};
const hero=createSculpture(query<HTMLCanvasElement>('#sculpture'));
const grid=query('#projects');
// Works and the way back from them follow the language of this page.
try{localStorage.setItem('ww-language',document.documentElement.lang);}catch{/* Storage is off. Works stay in English. */}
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
// Restore the gallery and visible previews when returning from an experience.
window.addEventListener('pagehide',event=>{if(event.persisted){previews.suspend(true);hero.setActive(false);}else{observers.disconnect();previews.dispose();hero.dispose();}});
window.addEventListener('pageshow',event=>{if(event.persisted){previews.suspend(false);hero.setActive(true);}});

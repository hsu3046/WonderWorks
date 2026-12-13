// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Work} from './catalog.ts';
import {groups, flatten, type Group} from './tags.ts';
import './explorer.css';

export function mountExplorer(works: Work[], grid: HTMLElement, stop: () => void) {
  const root = document.querySelector<HTMLElement>('#explorer')!;
  const search = root.querySelector('input')!;
  const choices = root.querySelector<HTMLElement>('#options')!;
  const picked = root.querySelector<HTMLElement>('#picked')!;
  const status = root.querySelector('output')!;
  const empty = document.querySelector<HTMLElement>('#no-results')!;
  const cards = works.map(work => {
    const tags = flatten(work.tags);
    const text = [work.id, work.number, work.title, ...(work.aliases ?? []), ...work.variants.map(v=>v.name), ...tags].join(' ').toLowerCase();
    return {el:document.getElementById('project-'+work.id)!, tags, text};
  });
  const valid = new Set(cards.flatMap(card => card.tags));
  const url = new URL(location.href);
  const params = url.searchParams;
  const selected = new Set(params.getAll('tag').filter(t=>valid.has(t)));
  let any = params.get('match') === 'any';
  let list = params.get('view') === 'index';
  let active:Group | undefined = groups.find(g=>g===params.get('group')) ?? 'theme';
  if (params.get('group')==='none') active=undefined;
  search.value = params.get('q') || '';
  function button(text:string) {
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    return b;
  }
  function pressed(b:HTMLElement, value:boolean) { b.setAttribute('aria-pressed',String(value)); }
  const panels = groups.map(group=>{
    const tab=button(group);
    tab.setAttribute('aria-controls','options');
    root.querySelector('.tag-tabs')!.append(tab);
    tab.onclick=()=>{active=active===group?undefined:group;draw()};
    const counts=new Map<string,number>();
    for(const work of works) for(const t of work.tags[group]) counts.set(t,(counts.get(t)||0)+1);
    const items=[...counts].sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).map(([tag])=>{
      const b=button('#'+tag);
      b.dataset.tag=tag;
      b.append(document.createElement('small'));
      return b;
    });
    return {group,tab,items};
  });
  function save() {
    const current=new URL(location.href);
    const p=current.searchParams;
    for(const name of ['q','match','view','tag','group'])p.delete(name);
    if(search.value)p.set('q',search.value);
    for(const t of selected)p.append('tag',t);
    if(any)p.set('match','any');
    if(list)p.set('view','index');
    if(active!=='theme')p.set('group',active??'none');
    if(current.hash.startsWith('#project-') && document.getElementById(current.hash.slice(1))?.hidden)current.hash='collection';
    if(location.href!==current.href)history.replaceState(history.state,'',current);
  }
  function draw() {
    const q=search.value.trim().toLowerCase().replace(/^#/,'');
    const hits=cards.filter(c=>c.text.includes(q));
    const filters=[...selected];
    let total=0;
    for(const card of cards) {
      const test=(t:string)=>card.tags.includes(t);
      const visible=hits.includes(card)&&(!filters.length||(any?filters.some(test):filters.every(test)));
      card.el.hidden=!visible;
      if(visible)total++;
    }
    for(const {group,tab,items} of panels) {
      tab.setAttribute('aria-expanded',String(group===active));
      const count=items.filter(b=>selected.has(b.dataset.tag!)).length;
      tab.textContent=group+(count?' ('+count+')':'');
      if(group!==active)continue;
      if(choices.firstChild!==items[0])choices.replaceChildren(...items);
      for(const b of items) {
        const n=hits.filter(c=>c.tags.includes(b.dataset.tag!)).length;
        b.querySelector('small')!.textContent=String(n);
        b.disabled=!n&&!selected.has(b.dataset.tag!);
      }
    }
    choices.hidden=!active;
    for(const b of document.querySelectorAll<HTMLElement>('[data-tag]'))pressed(b,selected.has(b.dataset.tag!));
    picked.replaceChildren(...filters.map(t=>{
      const b=button(t+' ×');
      b.dataset.remove=t;
      b.setAttribute('aria-label','Remove '+t);
      return b;
    }));
    root.querySelector<HTMLElement>('[data-clear]')!.hidden=!filters.length&&!search.value;
    for(const b of root.querySelectorAll<HTMLElement>('[data-match]'))pressed(b,any===(b.dataset.match==='any'));
    for(const b of root.querySelectorAll<HTMLElement>('[data-view]'))pressed(b,list===(b.dataset.view==='index'));
    grid.classList.toggle('compact',!list);
    for(const b of grid.querySelectorAll<HTMLButtonElement>('.expand')){
      b.hidden=list;
      document.getElementById(b.getAttribute('aria-controls')!)!.hidden=!list&&b.getAttribute('aria-expanded')!=='true';
    }
    status.textContent=total+' / '+works.length+' works';
    empty.hidden=total>0;
    save();
  }
  search.oninput=()=>{stop();draw()};
  document.querySelector('#collection')!.addEventListener('click',event=>{
    const b=event.target instanceof Element?event.target.closest('button'):null;
    if(!b)return;
    if(b.classList.contains('expand')){
      const detail=document.getElementById(b.getAttribute('aria-controls')!)!;
      const open=b.getAttribute('aria-expanded')!=='true';
      detail.hidden=!open;
      b.setAttribute('aria-expanded',String(open));
      b.setAttribute('aria-label',(open?'Hide':'Show')+' details for '+b.closest('article')!.querySelector('h3')!.textContent);
      return;
    }
    const d=b.dataset, tag=d.tag??d.remove;
    if(tag) {
      if(selected.has(tag))selected.delete(tag);else selected.add(tag);
    } else if(d.clear!==undefined) {
      selected.clear(); search.value=''; any=false;
    } else if(d.view)list=d.view==='index';
    else if(d.match)any=d.match==='any';
    else return;
    stop();draw();
    if(d.clear!==undefined)search.focus({preventScroll:true});
    if(d.remove||b.closest('article')) {
      (picked.querySelector('button')??search).focus({preventScroll:true});
      if(!d.remove)root.scrollIntoView({block:'start',behavior:'instant'});
    }
    if(empty.contains(b))root.scrollIntoView({behavior:'instant'});
  });

  root.hidden=false;
  draw();
}

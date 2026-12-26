// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Work} from './catalog.ts';
import type {LiveWords} from './locale.ts';
import {groups, flatten, type Group} from './tags.ts';

export function mountExplorer(works: Work[], grid: HTMLElement, filtersChanged: () => void) {
  const root = document.querySelector<HTMLElement>('#explorer')!;
  const words = JSON.parse(document.querySelector('#words')!.textContent!) as LiveWords;
  const name = (tag: string) => '#' + (words.tags[tag] ?? tag);
  const choices = root.querySelector<HTMLElement>('#options')!;
  const picked = root.querySelector<HTMLElement>('#picked')!;
  const empty = document.querySelector<HTMLElement>('#no-results')!;
  const search = root.querySelector<HTMLInputElement>('#work-search')!;
  const count = root.querySelector<HTMLOutputElement>('#matches')!;
  const fold = (s:string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
  const cards = works.map((work,index) => ({
    el:document.getElementById('project-'+work.id)!,
    tags:flatten(work.tags),
    // Match translated titles even when a visitor changes the collection language.
    index:fold([work.id, work.number, ...words.titles[index], ...(work.aliases??[]), ...work.tech,
      ...flatten(work.tags).flatMap(t=>[t,...(words.tagTerms[t] ?? [])].map(tag=>'#'+tag)), work.attribution?.name].join(' | ')),
  }));
  const valid = new Set(cards.flatMap(card => card.tags));
  const url = new URL(location.href);
  const params = url.searchParams;
  search.value = (params.get('find') ?? '').slice(0, search.maxLength);
  const selected = new Set(params.getAll('tag').filter(t=>valid.has(t)));
  let active:Group | undefined = groups.find(g=>g===params.get('group')) ?? 'theme';
  if (params.get('group')==='none') active=undefined;
  function button(text:string) {
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    return b;
  }
  function pressed(b:HTMLElement, value:boolean) { b.setAttribute('aria-pressed',String(value)); }
  const panels = groups.map(group=>{
    const tab=button(words.groups[group] ?? group);
    tab.setAttribute('aria-controls','options');
    root.querySelector('.tag-tabs')!.append(tab);
    tab.onclick=()=>{active=active===group?undefined:group;draw()};
    const counts=new Map<string,number>();
    for(const work of works) for(const t of work.tags[group]) counts.set(t,(counts.get(t)||0)+1);
    const items=[...counts].sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).map(([tag])=>{
      const b=button(name(tag));
      b.dataset.tag=tag;
      return b;
    });
    return {group,tab,items};
  });
  function save() {
    const current=new URL(location.href);
    const p=current.searchParams;
    for(const name of ['q','match','view','tag','group'])p.delete(name);
    if(search.value.trim())p.set('find',search.value.trim());else p.delete('find');
    for(const t of selected)p.append('tag',t);
    if(active!=='theme')p.set('group',active??'none');
    if(current.hash.startsWith('#project-') && document.getElementById(current.hash.slice(1))?.hidden)current.hash='collection';
    if(location.href!==current.href)history.replaceState(history.state,'',current);
  }
  function draw() {
    const filters=[...selected];
    const query=fold(search.value);
    let total=0;
    for(const card of cards) {
      card.el.hidden=!card.index.includes(query)||!filters.every(t=>card.tags.includes(t));
      if(!card.el.hidden)total++;
    }
    for(const {group,tab,items} of panels) {
      tab.setAttribute('aria-expanded',String(group===active));
      if(group!==active)continue;
      if(choices.firstChild!==items[0])choices.replaceChildren(...items);
    }
    choices.hidden=!active;
    for(const b of document.querySelectorAll<HTMLElement>('[data-tag]'))pressed(b,selected.has(b.dataset.tag!));
    picked.replaceChildren(...filters.map(t=>{
      const b=button(name(t)+' ×');
      b.dataset.remove=t;
      b.setAttribute('aria-label',words.remove.replace('{tag}',name(t).slice(1)));
      return b;
    }));
    root.querySelector<HTMLElement>('[data-clear]')!.hidden=!filters.length&&!query;
    count.value=words.matches.replace('{count}',String(total));
    empty.hidden=total>0;
    save();
  }
  document.querySelector('#collection')!.addEventListener('click',event=>{
    const b=event.target instanceof Element?event.target.closest('button'):null;
    if(!b)return;
    if(b.classList.contains('expand')){
      const detail=document.getElementById(b.getAttribute('aria-controls')!)!;
      const open=b.getAttribute('aria-expanded')!=='true';
      detail.hidden=!open;
      b.setAttribute('aria-expanded',String(open));
      b.textContent=open?words.less:words.more;
      b.setAttribute('aria-label',(open?words.lessAbout:words.moreAbout).replace('{title}',b.closest('article')!.querySelector('h3')!.textContent!));
      return;
    }
    const d=b.dataset, tag=d.tag??d.remove;
    if(tag) {
      if(selected.has(tag))selected.delete(tag);else selected.add(tag);
    } else if(d.clear!==undefined) {
      selected.clear();
      search.value='';
    } else return;
    filtersChanged();draw();
    if(d.clear!==undefined||d.remove||b.closest('article')) {
      const activeTab=panels.find(panel=>panel.group===active)?.tab??panels[0].tab;
      (picked.querySelector('button')??activeTab).focus({preventScroll:true});
      if(b.closest('article')||empty.contains(b))root.scrollIntoView({block:'start',behavior:'instant'});
    }
  });

  // A composing IME can emit partial syllables. Only filter on committed text.
  function searchChanged(){filtersChanged();draw()}
  search.addEventListener('input',event=>{if(!(event instanceof InputEvent && event.isComposing))searchChanged()});
  search.addEventListener('compositionend',searchChanged);
  // Keep full descriptions available in the static HTML until controls are ready.
  for(const detail of grid.querySelectorAll<HTMLElement>('.work-detail'))detail.hidden=true;
  root.hidden=false;
  draw();
}

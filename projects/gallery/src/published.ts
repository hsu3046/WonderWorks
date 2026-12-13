// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Work} from './catalog.ts';
import type {Group} from './tags.ts';

type Entry = Pick<Work,'id'|'title'|'description'|'subtitle'|'color'|'year'|'license'|'attribution'> & {
  state:'published';
  tags:Record<Group,readonly string[]>;
  specs:readonly (readonly [string,string])[];
};

// Import a reviewed project's work.ts here and append it to this ordered list.
// Draft folders are never globbed by the browser, bundler or source exporter.
const entries:Entry[]=[];

export function published(offset:number):Work[]{
  return entries.map((entry,i)=>{
    const {id,title}=entry;
    if(entry.state!=='published'||!/^[a-z][a-z0-9-]*$/.test(id)||!entry.description.trim()||!entry.subtitle.trim()){
      throw Error('Incomplete release entry: '+id);
    }
    const media='/media/previews/'+id;
    const image=media+'.jpg',path='/experiments/'+id+'/index.html';
    const {theme,experience,technology,environment}=entry.tags;
    return {...entry,number:String(offset+i+1).padStart(2,'0'),image,
      tags:{theme:[...theme],experience:[...experience],technology:[...technology],environment:[...environment]},
      tech:[...technology,...environment],specs:entry.specs.map(([key,value])=>[key,value]),
      source:'/downloads/'+id+'-source.zip',variants:[{id,name:title,path,preview:path,image,movie:media+'.mp4'}]};
  });
}

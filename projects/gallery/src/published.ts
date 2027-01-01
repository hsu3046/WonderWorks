// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import dinosaurMuseum from '../../dinosaur-museum/work.ts';
import jiwonCafe from '../../jiwon-cafe/work.ts';
import formicarium from '../../formicarium/work.ts';
import studio8277 from '../../studio-8277/work.ts';
import goodDog from '../../good-dog/work.ts';
import kuroshio from '../../kuroshio/work.ts';
import aquarium from '../../aquarium/work.ts';
import quarksToCosmos from '../../quarks-to-cosmos/work.ts';
import softServe from '../../soft-serve/work.ts';
import moonlitRiver from '../../moonlit-river/work.ts';
import fogMountain from '../../fog-mountain/work.ts';
import bukchonAlley from '../../bukchon-alley/work.ts';
import motionReel from '../../motion-reel/work.ts';
import marblePost from '../../marble-post/work.ts';
import chromatography from '../../chromatography/work.ts';
import skyline from '../../skyline/work.ts';
import worldTree from '../../world-tree/work.ts';
import gachaYokocho from '../../gacha-yokocho/work.ts';
import plushParlor from '../../plush-parlor/work.ts';
import pisa from '../../pisa/work.ts';
import parallax from '../../parallax/work.ts';
import chameleon from '../../chameleon/work.ts';
import handcraft from '../../handcraft/work.ts';
import heelWalk from '../../heel-walk/work.ts';
import reefbreak from '../../reefbreak/work.ts';
import paragliding from '../../paragliding/work.ts';
import smallHours from '../../small-hours/work.ts';
import karst from '../../karst/work.ts';
import labyrinth from '../../labyrinth/work.ts';
import type {Work} from './catalog.ts';
import type {Group} from './tags.ts';

type Entry = Pick<Work,'id'|'title'|'description'|'subtitle'|'color'|'year'|'license'|'attribution'|'aliases'> & {
  state:'published';
  number?:string;
  standalone?:boolean;
  tags:Record<Group,readonly string[]>;
  specs:readonly (readonly [string,string])[];
};

// Import a reviewed project's work.ts here and append it to this ordered list.
// Draft folders are never globbed by the browser, bundler or source exporter.
const entries:Entry[]=[aquarium,studio8277,quarksToCosmos,softServe,moonlitRiver,fogMountain,bukchonAlley,motionReel,marblePost,chromatography,skyline,worldTree,gachaYokocho,plushParlor,pisa,reefbreak,parallax,handcraft,chameleon,kuroshio,heelWalk,goodDog,smallHours,paragliding,karst,labyrinth,formicarium,jiwonCafe,dinosaurMuseum];

export function published(offset:number):Work[]{
  // Numbers may be reserved by a work that has not opened yet.
  let last=offset;
  return entries.map(entry=>{
    const number=entry.number??String(last+1).padStart(2,'0');
    if(!/^\d{2,}$/.test(number)||Number(number)<=last)throw Error('Invalid exhibition number '+number);
    last=Number(number);
    const {id,title}=entry;
    if(entry.state!=='published'||!/^[a-z][a-z0-9-]*$/.test(id)||!entry.description.trim()||!entry.subtitle.trim()){
      throw Error('Incomplete release entry: '+id);
    }
    const media='/media/previews/'+id;
    const image=media+'.jpg',path='/experiments/'+id+'/index.html';
    const {theme,experience,technology,environment}=entry.tags;
    return {...entry,number,image,
      tags:{theme:[...theme],experience:[...experience],technology:[...technology],environment:[...environment]},
      tech:[...technology,...environment],specs:entry.specs.map(([key,value])=>[key,value]),
      variants:[{id,name:title,path,preview:path,image,movie:media+'.mp4'}]};
  });
}

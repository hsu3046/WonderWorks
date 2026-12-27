// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Shared by the live ink library and the offline field notes.
import type {Flow,Kind,Resistance,CopyRating,Ink} from './catalog.ts';
import type {Powder} from './mix.ts';
import {comparisons} from './writing.ts';

export const flakeName:Record<Powder,string>={
  auto:'Auto',original:'As bottled',none:'None',gold:'Gold',silver:'Silver',blue:'Blue',green:'Green'
};
export const describe:Record<Kind|Flow|Resistance,string>={
  dye:'Dye',gall:'Iron gall',pigment:'Pigment',dry:'Dry',light:'Slightly dry',regular:'Average',
  slightlyWet:'Slightly wet',wet:'Wet',veryWet:'Very wet',estimate:'Average (est.)',
  low:'Low',medium:'Medium',high:'High'
};
export const sheen=['None','In swatches only','Low','Medium','High','Very high'];
// State the stock actually tested. A few reviews cover a whole set, and
// some report only feathering or only bleed. Leave the other property open.
function finding(grade:CopyRating,effect:'feathering'|'bleed-through'){
  switch(grade){
    case 'none':return 'no visible '+effect;
    case 'trace':return 'slight '+effect;
    case 'broad':return effect+' mainly with wider nibs';
    case 'some':return 'some '+effect;
    case 'all':return effect+' across nib sizes';
    case 'heavy':return 'heavy '+effect;
    case 'broadHeavy':return 'heavy '+effect+' with wider nibs';
    case 'unrated':return '';
  }
}
export function copyNote(ink:Ink){
  if(!ink.copy)return comparisons[ink.id]?.note??'The studio estimates how this ink behaves on copy paper.';
  const [lb,edge,back]=ink.copy;
  const subject=ink.id==='123'||ink.id==='162'?'The set review':'The review';
  const report=[finding(edge,'feathering'),finding(back,'bleed-through')].filter(Boolean).join(' and ');
  return subject+' found '+report+' on '+lb+' lb copy paper.';
}
export const shade=['None','Low','Medium','High'];

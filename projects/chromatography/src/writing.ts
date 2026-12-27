// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Relative optical depth of a written line vs a broad, saturated swab.
// See docs/INK.md for the paper, nib, image sampling and limitations.
// These fits apply only to pen deposits. They never change the water budget.
import {reviewURL, type CopyRating, type Ink} from './catalog.ts';
type Triple=readonly [number,number,number];

export const nibDensity:Readonly<Partial<Record<string,Triple>>>={
  chivor:[.65,.73,.78], copper:[2,1.55,1.11],
  lustre:[.67,.66,.85], sands:[.84,.71,.72],
  nitrogen:[1.51,2.17,2.79], fire:[.99,1.18,1.35],
  autumn:[.92,.85,.94], caffe:[.87,.80,.82],
};

// Separate additional observations from the primary review and preserve
// unknowns. A notebook can suggest a tendency, but carries less weight
// than a comparable copy sheet. Weight is a modelling choice in [0,1].
type Sources=readonly (readonly [caption:string,url:string])[];
type Observation={
  feather:CopyRating; bleed:CopyRating; confidence:number;
  note:string;
  links:Sources;
};
export const comparisons:Readonly<Partial<Record<string,Observation>>>={
  fire:{
    feather:'heavy',bleed:'heavy',confidence:.72,
    note:'On copy paper, a wet extra-fine line feathered. A broad nib spread heavily and colour reached the back. The paper weight was not reported.',
    links:[['Copy paper test','https://janinescribbles.com/2017/03/03/robert-oster-signature-fire-ice/']],
  },
  nitrogen:{
    feather:'trace',bleed:'unrated',confidence:.46,
    note:'An extra-fine line on 20 lb copy paper shows small fibres along the blue edge. Bleed-through is estimated because the sample shows only the front.',
    links:[['Extra-fine sample','https://www.reddit.com/r/fountainpens/comments/1ftol6c/']],
  },
  autumn:{
    feather:'some',bleed:'some',confidence:.46,
    note:'Two 80 g/m² copy papers showed little spreading or bleed-through. A test on 75 g/m² Staples paper found both even with a fine nib.',
    links:[
      ['80 g/m² test','https://bystalowka.wordpress.com/2018/02/02/diamine-autumn-oak/'],
      ['75 g/m² test','https://pen138.blogspot.com/2015/02/ink-review-diamine-autumn-oak.html'],
    ],
  },
  caffe:{
    feather:'trace',bleed:'some',confidence:.22,
    note:'A Moleskine test showed slight feathering and some bleed-through. Both effects on copy paper are estimates.',
    links:[['Rhodia sample','https://www.lepleindencre.com/robert-oster-signature-caffe-crema/']],
  },
};

// The same four pens appear on the actual Wow Office Works sheet. Give
// those local marks more weight than the 32 lb reports for these inks.
// These are responses at matched load. Width and pressure still come from
// the nib and the local depth of the wet patch.
const paired:Readonly<Partial<Record<string,readonly [nib:string,back:number]>>>={
  chivor:['Flex',.86],copper:['F',.68],lustre:['M',.49],sands:['M',.50],
};
export function writingSamples(id:string):Sources{
  const pair=paired[id];
  if(pair)return [[pair[0]+' on three papers',reviewURL('copy-paper-conundrum')]];
  return comparisons[id]?.links??[];
}
const fringeRisk:Record<CopyRating,number>={none:.18,trace:.41,broad:.68,some:.87,all:1.06,broadHeavy:1.12,heavy:1.28,unrated:.8};
const bleedRisk:Record<CopyRating,number>={none:.29,trace:.61,broad:.91,some:1.02,all:1.32,broadHeavy:1.18,heavy:1.32,unrated:.8};
export function response(ink:Ink):[number,number,number]{
  const extra=comparisons[ink.id];
  const lb=ink.copy?.[0];
  const edge=ink.copy?.[1]??extra?.feather??'unrated';
  const back=ink.copy?.[2]??extra?.bleed??'unrated';
  const influence=lb?(lb===32?.5:lb===24?.82:.89):extra?.confidence??0;
  const lateral=.8+influence*(fringeRisk[edge]-.8);
  const deep=.8+influence*(bleedRisk[back]-.8);
  return [lateral,deep,paired[ink.id]?.[1]??deep];
}

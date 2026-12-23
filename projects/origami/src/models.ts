// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export type Pattern = 'plain' | 'asanoha' | 'seigaiha';
export interface Model{id:'crane';jp:string;label:string;description:string;icon:string}
export const models:Model[]=[{id:'crane',jp:'折り鶴',label:'Crane',description:'Follow all 52 steps, or pause at any fold to explore the layers.',icon:'M4 27 24 22 28 8 32 6 36 10 31 9 30 26 49 17 38 33 25 30 13 40 19 29Z M24 22 25 30 38 33 M30 26 25 30'}];
/** A fold in progress. */
export interface FoldDraft{color:string;pattern:Pattern;value:number}
export function validateDraft(value:unknown):FoldDraft{
 const {color,pattern,value:fold}=(value??{}) as Record<string,unknown>;
 if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))throw new Error('Invalid colour');
 if(!['plain','asanoha','seigaiha'].includes(pattern as string))throw new Error('Invalid pattern');
 if(typeof fold!=='number'||!Number.isFinite(fold))throw new Error('Invalid fold');
 return {color,pattern:pattern as Pattern,value:Math.min(1,Math.max(0,fold))};
}

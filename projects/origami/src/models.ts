// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export type Pattern = 'plain' | 'asanoha' | 'seigaiha';
export interface Model{id:'crane';jp:string;label:string;description:string;icon:string}
export const models:Model[]=[{id:'crane',jp:'折り鶴',label:'Crane',description:'Follow all 52 steps, or pause at any fold to explore the layers.',icon:'M4 27 24 22 28 8 32 6 36 10 31 9 30 26 49 17 38 33 25 30 13 40 19 29Z M24 22 25 30 38 33 M30 26 25 30'}];

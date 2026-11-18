// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export type Pattern = 'plain' | 'asanoha' | 'seigaiha';
export interface Model{id:'crane';jp:string;label:string;description:string;icon:string}
export const models:Model[]=[{id:'crane',jp:'折り鶴',label:'학',description:'접었다 펼치고, 포켓을 열고, 한 겹씩 들어 올립니다. 51단계로 학의 접기 과정을 살펴보세요.',icon:'M4 27 24 22 28 8 32 6 36 10 31 9 30 26 49 17 38 33 25 30 13 40 19 29Z M24 22 25 30 38 33 M30 26 25 30'}];

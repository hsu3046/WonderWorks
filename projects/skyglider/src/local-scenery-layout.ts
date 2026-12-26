// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {solidRadius,type LocalModel,type SolidKind} from './scenery-scale.ts';
export type {LocalModel};
export const LOCAL_MODELS=['bridge','gazebo','cottage','mushroom-house','treehouse','castle','mushrooms','balloon','boat'] as const satisfies readonly LocalModel[];
/** `solid` is the size that fixes the walking obstacle; `size` is the visible height, or width for the bridge. */
export interface ScenerySite {kind:SolidKind;solid:number;model:LocalModel|'tree';x:number;z:number;size:number;axis:'x'|'y';yaw:number;radius:number;}
// Leave landing clearings and the authored oak contact path open.
const siteDefinitions:readonly Omit<ScenerySite,'radius'>[]=[
 {kind:'gazebo',solid:7.2,model:'gazebo',x:-29,z:53,size:7.2,axis:'y',yaw:.35},
 {kind:'gazebo',solid:7.2,model:'gazebo',x:134,z:-130,size:7.2,axis:'y',yaw:-.6},
 {kind:'bridge',solid:10,model:'bridge',x:-136,z:-85,size:10,axis:'x',yaw:.18},
 {kind:'blossom',solid:9,model:'tree',x:-36,z:65,size:9,axis:'y',yaw:1.2},
 {kind:'blossom',solid:8,model:'tree',x:-18,z:43,size:8,axis:'y',yaw:3.3},
 {kind:'blossom',solid:10,model:'tree',x:-128,z:-134,size:10,axis:'y',yaw:1.7},
 {kind:'blossom',solid:8.8,model:'tree',x:-93,z:-135,size:8.8,axis:'y',yaw:4.1},
 {kind:'blossom',solid:10.5,model:'tree',x:151,z:-133,size:10.5,axis:'y',yaw:2.5},
 {kind:'blossom',solid:8.6,model:'tree',x:143,z:-159,size:8.6,axis:'y',yaw:.7},
 {kind:'blossom',solid:9.2,model:'tree',x:-38,z:-285,size:9.2,axis:'y',yaw:2.2},
 {kind:'blossom',solid:10,model:'tree',x:68,z:-367,size:10,axis:'y',yaw:4.7},
 {kind:'home',solid:20,model:'mushroom-house',x:-35,z:81,size:10.4,axis:'y',yaw:1.35},
 {kind:'home',solid:20,model:'treehouse',x:-117,z:-75,size:18.5,axis:'y',yaw:.75},
 {kind:'home',solid:20,model:'cottage',x:-110,z:-130,size:13.2,axis:'y',yaw:.45},
 {kind:'home',solid:20,model:'mushroom-house',x:102,z:-139,size:10.8,axis:'y',yaw:-.25},
 {kind:'home',solid:20,model:'cottage',x:-53,z:-278,size:13.2,axis:'y',yaw:.75},
 {kind:'home',solid:20,model:'cottage',x:50,z:-394,size:13.2,axis:'y',yaw:.15},
 {kind:'home',solid:20,model:'mushroom-house',x:109,z:-375,size:11.2,axis:'y',yaw:-.35},
 {kind:'castle',solid:60,model:'castle',x:85,z:-405,size:58.8,axis:'y',yaw:.1},
];
export const SCENERY_SITES:readonly ScenerySite[]=siteDefinitions.map(site=>({...site,radius:solidRadius(site.kind,site.solid)}));
export const BLOSSOMS=SCENERY_SITES.filter(site=>site.model==='tree');
export const FLOWER_BEDS=[[-34,55],[-24,53],[-31,61],[-7,62],[-19,79],[-128,-74],[-143,-85],[-102,-134],[128,-132],[139,-129],[-42,-277],[63,-370],[98,-365]] as const;
export function occupiedByScenery(x:number,z:number,margin=1.5):boolean{return SCENERY_SITES.some(s=>Math.hypot(x-s.x,z-s.z)<s.radius+margin);}

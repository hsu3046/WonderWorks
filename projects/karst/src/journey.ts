// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Single uncut pass for watching without a graphics card. All intermediate
// positions come from the visitor's actual guided movement and collision map.
import {ease,type Explorer} from './route.ts';

const still={ahead:0,side:0,rise:0,fast:false};
export function travel(view:Explorer,frame:number){
  const time=frame/60;
  if(!frame){view.visit(0);view.guide(true);}
  view.pace=ease(.75,2.65,time)*(1-ease(185.2,188.2,time));
  view.update(1/60,still);
  return {time, lamp:view.s<157.8 || view.s>183.7};
}

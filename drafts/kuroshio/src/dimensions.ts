// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';

// Metres. Water extends into negative Z. The viewer always stays on the dry side.
export const tank = { width:35, depth:27, height:10, pane:22.5, opening:8.2, acrylic:.60, sill:.36 } as const;
export const half = tank.pane / 2;
export const tau = 2 * Math.PI;
export const clamp = MathUtils.clamp;
export function random(seed:number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export interface View { x:number; y:number; approach:number }
export const home: View = { x:0, y:0, approach:0 };
export const stations: View[] = [home, {x:-.84, y:.04, approach:.33}, {x:.286,y:.122,approach:.834}, {x:.83,y:.03,approach:.26}];
export function bounded(v:View) {
  v.x = clamp(v.x,-1,1);
  v.y = clamp(v.y,-1,1);
  v.approach = clamp(v.approach,0,1);
  return v;
}

const gaze = new Vector3();
// A tall handset opens on the smaller shark passing the centre of the pane.
// On tablets the main shark needs another two seconds to clear the left edge.
export const openingTime=(aspect:number)=>aspect<.72?50.24:aspect<1.11?1.82:0;
export function positionEye(camera:PerspectiveCamera, v:View) {
  const a = v.approach;
  const portrait = 1 - MathUtils.smoothstep(camera.aspect,.46,1.5);
  const back = 14.9;
  const distance = back * Math.exp(-1.97*a);
  const eye = 1.57 + .98 * MathUtils.smoothstep(distance,6,back);
  const x = v.x * (8.4+.85*a);
  camera.position.set(x,eye,distance);
  const phone = 1-MathUtils.smoothstep(camera.aspect,.435,.73);
  const framing=phone*(1-a);
  const h = Math.max(9.37,Math.min(10.52+portrait*.96+framing*clamp(6.2/camera.aspect-11.48,1.91,4.32),25.7/camera.aspect));
  const fov = Math.atan((h/2)/back)*2;
  camera.fov = MathUtils.radToDeg(fov + (.39+.17*portrait)*a);
  const aim = 4.03 + .52*portrait + v.y*(1.35+2.1*a) + .55*a;
  gaze.set(x*(.42+.44*a)-.695*framing,aim,-2.2);
  camera.lookAt(gaze);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

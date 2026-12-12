// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3} from 'three';

const d=75/Math.SQRT2;

/** Keep the lower diamond panel on the table. The upper panel hinges about
 * the horizontal diagonal. Each side corner stays 75 mm from both neighbouring
 * edge midpoints and 75√2 mm from the centre. Choose the moving solution of
 * those three sphere equations (the other solution leaves the corner outside).
 * Using half angles avoids dividing by sin(angle) at either flat endpoint. */
export function squareBasePositions(uv:readonly (readonly number[])[],progress:number):Vector3[]{
 const angle=Math.PI*Math.max(0,Math.min(1,progress));
 const s=Math.sin(angle/2),c=Math.cos(angle/2),factor=4*d/(1+s*s);
 const sideY=-factor*s*s,sideZ=factor*s*c;
 const east=new Vector3(-d,d*Math.cos(angle),d*Math.sin(angle));
 const north=new Vector3(d,east.y,east.z);
 const west=new Vector3(d,-d,0),south=new Vector3(-d,-d,0);
 const right=new Vector3(2*d+sideY,sideY,sideZ);
 const left=new Vector3(-right.x,sideY,sideZ);
 const top=east.clone().add(north),bottom=west.clone().add(south);
 return uv.map(([u,v])=>{
  // In each material octant, interpolate from the centre along the diagonal
  // and the nearest half-edge. Both sectors at a seam use the same corner.
  const x=Math.abs(u!),y=Math.abs(v!);
  const corner=u!>=0?(v!>=0?top:left):(v!>=0?right:bottom);
  const edge=x>y?(u!>=0?east:west):(v!>=0?north:south);
  const p=corner.clone().multiplyScalar(Math.min(x,y)/75).addScaledVector(edge,Math.abs(x-y)/75);
  p.y+=d*progress;
  return p;
 });
}

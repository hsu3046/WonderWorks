// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Geometry from ProcThreeTree v2.12.1, MIT. See public/TreeGen-LICENSE.txt.
import {BufferGeometryLoader} from 'three';
import specimens from './wildflowers.json' with {type:'json'};

export const varieties=specimens.map(s=>s.name);
export function cutFlower(index:number){
  const geometry=new BufferGeometryLoader().parse(specimens[index]!);
  geometry.computeVertexNormals();
  const {position,petal}=geometry.attributes;
  let top=0,bottom=Infinity;
  for(let i=0;i<position.count;i++)if(petal.getX(i)){
    top=Math.max(top,position.getY(i));
    bottom=Math.min(bottom,position.getY(i));
  }
  if(!Number.isFinite(bottom))throw Error('Missing TreeGen petals');
  const anchorHeight=(bottom+top)/2;
  geometry.translate(0,-anchorHeight,0);
  geometry.userData.anchorHeight=anchorHeight;
  geometry.name=varieties[index]!;
  return geometry;
}

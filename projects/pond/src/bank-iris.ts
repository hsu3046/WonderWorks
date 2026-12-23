// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils,type BufferGeometry} from 'three';
import {createFlowerGeometry} from '../vendor/treegen/index.js';

export function createBankIris() {
  // One stem per existing anchor. Keep the violet flowers above the shoreline rocks.
  const flower = createFlowerGeometry('Blood Iris', {
    seed: 88, height: 1.12, spread: 0, density: 1 / 7, tips: '#9980e4', leaf: '#618545',
  });
  return applyBankWind(flower);
}

function applyBankWind(flower:BufferGeometry){
  const {position, uv} = flower.attributes;
  // The garden shader reads UV.y as wind weight. The atlas UVs would split
  // neighbouring sections of the same stem as the breeze changes.
  for (let i = 0; i < position.count; i++) {
    uv.setY(i, MathUtils.smoothstep(position.getY(i), .025, .9));
  }
  return flower;
}

// Bed centres follow the elliptical shoreline. Keep the bridge landing,
// stone lanterns and the open waterline camera corridor clear.
const beds = [
  {name:'Japanese Primrose', height:1.04, tips:'#f03876', radius:1.085, angles:[.49,2.72,3.77], count:3},
  {name:'Japanese Gentian', height:.90, tips:'#5563ed', radius:1.074, angles:[.665,2.96,5.84], count:5},
  {name:'Japanese Anemone', height:1.48, tips:'#f3afbf', radius:1.111, angles:[.603,2.60,3.52,5.54], count:5},
  {name:'Japanese Wood Poppy', height:1.03, tips:'#ffbd21', radius:1.086, angles:[.375,2.495,3.33,5.7], count:3},
  {name:'Japanese Trout Lily', height:1.26, tips:'#ee8ac8', radius:1.094, angles:[.775,2.84,3.91], count:4},
];

export function createShoreFlowers() {
  // Separate seed leaves all existing garden placements unchanged.
  let seed=917;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  return beds.map(({name,height,tips,radius,angles,count})=>{
    const flower=createFlowerGeometry(name,{height,tips,density:.05,spread:0,seed:88});
    applyBankWind(flower);
    const plants=angles.flatMap(angle=>Array.from({length:count},(_,i)=>{
      const a=angle+(i-(count-1)/2)*.025+(random()-.5)*.018;
      const r=radius+(i%2 ? .025 : -.011)+random()*.018;
      return {x:10*r*Math.cos(a), z:7.5*r*Math.sin(a), yaw:random()*Math.PI*2, scale:.88+.3*random()};
    }));
    return {name,flower,plants};
  });
}

// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

// horizon.py builds partial cylinders about (-54,40), each narrower than
// 180 degrees. Fold the same landscape around the unfilmed bearings, leaving
// the original sector, its UVs, parallax and pond reflection untouched.
export function surround(objects) {
  const centre = new T.Vector2(-54,40);
  const wings = new Set();
  return (panoramas) => {
    for (const obj of objects) {
      if (obj.userData.group!==7) continue;
      const visible = panoramas.includes(obj.name);
      if (visible && !wings.has(obj)) {
        const g = obj.geometry.clone(), p = g.attributes.position;
        const angle = i=>Math.atan2(p.getX(i)-centre.x,p.getY(i)-centre.y);
        const start = angle(0), bearings = [];
        let lo=Infinity,hi=-Infinity;
        for(let i=0;i<p.count;i++){
          const a=angle(i)-start;
          const b=Math.atan2(Math.sin(a),Math.cos(a));
          lo=Math.min(lo,b); hi=Math.max(hi,b);
          bearings.push(b);
        }
        for(let i=0;i<p.count;i++){
          const r=Math.hypot(p.getX(i)-centre.x,p.getY(i)-centre.y);
          const u=(bearings[i]-lo)/(hi-lo);
          const a=start+lo-u*(Math.PI*2-(hi-lo));
          p.setXY(i,centre.x+r*Math.sin(a),centre.y+r*Math.cos(a));
        }
        g.computeBoundingSphere();
        const wing=new T.Mesh(g,obj.material);
        obj.add(wing);
        wings.add(obj);
      }
    }
  };
}

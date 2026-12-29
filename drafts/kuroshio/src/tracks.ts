// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
export type Point3 = [number, number, number];

export class Circuit {
  readonly curve:T.CatmullRomCurve3;
  readonly length:number;
  constructor(knots:Point3[]) {
    this.curve=new T.CatmullRomCurve3(knots.map(k=>new T.Vector3(...k)),true,'centripetal');
    this.curve.arcLengthDivisions=720;
    this.length=this.curve.getLength();
  }
  at(metres:number,out:T.Vector3) {
    return this.curve.getPointAt(T.MathUtils.euclideanModulo(metres/this.length,1),out);
  }
}

// Broad arcs keep the long caudal fin inside the pool even as the head turns.
// Two passes recall the archive film in which a second whale crosses in the distance.
export const whaleCourses = [
  new Circuit([[2.55,4.61,-2.49],[8,5.61,-2.94],[12.46,5.94,-5.18],[13.18,6.51,-10.44],
    [9.84,6.84,-15.76],[3.42,6.28,-17.45],[-3.72,5.32,-16.13],[-9,5.38,-14.4],
    [-12.48,6.1,-10.85],[-12.32,6.44,-6.28],[-8.2,5.14,-3.05],[-3.21,4.08,-2.66]]),
  new Circuit([[1.76,7.85,-11.8],[-4.02,6.91,-13.55],[-9.88,6.22,-16.36],
    [-12.84,6.32,-13.1],[-11.8,6.32,-7.19],[-7.16,4.94,-3.92],[.74,3.78,-2.98],
    [7.55,3.36,-2.69],[12.46,3.86,-5.17],[12.95,5.02,-10.75],[8.62,7.58,-12.54]])
];
export const whaleSpeed=whaleCourses.map(c=>c.length/88);
export const sizes=[1, .785];

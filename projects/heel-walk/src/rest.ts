// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The body as it was modelled: arms spread, legs straight. Its joints give the solver the lengths of the figure,
// so the walk is worked out for this body and not for a similar one. Metres, y up, z forward, +x is the left side.
import {Vector3} from 'three';
import body from './body.json' with {type: 'json'};
import {shoe} from './shoe.ts';
import {waisted, type Worn} from './trunk.ts';

type Triple = readonly [number, number, number];
const joints = body.joints as unknown as Record<string, Triple>;
/** The model stood with its legs apart. Seen from the front that looked bow-legged, so each leg hangs this much nearer to the middle. */
export const CLOSER = .018;
/** Legs of somebody who walks for a living: from the hip joint down they are this much longer than they were modelled. */
export const LONG = 1.06;
const fork = joints.thighL![1];
/** A height on the modelled body, and where it lies on the longer legs. */
export const longer = (y: number): number => y < fork ? fork + (y - fork) * LONG : y;
export const rest = (name: string): Vector3 => {
  const p = joints[name]; if (!p) throw new Error(`The body has no joint ${name}`);
  const at = new Vector3(...p); if (/^(thigh|shin|foot|toe)/.test(name)) { at.x -= Math.sign(at.x) * CLOSER; at.y = longer(at.y); }
  return at;
};
/** The model was cut off above the shoes and stands on its hems. The floor lies this far below them. */
const FLOOR = longer(0) - .1935;
/** The ankle joint is inside the shoe, so the model does not have it. */
export const ankle = (tag: 'L' | 'R'): Vector3 => new Vector3((tag === 'L' ? 1 : -1) * (.099 - CLOSER), FLOOR + shoe.ankle, -.04);

const far = (a: Vector3, b: Vector3): number => a.distanceTo(b);
const [hips, spine, chest, neck, head, shoulder] = ['hips', 'spine', 'chest', 'neck', 'head', 'upperArmL'].map(rest) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
/** Lengths of the figure in metres. */
export const build = {
  thigh: far(rest('thighL'), rest('shinL')), shin: far(rest('shinL'), ankle('L')), hip: rest('thighL').x,
  /** From the hip line to the waist, from there to the ribs, and on to the base of the neck. */
  waist: spine.y - hips.y, ribs: chest.y - spine.y, neck: neck.y - chest.y, nape: neck.z - chest.z, head: far(neck, head),
  shoulder: shoulder.clone().sub(chest), upperArm: far(shoulder, rest('lowerArmL')), forearm: far(rest('lowerArmL'), rest('handL')), hand: .15,
};

export interface Pin {p: Vector3; n: Vector3; w: readonly (readonly [string, number])[]}
/** Two rows of points on the jacket, from its left front edge round the back to the right one. The coat skirt hangs from them. */
export const columns = body.columns;
const read = (list: readonly {p: number[]; n: number[]; w: unknown[][]}[], worn: Worn): readonly Pin[] => list.map(({p, n, w}) => {
  const at = new Vector3(...(p as unknown as Triple)), way = new Vector3(...(n as unknown as Triple)); waisted(at, worn, 1, way); way.setY(0).normalize(); return {p: at, n: way, w: w as unknown as [string, number][]};
});
export const pins = read(body.pins, 'coat');
/** Two rows all round the waist of the second body, which wears a plain top instead of the coat. */
export const waist = read(body.waist, 'top');
/** Where the head of the first body goes on the second one: metres above a plane that rises from the throat to the hair. tools/seam.py has the same. */
export const SEAM = [1.352, .53, .045] as const;
export const overSeam = (p: Vector3): number => p.y - SEAM[0] + SEAM[1] * (p.z - SEAM[2]);

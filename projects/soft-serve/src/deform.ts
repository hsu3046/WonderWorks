// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Point} from './field.ts';

/**
 * Leaning and melting move every point the same way: ice cream, toppings, sauce and bites.
 * All simulation happens in the upright shape, and only the picture is bent. The two versions
 * below must stay equal, because taps are traced with the second one.
 */
export const DEFORM = /* glsl */`
uniform vec2 uLean;uniform float uMelt;uniform float uTime;
vec3 deform(vec3 p){
  float h=max(p.y,0.);
  float sag=uMelt*(.36*h+.012*h*h);
  float swell=1.+uMelt*(.34*exp(-h*.42)*smoothstep(-.6,.9,p.y)-.05*smoothstep(0.,2.,h));
  p.xz*=swell;p.y-=sag;
  h=max(p.y,0.);
  float bend=h*h/(h+2.6);
  p.xz+=uLean*bend;p.y-=dot(uLean,uLean)*bend*.42;
  return p;
}
`;

const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function deform(p: Point, lean: {x: number; y: number}, melt: number, out: Point): Point {
  let h = Math.max(p.y, 0);
  const swell = 1 + melt * (.34 * Math.exp(-h * .42) * step(-.6, .9, p.y) - .05 * step(0, 2, h));
  let {x, y, z} = p;
  x *= swell; z *= swell; y -= melt * (.36 * h + .012 * h * h);
  h = Math.max(y, 0);
  const bend = h * h / (h + 2.6);
  out.x = x + lean.x * bend; out.z = z + lean.y * bend; out.y = y - (lean.x ** 2 + lean.y ** 2) * bend * .42;
  return out;
}

const guess = {x: 0, y: 0, z: 0};
/** The upright point that ends up at `p`. */
export function upright(p: Point, lean: {x: number; y: number}, melt: number, out: Point): Point {
  // `out` may be the same object as `p`.
  const {x: px, y: py, z: pz} = p;
  let x = px, y = py, z = pz;
  for (let i = 0; i < 18; i++) {
    out.x = x; out.y = y; out.z = z;
    deform(out, lean, melt, guess);
    x += px - guess.x; y += py - guess.y; z += pz - guess.z;
  }
  out.x = x; out.y = y; out.z = z;
  return out;
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One wind for a whole scene. Water, leaves, grass, fog and sound all read the same gusts, so
// a dark patch that crosses the water reaches the trees behind it a moment later.
import {Vector2, Vector4} from 'three';

const fract = (x: number): number => x - Math.floor(x);
const hash = (x: number, y: number): number => {
  let a = fract(x * .1031), b = fract(y * .1031), c = fract(x * .1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return fract((a + b) * c);
};
const ease = (x: number): number => x * x * (3 - 2 * x);
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  const low = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const high = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return low * (1 - v) + high * v;
}

/** Declares the wind's uniforms and `gustAt`, which matches `Wind.gust` below. */
export const windGLSL = /* glsl */`
uniform vec4 uWind; // direction x and z, speed in metres a second, gustiness from 0 to 1
uniform vec2 uWindTravel; // how far the air has moved
float windHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float windNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(windHash(i),windHash(i+vec2(1,0)),f.x),mix(windHash(i+vec2(0,1)),windHash(i+vec2(1,1)),f.x),f.y);
}
// Local strength around 1: lulls near .2, the head of a gust near 1.9.
float gustAt(vec2 p){
  vec2 q=p-uWindTravel;
  q=vec2(dot(q,uWind.xy),dot(q,vec2(-uWind.y,uWind.x)));
  float n=windNoise(q*vec2(.05,.085))*.62+windNoise(q*vec2(.15,.24)+31.7)*.38;
  return mix(1.,.2+1.7*smoothstep(.2,.8,n),uWind.w);
}`;

export class Wind {
  /** Metres a second. */
  speed: number;
  /** Radians. 0 blows towards +x and a quarter turn towards +z. */
  heading: number;
  readonly uniforms = {uWind: {value: new Vector4()}, uWindTravel: {value: new Vector2()}};
  private felt: number;
  private facing: number;

  constructor(speed: number, heading: number, gustiness = .75) {
    this.speed = this.felt = speed;
    this.heading = this.facing = heading;
    this.uniforms.uWind.value.w = gustiness;
    this.update(0);
  }
  /** The air needs a few seconds to pick up a new speed or direction. */
  update(seconds: number): void {
    const follow = 1 - Math.exp(-seconds / 1.6), {value: wind} = this.uniforms.uWind;
    this.felt += (this.speed - this.felt) * follow;
    this.facing += Math.atan2(Math.sin(this.heading - this.facing), Math.cos(this.heading - this.facing)) * follow;
    wind.x = Math.cos(this.facing);
    wind.y = Math.sin(this.facing);
    wind.z = this.felt;
    // Gusts ride a little faster than they feel, or a light breeze would look frozen.
    const pace = (this.felt * .9 + .5) * seconds;
    this.uniforms.uWindTravel.value.x += wind.x * pace;
    this.uniforms.uWindTravel.value.y += wind.y * pace;
  }
  /** Jump to the chosen wind, as on a reset. */
  settle(): void {
    this.felt = this.speed;
    this.facing = this.heading;
    this.update(0);
  }
  /** Metres a second right now. */
  get now(): number { return this.felt; }
  /** Local strength around 1, as `gustAt` returns. */
  gust(x: number, z: number): number {
    const {uWind: {value: wind}, uWindTravel: {value: travel}} = this.uniforms;
    const a = x - travel.x, b = z - travel.y, along = a * wind.x + b * wind.y, across = -a * wind.y + b * wind.x;
    const n = noise(along * .05, across * .085) * .62 + noise(along * .15 + 31.7, across * .24 + 31.7) * .38;
    const t = Math.max(0, Math.min(1, (n - .2) / .6));
    return 1 + (.2 + 1.7 * ease(t) - 1) * wind.w;
  }
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The photographers. A flash is over at once: it is there in full from one picture to the next, lights her and what is close to it, and has
// gone after a tenth of a second. What stays of it in between is glare in the lens that looks at it: a point, a soft glow around it and a few short rays.
import {AdditiveBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, SpotLight, type Vector3} from 'three';
import {flashed, shown, star} from './crowd.ts';
import {BEAT, type Walk} from './gait.ts';
import {UNSEEN} from './mirror.ts';
import {ramp} from './signal.ts';

const wild = (n: number): number => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };

export interface Photo {
  /** Seconds, and the camera. */
  at: number; lens: number;
  /** How bright it looks, and whether it is close enough to light her as well. */
  force: number; lights: boolean;
}
/** In any second at most so many flashes light her and the hall, because more can harm people who are sensitive to flicker. The points of light in the dark are too small for that. */
export const MOST = 3;
/** How much of a flash is there so long after it went off, from 0 to 1. */
export const pulse = (age: number): number => age < 0 || age > .2 ? 0 : age < .018 ? 1 : Math.exp(-(age - .018) / .026);

/** The moments at which she settles in a pose. */
const settles = ({style, plan}: Walk): number[] => style.poses.filter(({arms}) => arms.some(Boolean)).map(({to}) => plan.stretches[0]!.last + (to - .4) * BEAT);

/**
 * Who takes a picture when. As she settles in a pose they all press the button at once: three flashes light her within a third of a second, and dozens of
 * points of light crackle all over the hall. In between nobody keeps time, and while she walks somebody takes a picture now and then. Worked out from the walk,
 * so any moment looks the same every time. `press` are the cameras in front of her, `rest` those along the walk.
 */
export function photographs(walk: Walk, press: readonly number[], rest: readonly number[]): Photo[] {
  const {stretches: [out], turn, duration, again} = walk.plan, landed = out!.last, end = turn ? turn.off : duration - BEAT;
  const settled = settles(walk), wishes: Omit<Photo, 'lens'>[] = [];
  let seed = 0; const any = (): number => wild(++seed), wait = (mean: number): number => -Math.log(1 - .98 * any()) * mean;
  const point = (at: number, force: number): void => { wishes.push({at, force: force * (.6 + .5 * any()), lights: false}); };
  for (const at of settled) {
    for (const late of [0, .07 + .06 * any(), .18 + .12 * any()]) wishes.push({at: at + late, force: .8 + .35 * any(), lights: true});
    for (let n = 0; n < 170; n++) point(at - .1 + 1.9 * any() ** 1.9, .95);
  }
  for (let t = landed - .8 * BEAT + wait(.3); t < end; t += .12 + wait(.8)) wishes.push({at: t, force: .75 + .35 * any(), lights: settled.every(s => Math.abs(t - s) > 1.05)});
  for (let t = landed - .8 * BEAT; t < end; t += .03 + wait(.45)) point(t, .6);
  if (turn) for (const [from, to] of [[again + 2 * BEAT, landed - BEAT], [end, duration - 4 * BEAT]] as const) {
    // Now and then one that lights her on her way, and others around it.
    for (let t = from + wait(.6); t < to; t += .06 + wait(.5)) point(t, .85);
    for (let t = from + .4 + wait(.8); t < to; t += .9 + wait(1.1)) { wishes.push({at: t, force: .7 + .3 * any(), lights: true}); for (let n = 0; n < 3; n++) point(t - .1 + .4 * any(), .85); }
  }
  const photos: Photo[] = [], used = new Map<number, number>();
  for (const {at, force, lights} of wishes.filter(({at: t}) => t < end || turn && t < duration - 4 * BEAT).sort((a, b) => a.at - b.at)) {
    const lit = lights && photos.filter(p => p.lights && p.at > at - 1.02).length < MOST, walks = at < landed - BEAT || at > end, from = !rest.length || any() < (walks ? .2 : lit ? 1 : .3) ? press : rest;
    // A flash takes a moment until it is charged again.
    let k = Math.floor(any() * from.length); for (let n = 1; n < from.length && at - (used.get(from[k]!) ?? -9) < .22; n++) k = (k + 1) % from.length;
    used.set(from[k]!, at); photos.push({at, lens: from[k]!, force, lights: lit});
  }
  return photos;
}

export class Flashes extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  /** What the flash does to her and to the floor. It throws a shadow, or it would shine through the coat on to every edge of its back. That is drawn only while a flash is on. */
  readonly lamp = new SpotLight(0xeaf1ff, 0, 0, .5, 1, 2);
  private readonly lenses: readonly Vector3[];
  private readonly glare: InstancedBufferAttribute;
  private readonly still: boolean;
  private photos: Photo[] = []; private of?: Walk;

  constructor(lenses: readonly Vector3[], still: boolean) {
    const spark = new PlaneGeometry(1, 1), glare = new InstancedBufferAttribute(new Float32Array(lenses.length * 2), 2); spark.setAttribute('glare', glare);
    super(spark, new ShaderMaterial({
      uniforms: {star}, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `${shown} attribute vec2 glare; varying float vPop; varying vec2 vAcross, vRay;
        void main() {
          vec3 at = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vec4 p = viewMatrix * vec4(at, 1.); float far = length(p.xyz), near = max(.2, 1. - 1.1 / far);
          // It is aimed at her: from the side one sees less of it. The glare is in our own lens, so the hands and heads around it must not cut a piece out of it.
          vec3 aim = normalize(star + vec3(0., .1, 0.) - at); vPop = glare.x * step(.5, shown(at)) * mix(.3, 1., smoothstep(-.3, .8, dot(aim, normalize(cameraPosition - at))));
          vAcross = position.xy * 2.; vRay = vec2(cos(glare.y), sin(glare.y)); p.xyz *= near; p.xy += position.xy * (.5 + .13 * far) * near; gl_Position = projectionMatrix * p; if (vPop < .002) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying float vPop; varying vec2 vAcross, vRay;
        float ray(vec2 way, float r, float thin) { float off = abs(vAcross.x * way.y - vAcross.y * way.x); return exp(-off * off / (thin * thin)) * exp(-r * 15.); }
        void main() {
          float r = length(vAcross), rim = 1. - smoothstep(.55, 1., r); if (rim <= 0.) discard;
          vec2 b = vec2(-.5 * vRay.x - .866 * vRay.y, .866 * vRay.x - .5 * vRay.y), c = vec2(-.5 * vRay.x + .866 * vRay.y, -.866 * vRay.x - .5 * vRay.y);
          float core = exp(-r * r * 1500.) * 40., halo = .2 / (1. + r * r * 150.) + .075 * exp(-r * r * 11.), rays = ray(vRay, r, .014) * .6 + ray(b, r, .012) * .3 + ray(c, r, .012) * .3;
          gl_FragColor = vec4(vec3(.9, .95, 1.) * (core + (halo * 2.2 + rays) * rim) * vPop, 1.);
        }`,
    }), lenses.length);
    const m = new Matrix4(); lenses.forEach((p, i) => { this.setMatrixAt(i, m.makeTranslation(p)); glare.setY(i, .35 + .5 * wild(i)); });
    const {shadow} = this.lamp; this.lamp.castShadow = !still; shadow.mapSize.set(1024, 1024); shadow.bias = -.0006; shadow.normalBias = .014; shadow.radius = 3; shadow.camera.near = .6; shadow.camera.far = 8; shadow.autoUpdate = false; shadow.needsUpdate = true;
    this.lenses = lenses; this.glare = glare; this.still = still; this.frustumCulled = false; this.renderOrder = 22; this.visible = !still; this.layers.enable(UNSEEN);
  }

  /** Every camera as it is at this moment. `her` is where the light has to reach. */
  set(walk: Walk, t: number, her: Vector3): void {
    if (this.still) return;
    if (walk !== this.of) { const all = this.lenses.map((p, i) => ({p, i})); this.photos = photographs(walk, all.filter(({p}) => p.z > 13).map(({i}) => i), all.filter(({p}) => p.z < 13).map(({i}) => i)); this.of = walk; }
    for (let i = 0; i < this.lenses.length; i++) this.glare.setX(i, 0);
    // So many of them together light her as well: one swell that comes and goes, and not a flicker.
    const {value} = flashed, swell = Math.max(0, ...settles(walk).map(s => ramp(t, s - .08, s + .08) * (1 - ramp(t, s + .5, s + 1.7)))); let most = .16 * swell;
    value.set(0, 1.7, 14.2, 0); this.lamp.position.set(0, 1.7, 14.2); this.lamp.intensity = most * this.lamp.position.distanceToSquared(her) * 2.1;
    for (const {at, lens, force, lights} of this.photos) {
      const now = force * pulse(t - at); if (!now) continue; this.glare.setX(lens, Math.max(this.glare.getX(lens), now));
      if (lights && now > most) { const p = this.lenses[lens]!, reach = Math.max(1.5, p.distanceTo(her)) ** 2; most = now; this.lamp.position.copy(p); value.set(p.x, p.y, p.z, now * Math.min(reach, 14)); this.lamp.intensity = now * reach * 2.1; }
    }
    this.lamp.target.position.copy(her); if (most) this.lamp.shadow.needsUpdate = true; this.glare.needsUpdate = true;
  }
}

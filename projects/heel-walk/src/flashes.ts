// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The photographers. A flash is over at once: it is there in full from one picture to the next, lights her and what is close to it, and has
// gone after a tenth of a second. What stays of it in between is glare in the lens that looks at it: a point, a few thin rays and a faint veil.
import {AdditiveBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, SpotLight, type Vector3} from 'three';
import {flashed, shown, sides, star} from './crowd.ts';
import {BEAT, type Walk} from './gait.ts';
import {UNSEEN} from './mirror.ts';

const wild = (n: number): number => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };

export interface Photo {
  /** Seconds, and the camera. */
  at: number; lens: number;
  /** How bright it looks, and whether it is close enough to light her as well. */
  force: number; lights: boolean;
}
/** Seconds between two flashes that light her: never more than three in a second, because that can harm people who are sensitive to flicker. */
export const APART = .36;
/** How much of a flash is there so long after it went off, from 0 to 1. */
export const pulse = (age: number): number => age < 0 || age > .28 ? 0 : age < .022 ? 1 : Math.exp(-(age - .022) / .04);

/**
 * Who takes a picture when. Most of them press the button as she settles in a pose, then it thins out, and nobody keeps time. The last pictures
 * show her back. Worked out from the walk, so any moment looks the same every time. `press` are the cameras in front of her, `rest` those along the walk.
 */
export function photographs(walk: Walk, press: readonly number[], rest: readonly number[]): Photo[] {
  const {stretches: [out], turn, duration} = walk.plan, landed = out!.last, settled = walk.style.poses.filter(({arms}) => arms.some(Boolean)).map(({to}) => landed + (to - .4) * BEAT);
  const photos: Photo[] = [], end = turn ? turn.off - 1.6 * BEAT : duration - BEAT; let before = -1, again = -1;
  for (let t = landed - .8 * BEAT, n = 0; t < end; n++) {
    let k = Math.floor(wild(n) * press.length); while (press.length > 2 && (k === before || k === again)) k = (k + 1) % press.length; again = before; before = k;
    photos.push({at: t, lens: press[k]!, force: .8 + .35 * wild(n + .3), lights: true});
    // Now and then somebody else, further away, in the same moment or just after it.
    if (rest.length && wild(n + .5) < .55) photos.push({at: t + .05 + .24 * wild(n + .6), lens: rest[Math.floor(wild(n + .7) * rest.length)]!, force: .32 + .2 * wild(n + .8), lights: false});
    const since = Math.min(...settled.map(s => t - s).filter(s => s > -.01), 9), next = t + APART + (since < .8 ? .08 : .12 + .7) * wild(n + .2), pose = settled.find(s => s > t + APART && s < next);
    t = pose ?? next;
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
      uniforms: {star, sides}, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `${shown} attribute vec2 glare; varying float vPop; varying vec2 vAcross, vRay;
        void main() {
          vec3 at = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vec4 p = viewMatrix * vec4(at, 1.); float far = length(p.xyz), near = max(.2, 1. - 1.1 / far);
          // It is aimed at her: from the side one sees less of it. The glare is in our own lens, so the hands and heads around it must not cut a piece out of it.
          vec3 aim = normalize(star + vec3(0., .1, 0.) - at); vPop = glare.x * step(.5, shown(at)) * mix(.3, 1., smoothstep(-.3, .8, dot(aim, normalize(cameraPosition - at))));
          vAcross = position.xy * 2.; vRay = vec2(cos(glare.y), sin(glare.y)); p.xyz *= near; p.xy += position.xy * (.5 + .13 * far) * near; gl_Position = projectionMatrix * p; if (vPop < .002) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying float vPop; varying vec2 vAcross, vRay;
        float ray(vec2 way, float r, float thin) { float off = abs(vAcross.x * way.y - vAcross.y * way.x); return exp(-off * off / (thin * thin)) * exp(-r * 6.5); }
        void main() {
          float r = length(vAcross), rim = 1. - smoothstep(.55, 1., r); if (rim <= 0.) discard;
          vec2 b = vec2(-.5 * vRay.x - .866 * vRay.y, .866 * vRay.x - .5 * vRay.y), c = vec2(-.5 * vRay.x + .866 * vRay.y, -.866 * vRay.x - .5 * vRay.y);
          float core = exp(-r * r * 1500.) * 40., halo = .2 / (1. + r * r * 260.) + .035 * exp(-r * r * 9.), rays = ray(vRay, r, .008) * .8 + ray(b, r, .006) * .34 + ray(c, r, .006) * .34;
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
    let most = 0; const {value} = flashed; value.w = 0;
    for (const {at, lens, force, lights} of this.photos) {
      const now = force * pulse(t - at); if (!now) continue; this.glare.setX(lens, Math.max(this.glare.getX(lens), now));
      if (lights && now > most) { const p = this.lenses[lens]!, reach = Math.max(1.5, p.distanceTo(her)) ** 2; most = now; this.lamp.position.copy(p); value.set(p.x, p.y, p.z, now * reach); }
    }
    this.lamp.intensity = value.w * 2.1; this.lamp.target.position.copy(her); if (most) this.lamp.shadow.needsUpdate = true; this.glare.needsUpdate = true;
  }
}

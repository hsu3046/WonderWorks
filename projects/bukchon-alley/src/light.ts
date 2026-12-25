// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that changes with the clock: the sky's colours, the strength of the lamps and
// the exposure a camera would settle on. All shaders read the same uniforms.
import { Color, Vector3, type IUniform } from 'three';

/** Minutes after noon. The photographs were taken at 17:17, one minute after sunset. */
export const DUSK = 317;
export const FIRST = 300;
export const LAST = 450;

interface Moment {
  at: number;
  /** Overhead, near the horizon in the west and in the east, in the units of the finished picture. */
  zenith: string;
  west: string;
  east: string;
  /** Brightness of the sky, and what the camera multiplies the whole picture by. */
  sky: number;
  exposure: number;
}

// Colours are display colours of a clear winter dusk, checked against the photographs.
const moments: Moment[] = [
  { at: 300, zenith: '#82b4dc', west: '#e9dcc4', east: '#b5cedb', sky: 1.75, exposure: 1.0 },
  { at: 317, zenith: '#74aed6', west: '#c3dee6', east: '#98c9dc', sky: 1, exposure: 1.38 },
  { at: 332, zenith: '#5a87b4', west: '#c7c3bd', east: '#7c9cba', sky: 0.52, exposure: 1.7 },
  { at: 348, zenith: '#33598f', west: '#a98f8a', east: '#4c6791', sky: 0.25, exposure: 2.0 },
  { at: 366, zenith: '#1f3767', west: '#5d5570', east: '#34466c', sky: 0.12, exposure: 2.25 },
  { at: 390, zenith: '#141f3e', west: '#39344a', east: '#2a3049', sky: 0.07, exposure: 2.4 },
  { at: 450, zenith: '#0f1528', west: '#332d38', east: '#2a2935', sky: 0.055, exposure: 2.45 },
];

export const light = {
  zenith: { value: new Color() },
  west: { value: new Color() },
  east: { value: new Color() },
  /** Towards the place where the sun went down. */
  sunset: { value: new Vector3() },
  /** How much every baked lamp gives. They are on from the start and only the camera changes. */
  lamps: { value: 1 },
  /**
   * A phone brightens the ground against the sky. Without this the lane would look like an
   * underexposed picture, however right its physics.
   */
  daylight: { value: 2.75 },
  exposure: { value: 1 },
  /** 0 at dusk and 1 at night, for windows that light up along the way. */
  night: { value: 0 },
  time: { value: 0 },
} satisfies Record<string, IUniform>;

export const clockText = (minutes: number): string => {
  const whole = Math.round(minutes);
  return `${12 + Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** The sun's azimuth at Jae-dong on 24 December, in degrees clockwise from north. */
const azimuth = (minutes: number) => 240.5 + (minutes - DUSK) * 0.146;

const a = new Color(),
  b = new Color();

export function setClock(minutes: number): void {
  const t = Math.min(LAST, Math.max(FIRST, minutes));
  let i = 1;
  while (i < moments.length - 1 && moments[i].at < t) i++;
  const p = moments[i - 1],
    q = moments[i];
  const k = (t - p.at) / (q.at - p.at);
  const level = Math.exp(Math.log(p.sky) * (1 - k) + Math.log(q.sky) * k);
  for (const key of ['zenith', 'west', 'east'] as const) {
    light[key].value.copy(a.set(p[key])).lerp(b.set(q[key]), k);
    // The hex value holds the hue; `sky` holds the brightness.
    const { r, g, b: blue } = light[key].value;
    const reference = key === 'zenith' ? 0.4 : key === 'west' ? 0.66 : 0.53;
    const own = 0.2126 * r + 0.7152 * g + 0.0722 * blue;
    light[key].value.multiplyScalar((level * reference) / own);
  }
  const angle = (azimuth(t) * Math.PI) / 180;
  light.sunset.value.set(Math.sin(angle), 0, -Math.cos(angle));
  light.exposure.value = p.exposure + (q.exposure - p.exposure) * k;
  const n = Math.min(1, Math.max(0, (t - 312) / 60));
  light.night.value = n * n * (3 - 2 * n);
}

/** The sky's radiance in a direction. Shared by the backdrop, the surfaces and the glass. */
export const skyShader = /* glsl */ `
uniform vec3 zenith, west, east, sunset;
vec3 skyAt(vec3 d) {
  float toward = dot(normalize(vec3(d.x, 0., d.z) + 1e-5), sunset) * .5 + .5;
  float h = clamp(d.y, 0., 1.);
  vec3 rim = mix(east, west, smoothstep(.15, 1., toward));
  // The afterglow hugs the horizon; the zenith takes over at about 35 degrees.
  vec3 c = mix(rim, zenith, 1. - exp(-h * 3.1));
  c += west * .30 * exp(-h * 7.) * pow(toward, 5.);
  return c;
}
/** The average over the open half of the sky that a surface facing n looks at. */
vec3 skyOver(vec3 n) {
  float toward = dot(n, sunset) * .5 + .5;
  vec3 c = mix(mix(east, west, toward), zenith, .42 + .26 * n.y);
  // A camera sets its white by this light, which leaves only some of its blue.
  return mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .52);
}
`;

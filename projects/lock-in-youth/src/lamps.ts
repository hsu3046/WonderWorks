// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { clock, emitter, solid, surface } from './materials';
import { Batch, cards, half, lathe, rods, v } from './model';

// A spherical envelope with a short pinched neck. The neck is seated in
// the socket regardless of the radius of the blown glass.
function lampEnvelope() {
  const shape: [number, number][] = [[0, -1]];
  for (let j = 1; j <= 19; j++) {
    const a = -half + (2.765 * j) / 19;
    shape.push([Math.cos(a), Math.sin(a)]);
  }
  shape.push([0.335, 0.958], [0.314, 1.014], [0.313, 1.18], [0.3, 1.205]);
  return lathe(shape, 36);
}

// The same world-space phase is visible in the real lamps and both mirrors.
const twinkle = `
  float phase=dot(p.xyz,vec3(3.78,2.81,4.33));
  float shimmer=.076*sin(t*1.37+phase)+.034*sin(2.39*t-phase*.73);
`;
function bulbGlass() {
  const glass = surface(
    'Incandescent glass',
    `
    ${twinkle}
    float f=sat(dot(N,V));
    float rim=pow(1.-f,3.);
    vec3 r=reflect(-V,N);
    float strip=soft(r.z+.54,.065)*soft(r.y-.36,.49);
    float glint=soft(r.y-.58+.21*shimmer,.046)*(.28+.72*soft(r.x+.24,.29));
    // Reflections of the continuous media wall, dark ceiling and other lamps.
    float room=smoothstep(-.1,.78,-r.z)*soft(r.y+.13,.52);
    float fleck=soft(sin(7.*atan(r.z,r.x)),.081)*soft(r.y-.3,.045);
    vec3 c=mix(rgb(83.,56.,39.),rgb(238.,184.,110.),room);
    c+=vec3(1.,.86,.63)*(.91*strip+.72*glint+.85*fleck);
    c+=vec3(.48,.36,.23)*rim;
    c+=vec3(.63,.46,.23)*pow(f,3.);
    coverage=clamp(.115+.47*rim+.39*strip+.25*glint+.136*room+.15,.1,.87);
    return c*(1.+.54*shimmer);
  `,
    0xffce95,
  );
  glass.side = T.FrontSide;
  glass.transparent = true;
  glass.depthWrite = false;
  return glass;
}

// Only the broad scatter is camera-facing. The actual light comes from
// four filaments inside the glass, also visible through the mirrors.
function scatter() {
  return new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { t: clock },
    vertexShader: `
      uniform float t;
      varying vec2 disc;
      varying float energy;
      void main(){
        vec4 p=modelMatrix*instanceMatrix[3];
        ${twinkle}
        p=viewMatrix*p;
        float r=length(instanceMatrix[0].xyz);
        vec4 clip=projectionMatrix*p;
        disc=position.xy*2.;
        clip.xy+=disc*5.8*r*vec2(projectionMatrix[0].x,projectionMatrix[1].y);
        energy=length(instanceMatrix[1].xyz)*(1.+shimmer);
        gl_Position=clip;
      }`,
    fragmentShader: `
      varying vec2 disc;
      varying float energy;
      void main(){
        float d=dot(disc,disc);
        float diff=.69*exp(-d*99.)+.125*exp(-d*24.)+.02*exp(-d*5.8);
        gl_FragColor=vec4(vec3(1.,.465,.145)*diff*energy*(1.-smoothstep(.64,1.,d)),1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Add the envelope, support wires, four luminous filaments and their halo together.
// A shared origin prevents offset glows at low or oblique viewing angles.
export function filamentLamps() {
  const envelope = lampEnvelope();
  const globes = new Batch(envelope, bulbGlass());
  const stem = rods(solid(0xb69c74, 0.32, 0.55), 8);
  const tungsten = rods(emitter('Tungsten filament', 0xffc16b, 6.7), 8);
  const haze = cards(scatter());

  function add(x: number, center: number, z: number, r: number, rotation: number, power: number) {
    globes.put(x, center, z, r);
    stem.put(x, center + r * 0.8, z, 0.0036, r * 0.78, 0.0036);
    const foot = v(x, center - r * 0.38, z);
    const head = v(x, center + r * 0.39, z);
    for (let k = 0; k < 4; k++) {
      const a = rotation + k * half;
      const base = v(x + r * 0.24 * Math.cos(a), center - r * 0.323, z + r * 0.24 * Math.sin(a));
      const end = v(x + r * 0.15 * Math.cos(a + 0.52), center + r * 0.33, z + r * 0.15 * Math.sin(a + 0.52));
      stem.rod(head, end, 0.00055);
      stem.rod(foot, base, 0.0005);
      tungsten.rod(base, end, r * 0.039);
    }
    haze.put(x, center, z, r, power * (0.92 + 0.08 * Math.cos(rotation)), r);
  }
  function finish(parent: T.Group) {
    for (const batch of [globes, stem, tungsten]) batch.finish(parent);
    const glow = haze.finish(parent);
    glow.userData.omit = true;
    glow.renderOrder = 2;
    glow.frustumCulled = false;
  }

  return { add, finish };
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { black, clock, crystal, emitter, lit, seed, solid, surface } from './materials';
import { Batch, balls, box, boxes, cards, ground, group, half, lathe, panel, rods, v } from './model';

const video = surface(
  'Serum film · micro oil',
  `
  vec2 q=uv*vec2(3.6,1.);
  vec2 p1=q-vec2(1.44+.31*sin(.26*t),.52+.23*sin(.59*t));
  float r=length(p1);
  // Smooth the radial flow at its origin to avoid a bright pinched point.
  float streak=field(vec2(3.2*r-.11*t,3.6*p1.y/sqrt(.16+r*r)+.45*sin(t*.3+r*4.)));
  float b=field(q*3.2+streak*.31-.08*t);
  float rib=soft(r-.42-.055*sin(t),.027);
  vec3 c=mix(rgb(203.,147.,95.),rgb(255.,250.,231.),smoothstep(.16,.76,.7*streak+.57*b));
  c+=rib*.2-.134*soft(r-.369,.024);
  c+=vec3(-.035,.02,.031)*soft(streak-.497,.143);
  for(int i=0;i<3;i++){
    float j=float(i);
    vec2 tile=q*(13.+15.*j)+vec2(.0,-.084*t);
    vec2 id=floor(tile);
    float h=hash(id);
    vec2 d=fract(tile)-.5;
    float l=length(d);
    c+=smoothstep(.72,.99,h)*(-vec3(.23,.21,.16)*soft(l-.29*h,.055)+.25*soft(length(d-.13),.126));
  }
  float caustic=sin(8.*q.x+3.1*q.y+.92*t+3.*b);
  c+=vec3(.023,.016,.009)*caustic*soft(streak-.54,.24);
  return c*(.813+.117*cos((q.y-.5)*3.))+.034*rough(q*1223.);
`,
  0xefd4af,
);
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
function bulbGlass(on: boolean) {
  const glass = surface(
    on ? 'Incandescent glass' : 'Clear bulb glass',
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
    float hot=${on ? '1.' : '0.'};
    c+=vec3(.54,.39,.20)*hot*pow(f,3.);
    coverage=clamp(.115+.47*rim+.39*strip+.25*glint+.136*room+.15*hot,.1,.87);
    return c*(1.+.54*hot*shimmer);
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
        float diff=.42*exp(-d*119.)+.103*exp(-d*24.)+.02*exp(-d*5.8);
        gl_FragColor=vec4(vec3(1.,.465,.145)*diff*energy*(1.-smoothstep(.64,1.,d)),1.);
        #include <colorspace_fragment>
      }`,
  });
}
const carpet = surface(
  'Black felt',
  `
  float side=abs(p.z+32.7);
  float end=pool(p.xz-vec2(5.2,-32.72),vec2(2.55,1.5));
  float wash=soft(side-1.47,.34)*(.55+.45*cos(3.222*(p.x+5.38)));
  float traffic=.012*soft(side,.58)*(.47+field(p.zx*vec2(4.,1.1)));
  return rgb(22.,15.,13.)+.84*pile(p.zx)+traffic+.085*exp(-abs(p.z+34.4)*2.)+.013*side
    +vec3(.27,.153,.059)*end+vec3(.086,.068,.042)*wash;
`,
  0x19120c,
);
const opal = crystal('Faceted droplets', 0xe9cba5, 0.016);
const cable = lit(0x211811);
const velvet = lit(0x0c0806);

function bulbs(parent: T.Group) {
  const rng = seed(662);
  const bead = balls(opal),
    flex = rods(cable, 7);
  const antique = solid(0x83532f, 0.37, 0.78);
  const socket = new Batch(
    lathe(
      [
        [0.014, -0.062],
        [0.018, -0.061],
        [0.019, -0.057],
        [0.018, -0.054],
        [0.016, -0.053],
        [0.016, -0.023],
        [0.015, -0.019],
        [0.009, -0.013],
        [0.006, -0.012],
        [0.006, 0],
        [0, 0],
      ],
      28,
    ),
    antique,
  );
  const thread = rods(solid(0xb78143, 0.39, 0.68), 24),
    sleeve = rods(black, 16);
  const envelope = lampEnvelope();
  const globes = new Batch(envelope, bulbGlass(true)),
    off = new Batch(envelope, bulbGlass(false));
  const stem = rods(solid(0xb69c74, 0.32, 0.55), 8);
  const tungsten = rods(emitter('Tungsten filament', 0xffc16b, 6.7), 8);
  const haze = cards(scatter());
  for (let i = 0; i < 23; i++) {
    const x = -6.32 + i * 0.506;
    flex.rod(v(x, 4.02, -34.37), v(x, 4.02, -31.02), 0.012);
    for (let j = 0; j < 7; j++) {
      const z = -34.23 + j * 0.475;
      const y = 2.15 + rng() * 1.61;
      const drop = j % 3 !== 0 && rng() < 0.47;
      const cord = drop ? 0.0013 : 0.0027;
      flex.put(x, (4.025 + y) / 2, z, cord, 4.025 - y, cord);
      if (drop) {
        bead.put(x, y, z, 0.013);
        continue;
      }
      const on = rng() > 0.16;
      const r = 0.035 + rng() * 0.009;
      const center = y - 0.061 - 1.15 * r;
      socket.put(x, y, z, 1);
      sleeve.put(x, y - 0.003, z, 0.0068, 0.015, 0.0068);
      for (const dy of [0.027, 0.046, 0.051]) thread.put(x, y - dy, z, 0.0166, 0.0017, 0.0166);
      thread.put(x, y - 0.061, z, 0.0182, 0.002, 0.0182);
      (on ? globes : off).put(x, center, z, r);
      stem.put(x, center + r * 0.8, z, 0.0036, r * 0.78, 0.0036);
      const rotation = (i * 7 + j) * 0.82;
      const foot = v(x, center - r * 0.38, z);
      const head = v(x, center + r * 0.39, z);
      for (let k = 0; k < 4; k++) {
        const a = rotation + k * half;
        const base = v(x + r * 0.24 * Math.cos(a), center - r * 0.323, z + r * 0.24 * Math.sin(a));
        const end = v(x + r * 0.15 * Math.cos(a + 0.52), center + r * 0.33, z + r * 0.15 * Math.sin(a + 0.52));
        stem.rod(head, end, 0.00055);
        stem.rod(foot, base, 0.0005);
        (on ? tungsten : stem).rod(base, end, r * (on ? 0.034 : 0.015));
      }
      if (on) haze.put(x, center, z, r, 0.81 + 0.135 * Math.cos(rotation), r);
    }
    for (let k = 0; k < 6; k++) {
      const z = -34.25 + k * 0.55;
      const offset = 0.116 + rng() * 0.19;
      const end = 2.09 + rng() * 0.54;
      // Bridge the second set of drops back to their own overhead cable.
      flex.rod(v(x, 4.02, z), v(x + offset, 4.02, z), 0.004);
      flex.put(x + offset, (4.02 + end) / 2, z, 0.00087, 4.02 - end, 0.00087);
      for (let j = 0; j < 6; j++) {
        const y = end + ((4 - end) * j) / 6;
        const skip = rng() < 0.15;
        if (skip && j > 0) continue;
        const r = skip ? 0.009 : 0.006 + 0.012 * rng();
        bead.put(x + offset, y, z, r);
      }
    }
  }
  for (const b of [bead, flex, socket, thread, sleeve, globes, off, stem, tungsten]) b.finish(parent);
  const glow = haze.finish(parent);
  glow.userData.omit = true;
  glow.renderOrder = 2;
  glow.frustumCulled = false;
}

// Preserve the reflected linear light levels up to a single exposure pass.
// The stock overlay blend clips colour channels separately on bright glass.
const mirrorShader = {
  name: 'Smoked silver',
  uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    void main(){
      projected=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    varying vec4 projected;
    void main(){
      vec3 light=texture2DProj(tDiffuse,projected).rgb;
      gl_FragColor=vec4(color*light+vec3(.0016,.0013,.0011),1.);
      #include <colorspace_fragment>
    }`,
};
function mirror(parent: T.Group, w: number, x: number, z: number, yaw: number, hdr: boolean) {
  const o = new Reflector(new T.PlaneGeometry(w, 4.14), {
    clipBias: 0.001,
    textureWidth: 1,
    textureHeight: 1,
    multisample: 0,
    color: yaw === -half ? 0xe2dcd6 : 0xded8d3,
    shader: mirrorShader,
  });
  const target = o.getRenderTarget();
  if (!hdr) target.texture.type = T.UnsignedByteType;
  o.position.set(x, 2.07, z);
  o.rotation.y = yaw;
  o.name = 'Smoked mirror';
  o.userData.mirror = true;
  parent.add(o);
  return target;
}
export function serum(root: T.Scene, hdr: boolean) {
  const g = group(root, '05  Serum · infinity gallery');
  ground(g, carpet, -0.65, 0.031, -32.68, 11.73, 3.48);
  box(g, lit(0x151114), -0.65, 4.189, -32.7, 11.74, 0.14, 3.44);
  panel(g, video, -0.644, 1.49, -34.39, 11.71, 2.97);
  panel(g, velvet, -0.644, 3.56, -34.39, 11.71, 1.21);
  for (const [z, d] of [
    [-31.55, 1.13],
    [-34.25, 0.31],
  ]) {
    box(g, velvet, -6.44, 2.04, z, 0.11, 4.08, d);
  }
  box(g, velvet, -6.44, 3.33, -33.16, 0.11, 1.64, 2.14);
  box(g, velvet, 4.41, 3.42, -31.02, 1.68, 1.43, 0.08);
  const targets = [mirror(g, 10.1, -1.45, -31.02, Math.PI, hdr), mirror(g, 3.42, 5.2, -32.7, -half, hdr)];
  const lines = boxes(solid(0x241a18, 0.42, 0.6));
  for (let i = 0; i < 9; i++) {
    const x = -6.44 + 1.25 * i;
    lines.put(x, 2.08, -31.033, 0.012, 4.14, 0.012);
  }
  for (let i = 0; i < 4; i++) lines.put(5.185, 2.08, -34.38 + i * 1.117, 0.014, 4.14, 0.014);
  for (let i = 0; i < 5; i++) {
    const z = -34.34 + i * 0.828;
    lines.put(-0.65, 4.043, z, 11.64, 0.021, 0.021);
  }
  // Keep the recessed channels clear of the two door openings.
  lines.put(-1.45, 0.048, -31.036, 10.1, 0.072, 0.028);
  lines.put(5.181, 0.048, -32.7, 0.031, 0.072, 3.42);
  lines.finish(g);
  for (let i = 0; i < 5; i++)
    for (const side of [-1, 1]) {
      const x = -5.38 + i * 1.95,
        z = -32.7 + side * 1.54;
      const m = box(g, velvet, x, 0.15, z, 0.416, 0.233, 0.29);
      m.rotation.x = side * 0.64;
      box(g, black, x, 0.049, z, 0.44, 0.055, 0.32);
    }
  bulbs(g);
  // Match the main view aspect ratio and spend the higher pixel budget
  // on the long wall. A resize never allocates a new reflector or camera.
  function resizeMirrors(w: number, h: number, coarse: boolean, samples: number) {
    for (const [i, target] of targets.entries()) {
      const limit = (coarse ? 930000 : 2450000) * (i === 0 ? 1 : 0.53);
      const k = Math.min(1, Math.sqrt(limit / (w * h)));
      target.samples = coarse ? 0 : samples;
      target.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    }
  }
  return { hall: g, resizeMirrors };
}

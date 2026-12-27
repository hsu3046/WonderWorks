// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Tiny fireworks for the receiver. All coordinates are in centimetres.
// Each trail is part of a particle's past trajectory, so an exact seek,
// reverse step or a new camera pose needs no simulation history.
import * as T from 'three';
import { RAIL, type XYZ } from './plan.ts';
import { cue } from './cues.ts';
import { rand, tau } from './kit.ts';

const gold: XYZ = [1, 0.405, 0.047],
  honey: XYZ = [1, 0.676, 0.179],
  pearl: XYZ = [1, 0.876, 0.571],
  poppy: XYZ = [1, 0.035, 0.077],
  rose: XYZ = [1, 0.076, 0.274],
  tide: XYZ = [0.017, 0.643, 1],
  mint: XYZ = [0.035, 1, 0.535];

// The first pair opens with the card. The high shells show above it
// even on a phone. Keep every shell behind the paper and away from the lamp.
type Shell = [delay: number, x: number, y: number, z: number, radius: number, colour: XYZ, stars: number];
export const shells: Shell[] = [
  [0.2055, -19, 31, -10, 8.2, poppy, 93],
  [0.253, 17.6, 31, -8, 7.1, tide, 82],
  [0.352, 2.4, 37.2, -13, 6.4, gold, 74],
  [0.455, -21.9, 24.5, -12, 6.5, mint, 63],
  [0.517, 20.4, 23.5, -9.6, 6.1, rose, 61],
  [0.587, 7.4, 36.4, -12, 5.8, poppy, 68],
  [0.653, -10.7, 34.3, -10, 5.2, tide, 60],
  [0.718, 15.4, 26.9, -7.3, 6.3, gold, 75],
  [0.789, -16.6, 27.8, -7.7, 6.3, rose, 74],
  [0.888, 3, 35.7, -12, 5.5, honey, 82],
  [0.924, 17.6, 30.1, -8.3, 6.3, tide, 71],
  [0.949, -14.5, 30.1, -7.4, 5.8, gold, 64],
];

// Each side has one area of reflected light. Pool the light from nearby
// bursts and the fountain instead of giving each ember its own point light.
export function receiverLights(scene: T.Scene) {
  const sources = [-1, 1].map(side => {
    const light = new T.PointLight(0xffffff, 0, 24, 2);
    light.position.set(110 + side * 13, 20.8, RAIL + 1.7);
    scene.add(light);
    return { side, light };
  });
  return (t: number) => {
    const age = t - cue.button;
    for (const { side, light } of sources) {
      light.intensity = 0;
      if (age < 0.029) continue;
      const ignition = T.MathUtils.smoothstep(age, 0.029, 0.09);
      const base = ignition * (16 + 2.5 * Math.sin(41 * age + side) + 1.5 * Math.sin(29 * age - 2 * side));
      light.color.setRGB(base, 0.49 * base, 0.112 * base);
      for (const [when, x, , , radius, tint] of shells) {
        const dt = age - when;
        if (dt < 0 || dt > 0.22) continue;
        const distance = 1 / (1 + ((x - side * 13) / 9) ** 2);
        const power = radius * 6 * distance * T.MathUtils.smoothstep(dt, 0, 0.012) * Math.exp(-dt * 17);
        light.color.r += power * (0.43 + 0.57 * tint[0]);
        light.color.g += power * (0.34 + 0.66 * tint[1]);
        light.color.b += power * (0.21 + 0.79 * tint[2]);
      }
      const intensity = Math.max(1, light.color.r, light.color.g, light.color.b);
      light.color.multiplyScalar(1 / intensity);
      light.intensity = intensity;
    }
  };
}

const vertex = /* glsl */ `
  attribute vec4 startAt, launch, colourSize, life;
  uniform float time, height, focus, aperture;
  varying vec2 coord;
  varying vec3 colour;
  varying float kind, shine, fraction;
  void main() {
    float age = time - startAt.w;
    float duration = life.x;
    if(age < 0. || age >= duration || (position.z == 0. && life.y == 0.)) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    // Closed-form motion under gravity and linear air drag. Heavy shells,
    // powder and cooling sparks have different terminal speeds.
    float k=launch.w;
    float head=step(.5,position.z);
    float u = (1.-head)*position.y;
    float t = age - u*min(age,life.y*(1.-.58*smoothstep(.085,.24,age)));
    float decay = exp(-k*t);
    vec3 terminal = vec3(0.,-980.665/k,0.);
    vec3 impulse = launch.xyz-terminal;
    vec3 p=startAt.xyz + terminal*t + impulse*((1.-decay)/k);
    vec3 velocity=terminal+impulse*decay;
    // A soft cross-draught only catches sparks after the initial burst.
    vec2 wind = vec2(26.*sin(life.z),11.*cos(life.z*2.));
    float drift = max(0., t-.108);
    p.xz+=wind*drift*drift;
    velocity.xz+=2.*wind*drift;
    bool stationary = life.w > 2.5;
    if(stationary) p=startAt.xyz;
    vec4 mv = modelViewMatrix * vec4(p,1.);
    vec3 v=mat3(modelViewMatrix)*velocity;
    float px = max(.0001, -2.*mv.z / (height*projectionMatrix[1][1]));
    float fade = smoothstep(.0,min(.012,duration*.18),age)*(1.-smoothstep(.39,1.,age/duration));
    // Hide sparks just before they touch the lid or enter the track.
    fade *= smoothstep(16.6,17.18,p.y)*smoothstep(.9,5.,-mv.z);
    float sparkle = .5 + .5*sin(life.z + age*(44.+19.*fract(life.z)));
    float w = colourSize.w;
    if(life.w > 3.5) {
      fade *= .73+.27*sparkle;
    } else if(stationary) {
      w *= .8+.95*age/duration;
      fade *= exp(-age*35.);
    }
    float blur = min(3.*w, .0024*abs(-mv.z-focus)*aperture);
    // Convolve the filament with both a pixel footprint and the lens circle.
    // Preserve integrated energy when zooming out on narrow screens.
    float r=length(vec3(w,blur,.69*px));
    float amount = w/r;
    vec2 a = v.xy*(-mv.z) + mv.xy*v.z;
    vec2 normal=vec2(-a.y,a.x)/max(.0001,length(a));
    vec2 offset = head > .5 ? position.xy * 13. : normal*(position.x*5.2);
    mv.xy += offset*r;
    gl_Position = projectionMatrix*mv;
    kind = head * life.w;
    coord = position.xy;
    fraction = u;
    shine = sparkle;
    colour=colourSize.xyz*fade*amount*mix(.78,1.17,sparkle);
    if(head==1.) colour*=amount;
  }`;

const fragment = /* glsl */ `
  uniform sampler2D roomDepth;
  varying vec2 coord;
  varying vec3 colour;
  varying float kind, shine, fraction;
  void main() {
    // Compare with the resolved room depth in the exact same pixel.
    // The card can hide a comet, but the particle never writes room depth.
    if (gl_FragCoord.z > texelFetch(roomDepth, ivec2(gl_FragCoord.xy), 0).r) discard;
    vec3 radiance;
    if (kind < .5) {
      float w=coord.x*5.2;
      float a=1.-smoothstep(0.,1.,fraction);
      float core=.93*exp(-2.1*w*w)*(.34+.66*a);
      float halo=exp(-.29*w*w)*.070+exp(-.162*w*w)*.019;
      radiance=colour*(core+halo)*a;
    } else {
      vec2 p=coord*13.;
      float rr=dot(p,p);
      float core=exp(-1.9*rr);
      float halo=exp(-.38*rr)*.26+exp(-.09*rr)*.050+exp(-.035*rr)*.014;
      float glint=0.;
      if(kind > 1.5 && kind < 3.5){
        vec2 ray=abs(p);
        glint=exp(-min(ray.x,ray.y)*3.1-.55*(ray.x+ray.y))*shine*.93;
      }
      radiance=colour*(core*3.4+glint+halo);
    }
    gl_FragColor=vec4(radiance,1.);
  }`;

export function fireworks(roomDepth: T.DepthTexture | null) {
  const scene = new T.Scene();
  scene.background = new T.Color(0);
  const rng = rand(20270101);
  const between = (a: number, b: number) => a + (b - a) * rng();
  const start: number[] = [],
    launch: number[] = [],
    paint: number[] = [],
    settings: number[] = [];
  function spark(
    origin: XYZ,
    t: number,
    velocity: XYZ,
    drag: number,
    color: XYZ,
    strength: number,
    width: number,
    life: number,
    tail: number,
    glint = false,
    fixed = 0,
  ) {
    start.push(...origin, t);
    launch.push(...velocity, drag);
    paint.push(color[0] * strength, color[1] * strength, color[2] * strength, width);
    settings.push(life, tail, between(0, tau), fixed || (glint ? 2 : 1));
  }
  for (const [when, x, y, z, radius, color, count] of shells) {
    const centre: XYZ = [x, y, z];
    // One rising comet meets each burst, including gravity along its climb.
    const climb = 0.152,
      drag = 4,
      travel = (1 - Math.exp(-drag * climb)) / drag;
    const launchX = Math.sign(x) * 10.5;
    spark(
      [launchX, 17.2, -1],
      when - climb,
      [(x - launchX) / travel, (y - 17.2 + (980.665 / drag) * (climb - travel)) / travel, (z + 1) / travel],
      drag,
      honey,
      3.35,
      0.06,
      climb + 0.002,
      0.045,
      true,
    );
    spark(centre, when, [0, 0, 0], 19, honey, 2.8, 0.47, 0.087, 0, true, 3);
    // A Fibonacci shell fills the volume, with a smaller warm pistil.
    const spin = between(0, tau);
    for (let i = 0; i < count; i++) {
      const phi = spin + i * 2.399963 + between(-0.1, 0.1);
      const depth = 1 - (2 * (i + 0.5)) / count;
      const face = Math.sqrt(1 - depth * depth);
      const outer = i % 4 !== 0;
      const spread = radius * (outer ? between(0.81, 1.105) : between(0.36, 0.68));
      const k = between(20, 30);
      const velocity: XYZ = [
        Math.cos(phi) * face * spread * k,
        Math.sin(phi) * face * spread * k + 27,
        depth * spread * k * 0.77,
      ];
      const tone = outer ? (i % 3 === 0 ? honey : color) : i % 8 === 0 ? gold : pearl;
      const born = when + between(0, 0.008);
      const lifetime = between(0.188, 0.34);
      spark(
        centre,
        born,
        velocity,
        k,
        tone,
        between(1.7, 3.7),
        between(0.022, 0.048),
        lifetime,
        between(0.052, 0.139),
        i % 7 === 0,
      );
      // Small embers break off at distinct points along the parent arc.
      const n = i % 2 === 0 ? 4 : 2;
      for (let j = 0; j < n; j++) {
        const t = ((j + between(0.27, 1.05)) * 0.105) / n;
        const flight = (1 - Math.exp(-k * t)) / k;
        const pos: XYZ = [
          x + velocity[0] * flight,
          y + velocity[1] * flight - (980.665 / k) * (t - flight),
          z + velocity[2] * flight,
        ];
        const drift: XYZ = [velocity[0] * Math.exp(-k * t) * 0.26 + between(-4, 4), between(-11, 7), between(-4, 4)];
        spark(
          pos,
          born + t,
          drift,
          between(38, 68),
          j % 3 === 1 ? tone : honey,
          between(0.62, 2.6),
          between(0.018, 0.06),
          between(0.095, 0.25),
          0,
          j % 4 === 0,
        );
      }
    }
  }

  // Two miniature gold fountains on the far lip, clear of the card guides.
  for (const side of [-1, 1])
    for (let i = 0; i < 241; i++) {
      const t = between(0.029, 1.004);
      const angle = between(0.11, 0.86),
        speed = between(79, 192);
      const v: XYZ = [side * speed * Math.sin(angle), speed * Math.cos(angle), between(-41, 24)];
      spark(
        [side * 10.59, 17.21, -0.3],
        t,
        v,
        between(3, 7),
        i % 3 ? gold : pearl,
        between(1.3, 3.35),
        between(0.022, 0.048),
        between(0.128, 0.296),
        between(0.012, 0.042),
        i % 6 === 0,
      );
    }

  for (const side of [-1, 1])
    spark([side * 10.59, 17.32, -0.3], 0.029, [0, 0, 0], 1, gold, 2.15, 0.21, 2.7, 0, false, 4);

  // Curved strips plus camera-facing cores, in one instanced draw.
  const geo = new T.InstancedBufferGeometry();
  const positions: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 18; i++) {
    positions.push(-1, i / 18, 0, 1, i / 18, 0);
    const a = 2 * i;
    if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
  }
  const j = positions.length / 3;
  positions.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1);
  indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  for (const [name, values] of Object.entries({ startAt: start, launch, colourSize: paint, life: settings }))
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), 4));
  geo.instanceCount = start.length / 4;
  const uniforms = {
    roomDepth: { value: roomDepth },
    time: { value: -1 },
    height: { value: 720 },
    focus: { value: 40 },
    aperture: { value: 1 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
  });
  const show = new T.Mesh(geo, mat);
  show.name = 'New Year fireworks';
  show.position.set(110, 0, RAIL);
  show.frustumCulled = false;
  scene.add(show);
  return {
    scene,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
    update(t: number, height: number, focus: number, aperture: number) {
      const age = t - cue.button;
      show.visible = age > 0.029;
      uniforms.time.value = age;
      uniforms.height.value = height;
      uniforms.focus.value = focus;
      uniforms.aperture.value = aperture;
      return T.MathUtils.smoothstep(age, 0.024, 0.205);
    },
  };
}

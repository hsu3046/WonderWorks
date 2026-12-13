// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { black, ivory, led, lit, paint, seed, solid, stone, surface, trim } from './materials';
import {
  bevel,
  box,
  boxes,
  contact,
  cylinder,
  ground,
  group,
  half,
  label,
  lathe,
  mesh,
  panel,
  pi,
  rods,
  v,
} from './model';
import { hangingLocks, lock, Products } from './products';
import { displayPose, salonRing } from './plan';

function canopyShadow() {
  const random = seed(129);
  return paint(960, 640, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 960, 640);
    c.strokeStyle = '#666';
    c.fillStyle = '#666';
    // Blur the completed mask once. Filtering thousands of individual leaves
    // allocates a temporary render surface for every branch and leaf.
    const mask = document.createElement('canvas');
    mask.width = c.canvas.width;
    mask.height = c.canvas.height;
    function draw(x: number, y: number, angle: number, d: number, n: number) {
      const X = x + Math.sin(angle) * d,
        Y = y - Math.cos(angle) * d;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.lineWidth = 0.65 * n;
      c.stroke();
      if (n < 4) {
        for (let i = 0; i < 8; i++) {
          c.beginPath();
          c.ellipse(X + 59 * (random() - 0.5), Y + 56 * (random() - 0.5), 2, 6, random() * pi, 0, 2 * pi);
          c.fill();
        }
      }
      if (n > 0)
        for (const side of [-1, 1]) draw(X, Y, angle + random() * side * 0.72, d * (0.61 + random() * 0.21), n - 1);
    }
    for (const x of [203, 757])
      for (let i = 0; i < 3; i++) draw(x, 647, (random() - 0.48) * 0.48, 102 + random() * 39, 7);
    mask.getContext('2d')!.drawImage(c.canvas, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 960, 640);
    c.filter = 'blur(4px)';
    c.drawImage(mask, 0, 0);
  });
}

const voile = surface(
  'Backlit linen',
  `
  vec2 q=p.xz-vec2(4.4,-25.9);
  float a=atan(q.y,q.x);
  float h=p.y;
  float weft=weave(vec2(uv.x*12.,h));
  float crease=field(vec2(uv.x*57.,h*1.46));
  weft+=.05*(crease-.5)*(.22+.78*soft(h-.34,.58));
  float toe=exp(-max(0.,h-.065)*6.);
  float head=exp(-max(0.,3.72-h)*6.5);
  float leak=.33*head+.37*toe;
  float downlight=.067*soft(h-2.21,1.24)*soft(a,.55);
  vec3 inner=vec3(.795,.758,.717)+.041*cos(4.*a)+.025*soft(h-1.55,1.82)+downlight;
  inner+=.053*soft(a+.65,1.16)*soft(h-2.,1.4);
  vec3 outer=vec3(.68,.686,.702)+.061*sin(a*6.)+.044*soft(h-2.41,1.31);
  float layer=1.-texture2D(artwork,vec2(.5+a*.52,h/4.3)).r;
  // The two faces of the exported scrim share a single texture.
  vec3 c=mix(outer,inner,bake?.72:smoothstep(-.19,.14,-dot(normalize(q),V.xz)));
  return c+leak*vec3(1.12,1.,.83)+weft-layer*.138;
`,
  0xf3e9dc,
  canopyShadow(),
);

const concrete = surface(
  'Honed concrete',
  `
  vec2 q=p.xz;
  float r=distance(q,vec2(4.4,-25.9));
  float dust=rough(q*312.)*.093+rough(q*89.)*.058+(.5-field(q*3.))*.06;
  float dark=field(q*.55);
  vec3 floorColor=mix(rgb(151.,130.,108.),rgb(215.,204.,191.),smoothstep(.94,5.6,r));
  floorColor+=.12*(dark-.5)-.084*soft(r,1.68);
  // Broad penumbra under the overhang and a darker contact at the foot.
  floorColor*=1.-.59*soft(r,.782)-.18*soft(r,.374);
  vec2 radial=normalize(q-vec2(4.4,-25.9)+vec2(.0001));
  float grazing=pow(1.-sat(abs(V.y)),2.);
  float ring=abs(r-4.);
  floorColor+=vec3(.50,.457,.39)*exp(-ring*4.65);
  floorColor+=vec3(.171,.168,.161)*grazing*exp(-ring*.63)
        *(.48+.52*abs(dot(radial,V.xz)));
  float engraving=distance(q,vec2(4.56,-21.597));
  floorColor*=1.-.27*soft(engraving-1.,.18)-.14*soft(engraving-.98,.49);
  floorColor+=vec3(.128,.154,.191)*exp(-abs(p.z+18.)*.93);
  floorColor+=vec3(.219,.068,-.019)*pool(q-vec2(-4.,-23.32),vec2(3.1,2.83));
  float contact=1.-.17*exp(-abs(p.x+6.5)*3.);
  // Flush 1.8 m slabs with narrow, anti-aliased saw cuts and worn shoulders.
  vec2 m=q-vec2(4.4,-25.9);
  vec2 toCut=abs(fract(m/1.8)-.5)*1.8;
  vec2 aa=clamp(fwidth(m)*.62,vec2(.001),vec2(.12));
  vec2 cuts=(1.-smoothstep(vec2(.002)-aa,vec2(.002)+aa,toCut))*min(vec2(1.),.002/aa);
  float joint=max(cuts.x,cuts.y);
  float buffed=soft(r-2.09,.75)+.74*soft(p.x-.15,.86);
  float use=min(1.,buffed)*(.32+.68*field(q*2.45));
  float scuff=rough(vec2(q.x*.81+q.y*.58,q.y*.81-q.x*.58)*vec2(7.,113.));
  floorColor+=.043*use*(grazing+scuff)+.017*soft(min(toCut.x,toCut.y)-.006,.004);
  float wall=min(abs(p.x-8.91),abs(p.z+30.88));
  contact*=1.-.21*exp(-wall*4.53)-.155*joint;
  return floorColor*contact+dust*(1.-.31*use);
`,
  0xb9ab9a,
);

function screen(g: T.Group) {
  const { radius, ceiling, insert } = salonRing;
  const rim = solid(0xe9e3da, 0.37);
  for (const [start, end] of [
    [0.292, 1.5 * pi - 0.233],
    [1.5 * pi + 0.233, pi * 2 - 0.292],
  ]) {
    const length = end - start;
    mesh(
      g,
      new T.CylinderGeometry(radius, radius, 3.7, Math.ceil(length * 53), 1, true, start, length),
      voile,
      0,
      1.92,
      0,
    );
    for (const y of [0.072, 3.79]) {
      mesh(
        g,
        new T.CylinderGeometry(radius + 0.047, radius + 0.047, 0.106, 138, 1, true, start, length),
        rim,
        0,
        y,
        0,
      );
      mesh(
        g,
        new T.CylinderGeometry(radius - 0.018, radius - 0.018, 0.033, 138, 1, true, start, length),
        led,
        0,
        y + 0.022,
        0,
      );
    }
    const n = Math.round(length * 2.46);
    for (let k = 0; k <= n; k++) {
      const a = start + (length * k) / n;
      box(g, rim, Math.sin(a) * radius, 1.92, Math.cos(a) * radius, 0.039, 3.81, 0.058, a);
    }
  }
  // The suspended locks attach to a recessed, softly lit satin inset.
  const inset = surface(
    'Satin canopy',
    `
    vec2 q=p.xz-vec2(${salonRing.x},${salonRing.z});
    float r=length(q);
    float edge=abs(r-${insert});
    float shade=.89-.093*sq(r/${insert})-.164*exp(-edge*15.);
    float glow=.106*soft(edge-.053,.044);
    vec3 c=vec3(1.,.951,.884)*shade+glow*vec3(1.,.8,.59);
    return c+.024*(field(q*4.1)-.5)+.026*rough(q*227.);
  `,
    0xe4dacf,
  );
  cylinder(g, lit(0xfff6e7), 0, 3.86, 0, radius + 0.02, 0.073, 144);
  cylinder(g, solid(0x897464, 0.42, 0.62), 0, ceiling + 0.026, 0, insert + 0.009, 0.049, 144);
  const face = mesh(g, new T.CircleGeometry(insert, 144), inset, 0, ceiling, 0);
  face.rotation.x = half;
  for (const [r, h, tube, mat] of [
    [radius - 0.05, 3.797, 0.023, ivory],
    [insert, ceiling + 0.003, 0.012, trim],
    [insert + 0.033, ceiling + 0.019, 0.009, led],
  ] as const) {
    mesh(g, new T.TorusGeometry(r, tube, 10, 144), mat, 0, h, 0).rotation.x = half;
  }
}

function island(g: T.Group) {
  const bowl: [number, number][] = [
    [0, 0.015],
    [0.24, 0.015],
  ];
  for (let i = 0; i <= 34; i++) {
    const a = 0.23 + ((half - 0.23) * i) / 34;
    bowl.push([1.091 * Math.sin(a), 1.066 - 0.99 * Math.cos(a)]);
  }
  bowl.push(
    [1.091, 1.08],
    [1.089, 1.087],
    [1.085, 1.093],
    [1.079, 1.097],
    [1.073, 1.099],
    [0.995, 1.099],
    [0.994, 1.108],
    [0.85, 1.108],
    [0.85, 1.082],
    [0, 1.082],
  );
  mesh(g, lathe(bowl, 192), stone);
  cylinder(g, lit(0x322825), 0, 0.021, 0, 0.251, 0.011, 72);
  contact(g, 0, 0.014, 0, 2.08, 1.84);

  const geo = new T.CircleGeometry(0.853, 112);

  const ripples = surface(
    'Water catchlights',
    `
    vec2 delta=p.xz-vec2(4.4,-25.9);
    float time=bake ? 0. : t;
    vec2 flow=.17*vec2(sin(.67*time+delta.y*11.),cos(.82*time-7.*delta.x));
    vec2 q=delta*vec2(25.,31.)+flow;
    vec2 slope=vec2(field(q+.3*flow),field(q.yx+23.-flow))-.5;
    vec3 r=reflect(-V,normalize(vec3(slope.x*.89,1.,slope.y*.84)));
    float poolLight=.25*soft(r.y-.43,.17)+.34*soft(r.y-.34,.045)*soft(r.z-.21,.62);
    float dapple=.27*soft(slope.x-.095,.051)*soft(slope.y-.07,.12);
    vec3 c=rgb(154.,138.,122.)+poolLight+dapple+.18*(slope.x+slope.y);
    c+=vec3(.16,.06,.019)*pool(delta+vec2(.14,0.),vec2(.19,.18));
    return c*(1.-.35*pool(delta,vec2(.13,.19)));
  `,
    0xd4bbaa,
  );
  mesh(g, geo, ripples, 0, 1.094, 0).rotation.x = -half;
  const displayLock = lock(g, 0, 1.094, 0);
  hangingLocks(g);
  const bottles = new Products();
  for (let i = 0; i < 16; i++) {
    const phi = (pi * 2 * (i + 0.5)) / 16;
    for (const [a, small] of [
      [phi - 0.039, true],
      [phi + 0.039, false],
    ] as const) {
      const { x, z, angle } = displayPose(a);
      bottles.add(x, 1.108, z, angle, small, 1.03);
      contact(g, x, 1.108, z, 0.124, 0.114);
    }
  }
  const marble = solid(0xeaded1);
  for (const side of [-1, 1]) {
    const x = 0.751 * side;
    cylinder(g, marble, x, 1.16, 0, 0.059, 0.124);
    for (let i = 0; i < 8; i++)
      cylinder(g, ivory, x + (i - 3) * 0.008, 1.237, 0.019 * Math.sin(i), 0.005, 0.101).rotation.z =
        0.5 * Math.sin(i);
    const plaque = group(g, 'PITERA plaque', x * 0.973, 1.172, -0.285, side * 0.59);
    bevel(plaque, marble, 0, 0, 0, 0.181, 0.14, 0.064, 0.011);
    label(plaque, 'PITERA™', 0, 0.01, 0.0321, 0.117, 0.029, 0, '#845550');
  }
  for (const x of [-1.083, 1.083]) box(g, ivory, x, 1.22, -3.444, 0.026, 1.184, 0.026);
  for (let i = 0; i < 4; i++) {
    const y = 0.858 + i * 0.316;
    bevel(g, ivory, 0, y, -3.313, 2.77, 0.034, 0.338, 0.011);
    box(g, led, 0, y - 0.016, -3.174, 2.697, 0.012, 0.014);
    panel(g, lit(0xc8bfb0), 0, y - 0.064, -3.519, 2.66, 0.075);
    // Leave a sightline through the shackle to the featured serum.
    const count = i === 2 ? 10 : 11;
    for (let j = 0; j < count; j++)
      bottles.add((j / (count - 1) - 0.5) * 2.33, y + 0.017, -3.292, 0, i % 2 === 1, 1.084);
  }
  for (let i = 0; i < 5; i++) bevel(g, marble, (i - 2) * 0.536, 0.443, -3.3, 0.532, 0.801, 0.363, 0.009);
  for (const x of [-0.92, 0.92]) {
    const sign = group(g, 'Product card', x, 0.975, -3.134);
    sign.rotation.x = -0.116;
    bevel(sign, ivory, 0, 0, 0, 0.191, 0.244, 0.009, 0.003);
    label(sign, 'SK-II', 0, 0.05, 0.0046, 0.082, 0.053, 0, '#903744', 'bold 95px Times New Roman');
    label(sign, 'LOCK IN YOUTH', 0, -0.019, 0.0046, 0.131, 0.017, 0, '#6c6056');
  }
  bottles.finish(g);
  return displayLock;
}

export function atelier(root: T.Scene) {
  const g = group(root, '06  Testing salon · circular scrim');
  ground(g, concrete, 1.28, 0.012, -24.54, 15.55, 13.1);
  const foyer = group(g, 'Halo and island', salonRing.x, 0, salonRing.z, -half);
  screen(foyer);
  const displayLock = island(foyer);
  const shell = surface(
    'Trowelled limewash',
    `
    vec2 q=vec2(p.x+p.z,p.y);
    float foot=exp(-max(0.,p.y)*5.);
    float grainy=mineral(q);
    float wipe=field(q*vec2(3.2,.92));
    float cove=pool(q-vec2(-12.48,2.8),vec2(1.93,2.18));
    float edge=min(abs(p.x-8.91)+abs(p.z+30.88),abs(p.y-4.31));
    vec3 tone=mix(rgb(161.,150.,139.),rgb(211.,199.,187.),.46+.31*wipe);
    tone+=vec3(.13,.106,.092)*cove+.061*soft(p.y-2.62,1.29);
    return tone*(1.-(.27+.081*wipe)*foot-.25*exp(-edge*2.1))+grainy;
    `,
    0xc3bdb5,
  );
  const skirting = boxes(solid(0x83776b, 0.49, 0.36));
  skirting.put(8.898, 0.068, -24.55, 0.037, 0.115, 13.1);
  skirting.put(-1.446, 0.068, -30.859, 10.19, 0.115, 0.035);
  skirting.put(7.12, 0.068, -30.859, 3.92, 0.115, 0.035);
  skirting.finish(g);
  box(g, shell, 9, 2.2, -24.55, 0.17, 4.41, 13.1);
  box(g, shell, -1.446, 2.2, -30.92, 10.19, 4.41, 0.085);
  box(g, shell, 7.12, 2.2, -30.92, 3.92, 4.41, 0.085);
  box(g, shell, 4.398, 3.514, -30.92, 1.65, 1.72, 0.082);
  box(g, shell, -6.36, 2.2, -24.55, 0.093, 4.41, 13.1);
  box(g, lit(0x0c0a0d), 1.28, 4.456, -24.5, 15.54, 0.103, 13.05);
  const grid = boxes(black);
  const wires = rods(black, 8);
  for (let i = 0; i < 18; i++) grid.put(-6.41 + i * 0.905, 4.24, -24.5, 0.035, 0.047, 13.19);
  for (let i = 0; i < 15; i++) grid.put(1.25, 4.23, -18.12 - i * 0.91, 15.36, 0.053, 0.037);
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 5; j++) {
      const x = -5.48 + 2.715 * i,
        z = -18.94 - 2.73 * j;
      wires.rod(v(x, 4.11, z), v(x, 4.36, z), 0.058);
      cylinder(g, led, x, 4.1, z, 0.038, 0.022, 12);
    }
  }
  wires.finish(g);
  grid.finish(g);
  // The outer curtain meets a solid right return behind the courtyard photo wall.
  box(g, trim, 9.27, 2.2, -18.15, 0.43, 4.4, 0.21);
  // Flush brushed sill between the glass edge and the inside of the jamb.
  const left = -0.92,
    right = 0.815;
  const mid = (left + right) / 2;
  box(g, solid(0x92877d, 0.53, 0.52), mid, 0.012, -17.99, right - left, 0.022, 0.14);
  const bronzeRail = solid(0x564b43, 0.51, 0.56);
  for (const z of [-18.029, -17.951]) box(g, bronzeRail, mid, 0.023, z, right - left, 0.002, 0.006);
  return { salon: g, island: displayLock };
}

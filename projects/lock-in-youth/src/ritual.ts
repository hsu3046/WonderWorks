// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { black, brass, bronze, glass, ivory, led, lit, red, solid, surface, trim } from './materials';
import {
  ball,
  bevel,
  box,
  cards,
  contact,
  cylinder,
  group,
  half,
  label,
  lettering,
  lathe,
  mesh,
  panel,
  pi,
  sign,
  tube,
} from './model';
import { curtain, garden } from './garden';
import { engravingCenter, salonRing } from './plan';

const linen = surface(
  'Pleated silk · ritual counter',
  `
  float f=abs(dot(N,normalize(vec3(.931,.34,.22))));
  float h=p.y;
  vec3 c=mix(vec3(.526,.528,.573),vec3(.686,.631,.582),sat(-p.z-19.));
  c*=.696+.344*f;
  c*=.75+.25*smoothstep(.02,1.38,h);
  c+=vec3(.133,.17,.217)*pool(p.zy+vec2(19.,-1.62),vec2(1.51,2.66));
  c+=vec3(.517,.344,.129)*pool(p.zy+vec2(23.49,-3.36),vec2(.543+(3.6-h)*.32,2.28));
  c+=vec3(.12,.081,.036)*pool(p.zy+vec2(21.9,-1.93),vec2(1.,1.63));
  float stitch=soft(p.y-.069,.004)+soft(p.y-.054,.005);
  return c*(1.-.138*stitch-.19*exp(-p.y*15.))+weave(vec2(uv.x*6.2,p.y));
`,
  0xd4c8ba,
);
const counter = surface(
  'Warm cove lighting on porcelain',
  `
  float f=.86+.13*dot(N,normalize(vec3(.62,.51,.53)));
  float edge=exp(-abs(p.y-1.037)*14.)*(1.+.032*sin(t*1.28+p.z*1.71));
  float window=smoothstep(-22.,-19.,p.z);
  float shade=.66+.224*smoothstep(.0,.88,p.y)+.064*window;
  vec3 c=mix(vec3(1.,.885,.735),vec3(.814,.901,1.),smoothstep(-23.,-20.,p.z))*shade*f;
  c+=edge*vec3(.38,.296,.181)+vec3(.159,.085,.031)*soft(p.y-.85,.17);
  vec2 face=vec2(p.x+p.z,p.y);
  float wash=field(face*vec2(2.3,4.4));
  float foot=exp(-max(0.,p.y-.052)*9.);
  float join=soft(abs(p.z+21.54)-.79,.003);
  c+=.024*(wash-.5)+.55*mineral(face)-.069*join;
  c*=1.-foot*(.16+.129*wash);
  return c+vec3(.064,.044,.013)*edge*wash;
`,
  0xf9f1ea,
);
const ceramic = surface(
  'Engraving counter',
  `
  vec3 c=vec3(.91,.895,.887)*(.87+.118*dot(N,normalize(vec3(-.42,.83,.34))));
  c+=vec3(.37,.25,.03)*exp(-abs(p.y-.975)*17.);
  c*=.92+.08*smoothstep(0.,.73,p.y);
  vec2 q=vec2(uv.x*6.42,p.y);
  float base=exp(-max(0.,p.y-.05)*8.4);
  float smudge=field(q*vec2(2.1,4.8));
  c*=1.-base*(.165+.18*smudge);
  // Glazed porcelain picks up cool window light and a softer warm cove opposite.
  vec3 r=reflect(-V,N);
  float rim=pow(1.-sat(dot(N,V)),3.);
  float drift=.012*sin(t*.82+p.x*3.1)+.007*cos(t*1.36+p.y*2.6);
  float window=soft(r.x+.34+drift,.31)*smoothstep(.1,.92,r.z);
  float fill=soft(r.x-.82,.14)*smoothstep(-.38,.32,r.z);
  c+=vec3(.159,.184,.213)*window+vec3(.113,.091,.062)*fill;
  c+=vec3(.096,.081,.063)*rim-.042*soft(r.x+.81,.095);
  return c+.38*mineral(q)+.035*(smudge-.5)*soft(p.y-.86,.14);
`,
  0xf1eee8,
);

function menu(g: T.Group, x: number, y: number, z: number, title: string, scale = 1) {
  const stand = group(g, 'Counter card', x, y, z);
  stand.scale.setScalar(scale);
  stand.rotation.x = -0.16;
  bevel(stand, ivory, 0, 0.119, 0, 0.171, 0.238, 0.009, 0.003);
  label(stand, 'SK-II', 0, 0.21, 0.005, 0.069, 0.039, 0, '#8b2736', 'bold 100px Times New Roman');
  label(stand, title, 0, 0.164, 0.005, 0.132, 0.026, 0, '#43362b', 'bold 92px Arial');
  label(stand, 'LOCK IN YOUTH', 0, 0.124, 0.005, 0.093, 0.013, 0, '#6c645a');
  for (let i = 0; i < 3; i++) box(stand, trim, 0, 0.079 - i * 0.008, 0.005, 0.106 - i * 0.014, 0.0011, 0.001);
}

function barBody(m: T.Material, y: number, h: number, outset: number, parent: T.Group) {
  const shape = new T.Shape();
  shape.moveTo(-0.674, 0);
  shape.lineTo(0.674, 0);
  shape.quadraticCurveTo(0.81, 0, 0.887, 0.121);
  shape.lineTo(2.266, 2.539);
  shape.quadraticCurveTo(2.33, 2.68, 2.16, 2.68);
  shape.lineTo(-2.16, 2.68);
  shape.quadraticCurveTo(-2.33, 2.68, -2.266, 2.539);
  shape.lineTo(-0.887, 0.121);
  shape.quadraticCurveTo(-0.81, 0, -0.674, 0);
  const geo = new T.ExtrudeGeometry(shape, {
    steps: 1,
    depth: h,
    bevelThickness: 0.009,
    bevelSize: outset,
    bevelSegments: 5,
  });
  const o = mesh(parent, geo, m, 0, y, 0);
  o.rotation.x = -half;
}

function drink(g: T.Group, x: number, z: number) {
  const tray = group(g, 'Kombucha and jelly', x, 1.17, z);
  cylinder(tray, red, 0, 0.022, 0, 0.042, 0.044);
  mesh(tray, new T.CylinderGeometry(0.052, 0.043, 0.103, 32), ivory, 0, 0.084, 0);
  cylinder(tray, glass, 0, 0.154, 0, 0.052, 0.058);
  ball(tray, glass, 0, 0.177, 0, 0.054, 0.024, 0.054);
  ball(tray, brass, 0.019, 0.19, 0, 0.024);
  cylinder(tray, bronze, 0.014, 0.218, 0, 0.002, 0.095, 8).rotation.z = -0.25;
  cylinder(tray, ivory, -0.025, 0.234, 0, 0.004, 0.171, 8).rotation.z = 0.116;
  label(tray, 'SK-II', 0, 0.093, 0.054, 0.043, 0.023, 0, '#990720', 'bold 100px Times New Roman');
  label(tray, 'LOCK IN YOUTH', 0, 0.072, 0.054, 0.047, 0.007, 0, '#221e19');
  contact(tray, 0, 0, 0, 0.167);
}

function ritualBar(root: T.Group) {
  const g = group(root, '07  Ritual dessert', -2.66, 0, -21.54, half);
  curtain(g, linen, 0, -3.62, 7.22, 3.56);
  curtain(g, linen, 3.56, -1.012, 5.192, 3.56, -half);
  label(g, 'LOCK IN YOUTH', 0, 1.977, -3.51, 2.27, 0.371, 0, '#796655', 'bold 98px Arial');
  label(g, 'LOCK IN YOUTH', 0, 2.04, -3.431, 2.27, 0.371, 0, '#f1e6cc', 'bold 98px Arial');
  const pelmet = lit(0x14121a);
  box(g, pelmet, 0, 3.997, -3.616, 7.26, 0.94, 0.042);
  // A continuous return hides the tops of the pleats, including at oblique angles.
  box(g, pelmet, 0, 3.543, -3.62, 7.26, 0.094, 0.21);
  box(g, pelmet, 3.56, 3.543, -0.963, 0.21, 0.094, 5.104);
  box(g, black, 2.24, 3.66, -3.43, 0.14, 0.15, 0.25);
  box(g, led, 2.24, 3.594, -3.43, 0.11, 0.033, 0.19);
  garden(g, -2.94, 0.015, -2.71, 1.28, 1, 2.92, 164, 0.83);
  garden(g, 2.86, 0.015, -2.96, 1.23, 1, 3.16, 171, 0.81);
  garden(g, 3.16, 0.015, 1.13, 0.83, 1, 2.64, 488, 0.657);
  barBody(bronze, 0.018, 0.045, 0.009, g);
  barBody(counter, 0.061, 0.93, 0.016, g);
  barBody(trim, 0.98, 0.01, 0.026, g);
  barBody(led, 0.996, 0.057, 0.033, g);
  barBody(solid(0xc3b5a4), 1.061, 0.101, 0.064, g);
  sign(g, red, 0, 0.686, 0.024, 0.163);
  contact(g, 0, 0.016, -1.38, 6.04, 4.45);
  contact(g, 0, 0.017, -0.036, 3.17, 0.482);
  for (const s of [-1, 1]) {
    const moss = garden(g, 1.28 * s, 1.173, -1.46, 2.18, 0, 0.1, 249 + s, 0.394);
    moss.rotation.y = s * 1.061;
    const shadow = contact(g, 1.55 * s, 0.017, -1.26, 4.44, 0.674);
    shadow.rotation.z = s * 1.058;
    menu(g, s * 1.28, 1.169, -0.86, 'RITUAL DESSERT', 0.85);
    drink(g, s * 1.61, -1.52);
  }
  garden(g, 0, 1.171, -0.274, 1.482, 0, 0.1, 384, 0.306);
  for (let i = 0; i < 5; i++) drink(g, (i - 2) * 0.147, -0.768);
  menu(g, 0.73, 1.167, -0.56, 'LOCK IN YOUTH');
  menu(g, -0.75, 1.167, -0.56, 'PITERA™');
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++)
      bevel(g, ivory, 0.82 + i * 0.15, 1.225 + j * 0.12, -1.89, 0.145, 0.114, 0.181, 0.003);
}

const hide = new T.MeshPhysicalMaterial({ color: 0x9e7462, roughness: 0.47, sheen: 0.38, sheenColor: 0x9f7b63 });
const tag = (() => {
  const loop = new T.Shape();
  loop.moveTo(-0.032, 0.006);
  loop.lineTo(-0.032, 0.039);
  loop.absarc(0, 0.039, 0.032, pi, 0, true);
  loop.lineTo(0.032, 0.006);
  loop.absarc(0, 0.006, 0.032, 0, pi, true);
  const hole = new T.Path();
  hole.moveTo(-0.018, 0.018);
  hole.lineTo(0.018, 0.018);
  hole.absarc(0, 0.037, 0.018, 0, pi, false);
  hole.lineTo(-0.018, 0.018);
  loop.holes.push(hole);
  return new T.ExtrudeGeometry(loop, { depth: 0.004, bevelThickness: 0.0014, bevelSize: 0.0013, bevelSegments: 2 });
})();

function keychains(g: T.Group) {
  const ring = new T.TorusGeometry(0.022, 0.0016, 6, 26);
  const eye = new T.TorusGeometry(0.006, 0.0013, 6, 14);
  const text = cards(lettering('LOCK IN YOUTH', '#a92d3d', 'bold 83px Arial'));
  for (let i = 0; i < 16; i++) {
    const a = (i - 7.5) * 0.122;
    const x = Math.sin(a) * 1.086,
      z = Math.cos(a) * 1.086;
    mesh(g, ring, brass, x, 1.076, z, a);
    mesh(g, eye, brass, x, 1.055, z, a + half);
    mesh(g, tag, hide, x, 0.99, z, a);
    text.put(x + 0.007 * Math.sin(a), 0.991, z + 0.007 * Math.cos(a), 0.049, 0.009, 1, 0, a);
  }
  text.finish(g);
  for (const [x, z, h] of [
    [-2.04, 0.48, 1.42],
    [-1.77, 0.743, 0.79],
    [-1.21, 0.49, 1.14],
  ]) {
    cylinder(g, ivory, x, h * 0.5, z, 0.012, h);
    bevel(g, ivory, x, h, z, 0.165, 0.253, 0.04, 0.019);
    const demo = group(g, 'Leather and brass', x, h - 0.052, z + 0.03);
    demo.scale.setScalar(1.45);
    mesh(demo, ring, brass, 0, 0.086, 0);
    mesh(demo, tag, hide);
    label(demo, 'LOCK IN YOUTH', 0, 0, 0.006, 0.052, 0.009, 0, '#b61b29');
  }
}

function engraver(g: T.Group) {
  const press = group(g, 'Hot stamping press', 0.52, 1.106, 0.46);
  bevel(press, black, 0, 0.017, 0, 0.28, 0.035, 0.191, 0.011);
  for (const x of [-0.112, 0.112])
    for (const z of [-0.069, 0.069]) {
      cylinder(press, trim, x, 0.036, z, 0.006, 0.004, 12);
      box(press, black, x, 0.0382, z, 0.008, 0.001, 0.0014, x * 5);
    }
  for (const y of [0.056, 0.252]) cylinder(press, bronze, 0.081, y, -0.064, 0.024, 0.016);
  cylinder(press, trim, 0.081, 0.153, -0.064, 0.016, 0.277);
  box(press, black, 0.031, 0.293, -0.041, 0.141, 0.046, 0.081);
  bevel(press, bronze, -0.034, 0.196, 0.023, 0.089, 0.172, 0.112, 0.007);
  for (const x of [-0.06, -0.008]) cylinder(press, trim, x, 0.26, 0.079, 0.0045, 0.003, 12).rotation.x = half;
  contact(g, 0.52, 1.104, 0.46, 0.53, 0.32);
  contact(g, 0.222, 1.104, 0.469, 0.46, 0.3);
  cylinder(press, brass, -0.043, 0.094, 0.042, 0.027, 0.056);
  tube(
    press,
    trim,
    [
      [0, 0.259, 0],
      [0.01, 0.344, 0.017],
      [-0.098, 0.451, 0],
    ],
    0.008,
  );
  cylinder(press, black, -0.125, 0.476, 0, 0.018, 0.13).rotation.z = 0.83;
  box(press, brass, -0.037, 0.044, 0.034, 0.135, 0.01, 0.08);
  for (let i = 0; i < 4; i++) bevel(press, bronze, -0.298, 0.018 + i * 0.022, 0.009, 0.244, 0.02, 0.161, 0.008);
  menu(g, -0.36, 1.103, 0.757, 'KEY CHAIN');
  menu(g, -0.164, 1.103, 0.784, 'ENGRAVING');
}

export function ritual(root: T.Scene) {
  const salon = group(root, '07–08  Ritual and engraving');
  ritualBar(salon);
  const g = group(salon, '08  Engraving counter', engravingCenter.x, 0, engravingCenter.z);
  const clearance = {
    x: salonRing.x - engravingCenter.x,
    z: salonRing.z - engravingCenter.z,
    radius: salonRing.radius,
  };
  cylinder(g, bronze, 0, 0.039, 0, 0.993, 0.051, 96);
  cylinder(g, ceramic, 0, 0.508, 0, 1.022, 0.892, 96);
  cylinder(g, trim, 0, 0.941, 0, 1.024, 0.012, 96);
  cylinder(g, led, 0, 0.973, 0, 1.031, 0.042, 96);
  const top = new T.MeshPhysicalMaterial({
    name: 'Glazed ivory',
    color: 0xcfc2b4,
    roughness: 0.31,
    clearcoat: 0.63,
    clearcoatRoughness: 0.19,
  });
  // Round both edges of the slab to catch the light at standing eye level.
  mesh(
    g,
    lathe(
      [
        [0, 0.996],
        [1.07, 0.996],
        [1.078, 0.998],
        [1.081, 1.004],
        [1.081, 1.095],
        [1.079, 1.1],
        [1.075, 1.103],
        [1.069, 1.104],
        [0, 1.104],
      ],
      144,
    ),
    top,
  );
  cylinder(g, brass, 0, 0.998, 0, 1.079, 0.004, 144);
  sign(g, red, 0, 0.63, 1.035, 0.107);
  contact(g, 0, 0.017, 0, 3.63, 3.41);
  garden(g, -1.574, 0.019, 0.527, 1.68, 1, 2.93, 483, 0.78, clearance);
  garden(g, 1.869, 0.018, 0.454, 1.082, 1, 2.459, 181, 0.793, clearance);
  keychains(g);
  engraver(g);
  box(g, black, 1.32, 4.008, 0.71, 0.3, 0.143, 0.055);
  panel(g, lit(0x74d1a5), 1.32, 4.008, 0.75, 0.25, 0.107);
  return salon;
}

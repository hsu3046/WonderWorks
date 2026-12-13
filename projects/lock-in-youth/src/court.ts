// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { gardenLimit, glazingZ } from './planting';
import { pavilionFloor } from './drapery';
import { timberFrame } from './timber';
import { westWall } from './plan';
import { black, glass, led, red, solid, surface, trim } from './materials';
import { ball, box, boxes, ground, group, halo, label, panel, rods, sign, v } from './model';
import { passage } from './essence';
import { curtain, garden } from './garden';

// Reuse the sconce centres for both the brick wash and reflected pools on stone.
const lamps = [-10.4, -15.47];
const washes = lamps.map((z) => `soft(p.z-(${z}),radius)`).join('+');
const globes = [-2, 1.86, 3.82, 6.01, 8.16];
const globeZ = -16.8;
const globePools = globes.map((x) => `soft(p.x-(${x.toFixed(2)}),.65)`).join('+');
const pavers = surface(
  'Granite sett',
  `
  vec2 q=p.xz*vec2(4.72,8.55);
  q.x+=.5*floor(q.y)+rough(q*3.)*.031;
  float b=hash(floor(q));
  float edge=min(min(fract(q.x),1.-fract(q.x)),min(fract(q.y),1.-fract(q.y)));
  vec3 c=rgb(192.,173.,149.)+(b-.5)*.12+.13*rough(q*18.)+.056*(field(q*.32)-.5);
  float light=1.-.24*exp(-abs(p.z+18.))-.34*exp(-abs(p.z+7.)*.52);
  float shadow=pool(p.xz+vec2(6.44,16.),vec2(4.,1.22))+.75*pool(p.xz-vec2(3.4,-17.),vec2(5.,1.53));
  light-=shadow*.36;
  float gap=abs(abs(p.x)-19.90);
  float patina=field(p.xz*vec2(1.3,2.8));
  light*=1.-(.17+.27*patina)*exp(-gap*3.4);
  light*=1.-.13*exp(-abs(p.z+18.)*6.8);
  float radius=1.16;
  float lanterns=(${washes})*soft(gap-.41,.99);
  c+=vec3(.294,.191,.096)*lanterns*(1.-day);
  c+=.052*(patina-.55)+.031*(field(p.xz*16.)-.5);
  light-=.27*smoothstep(-9.,-5.,p.z);
  float pools=(${globePools})*soft(p.z-(${globeZ}),.82);
  c*=mix(vec3(.71,.736,.787),vec3(1.,1.018,1.055),day);
  c+=vec3(.43,.281,.151)*pools*(1.-day*.85);
  c+=vec3(.21,.144,.098)*soft(p.x+7.,2.26)*soft(p.z+15.,2.06);
  c+=vec3(.22,.161,.101)*soft(p.x-14.5,3.3)*soft(mod(p.z+2.42,2.4)-1.2,.8)*soft(p.z+3.,3.5);
  return c*light*(.78+.22*smoothstep(.0,.087,edge))+vec3(.125,.081,.03)*pool(p.xz+vec2(8.,15.31),vec2(1.5,.61));
`,
  0xc1b09e,
);
const limestone = surface(
  'White brickwork',
  `
  vec2 q=vec2(p.x+p.z,p.y)*vec2(4.4,13.8);
  q.x+=mod(floor(q.y),2.)*.5;
  float a=.093*hash(floor(q))-.052;
  float ao=1.-.23*exp(-abs(p.y-5.44)*2.);
  vec3 bounce=vec3(.22,.13,.045)*smoothstep(-1.,1.,sin(.51*p.x-.36*p.y));
  vec3 c=(rgb(199.,196.,193.)+a+rough(q*5.)*.056)*ao+bounce;
  c*=.78+.2*smoothstep(0.,5.,p.y);
  c*=mix(vec3(.71,.746,.81),vec3(1.,1.01,1.03),day);
  c+=vec3(.209,.137,.072)*soft(p.y-5.9,1.47)*(.5+.5*cos(.51*p.x))*(1.-day);
  // Lime wash chalks near the foot of the wall. Corners retain more moisture.
  vec2 face=vec2(p.x+p.z,p.y);
  float wallGap=abs(N.x)>.7 ? min(abs(p.z+18.),abs(p.z+7.3)) : abs(abs(p.x)-19.9);
  float base=exp(-max(0.,p.y)*3.8);
  float stain=field(face*vec2(5.4,1.26));
  float salts=field(face*3.+stain)-.5;
  c+=.077*salts+.04*(stain-.5);
  c*=1.-.255*exp(-wallGap*2.6)-base*(.135+.24*stain);
  c-=vec3(.025,.041,.063)*soft(p.y-.095-stain*.19,.16)*stain;
  float drop=3.1-p.y;
  float radius=.14+.35*max(0.,drop);
  float wash=(${washes})*soft(abs(p.x)-19.90,.083)*smoothstep(-.04,.16,drop);
  wash*=exp(-max(0.,drop)*.718)*(1.-day);
  c+=vec3(.737,.498,.242)*wash;
  vec2 dist=min(fract(q),1.-fract(q));
  vec2 aa=clamp(fwidth(q)*.56,vec2(.007),vec2(.44));
  vec2 joint=1.-smoothstep(vec2(.012,.035)-aa,vec2(.012,.035)+aa,dist);
  joint*=vec2(.012,.035)/max(aa,vec2(.012,.035));
  return c*(1.-.14*max(joint.x,joint.y));
`,
  0xe8e6df,
);

function courtyardEdges(parent: T.Group) {
  const g = group(parent, 'Limestone plinths and rainwater details');
  const zinc = solid(0x776e63, 0.45, 0.64);
  const coping = boxes(solid(0xa89989, 0.65, 0.12));
  const clips = boxes(zinc);
  const pipes = rods(zinc, 18);
  const sleeves = rods(trim, 18);
  const fixtures = boxes(black);
  const lenses = boxes(led);
  for (const side of [-1, 1]) {
    const x = side * 19.9;
    // Perimeter slot drain with a stone lip, set flush between the pavers.
    coping.put(x, 0.076, -12.55, 0.238, 0.144, 10.94);
    coping.put(x, 7.49, -12.45, 0.29, 0.077, 11.1);
    fixtures.put(x - side * 0.204, 0.006, -12.57, 0.048, 0.006, 10.73);
    clips.put(x - side * 0.236, 0.008, -12.57, 0.014, 0.011, 10.73);
    const drain = x - side * 0.172;
    pipes.put(drain, 3.78, -17.69, 0.057, 7.38, 0.057);
    sleeves.put(drain, 0.121, -17.69, 0.078, 0.21, 0.078);
    for (const y of [0.39, 2.42, 4.51, 6.72]) {
      clips.put(x - side * 0.08, y, -17.69, 0.16, 0.043, 0.04);
      sleeves.put(drain, y, -17.69, 0.065, 0.048, 0.065);
    }
    for (const z of lamps) {
      fixtures.put(x - side * 0.016, 3.22, z, 0.045, 0.245, 0.158);
      fixtures.put(x - side * 0.117, 3.17, z, 0.19, 0.14, 0.186);
      lenses.put(x - side * 0.122, 3.093, z, 0.123, 0.016, 0.131);
    }
    coping.put(side * 14.98, 0.074, -17.995, 9.8, 0.135, 0.094);
  }
  for (const batch of [coping, clips, pipes, sleeves, fixtures, lenses]) batch.finish(g);
}

export function courtyard(root: T.Scene) {
  const g = group(root, '02  Courtyard and pavilion');
  ground(g, pavers, 0, 0.002, -12.51, 40, 11.24);
  ground(g, pavers, 14.5, 0.002, -3.3, 7, 7.41);
  courtyardEdges(g);
  // BoxGeometry groups 0 and 1 face +X and -X. Bake only the illuminated interior faces.
  for (const side of [-1, 1]) {
    const wall = box(g, limestone, -side * westWall.x, 3.74, -12.45, westWall.thickness, 7.48, 11.1);
    wall.userData.bakeFace = side < 0 ? 0 : 1;
  }
  // The +Z faces meet at the lintel. A shared edge avoids coplanar strips.
  for (const [x, width] of [
    [-14.65, 10.69],
    [-6.42, 1.08],
    [14.75, 10.5],
  ]) {
    box(g, limestone, x, 2.19, -18.13, width, 4.38, 0.23).userData.bakeFace = 4;
  }
  box(g, limestone, 0, 6.48, -18.13, 40, 4.2, 0.23).userData.bakeFace = 4;
  // Unphotographed rear shell. Keep it separate from the exhibition partitions.
  const shell = group(g, 'Rear envelope · estimated');
  for (const side of [-1, 1]) {
    box(shell, limestone, 19.92 * side, 4.25, -26.4, 0.16, 8.5, 16.61);
    box(shell, trim, 19.91 * side, 8.72, -26.34, 0.19, 0.17, 16.73);
  }
  box(shell, limestone, 0, 4.25, westWall.rear + 0.08, 39.86, 8.5, 0.17);
  box(shell, limestone, 0, 8.58, -26.34, 40, 0.22, 16.74);
  for (const z of [-18.08, -34.61]) box(shell, trim, 0, 8.72, z, 40, 0.17, 0.19);
  box(shell, limestone, 0, -0.086, -26.35, 40, 0.151, 16.71);
  const roof = group(shell, 'Parapet and stair head', 8.24, 8.68, -21.08);
  box(roof, limestone, 0, 1.37, 0, 4.53, 2.74, 4.98);
  box(roof, black, 0, 2.83, 0, 5.76, 0.19, 5.89);
  for (const x of [-0.693, 0.693]) {
    box(roof, black, x, 1.38, 2.506, 1.37, 1.82, 0.035);
    panel(roof, glass, x, 1.38, 2.534, 1.23, 1.68);
  }
  box(g, limestone, 0, 5.61, -17.62, 39, 0.24, 0.8);
  box(g, black, 0, 6.87, -17.3, 39, 0.055, 0.055);
  const rails = boxes(black);
  for (let i = 0; i <= 260; i++) rails.put(-19.5 + i * 0.15, 6.26, -17.3, 0.023, 1.26, 0.032);
  for (const x of [-1.88, 1.07, 5.12, 9.5]) {
    rails.put(x, 2.18, -17.87, 0.114, 4.36, 0.14);
    rails.put(x, 2.19, -17.91, 0.51, 4.38, 0.18);
  }
  for (const y of [3.35, 4.35]) rails.put(3.9, y, -17.83, 11.44, 0.084, 0.13);
  rails.finish(g);
  for (const x of [1.07, 5.12]) box(g, limestone, x, 2.19, -17.8, 0.52, 4.38, 0.32);
  // The long pane facing the dessert bar catches the cooler courtyard skylight.
  const glazing = glass.clone();
  glazing.color.setHex(0x4e94bc);
  glazing.opacity = 0.49;
  glazing.metalness = 0.26;
  panel(g, glazing, -3.87, 2.18, -17.96, 4.07, 4.36);
  box(g, black, -3.87, 3.35, -17.86, 4.14, 0.084, 0.13);
  box(g, black, -3.87, 2.16, -17.86, 0.059, 4.31, 0.13);
  panel(g, glass, -0.42, 3.86, -17.972, 2.96, 0.96);
  panel(g, glass, -1.36, 1.64, -17.97, 0.88, 3.27);
  for (const x of [3.09, 7.25]) {
    panel(g, glass, x, 2.18, glazingZ, 3.97, 4.32);
    box(g, black, x, 2.18, -17.92, 0.06, 4.36, 0.09);
  }
  sign(g, red, 14.5, 2.25, -17.99, 0.65);
  label(g, 'LOCK IN YOUTH', 14.5, 1.63, -17.977, 2.74, 0.38, 0, '#503223');
  box(g, led, 14.5, 0.05, -17.87, 8, 0.061, 0.13);
  const hut = group(g, 'Gabled entrance', -6.5, 0, -15.5);
  const beams = rods(trim, 10);
  const frame = timberFrame(hut);
  for (const side of [-1, 1]) {
    frame.board(side * 3.37, 2.53, -1.19, 0.28, 5.06, 2.59);
    frame.board(side * 1.75, 5.496, -1.19, 3.68, 0.34, 2.63, -side * 0.273);
    beams.rod(v(0, 5.88, 0.094), v(side * 3.4, 4.98, 0.094), 0.031);
  }
  beams.finish(hut);
  const soffit = surface(
    'Pavilion recess',
    `
    float shade=.57+.085*uv.y+.418*exp(-p.y*3.24)+.064*day;
    shade*=.79+.21*abs(N.z);
    return vec3(1.,.89,.8)*shade+.025*rough(p.xy*206.);
  `,
    0xeee2d8,
  );
  frame.board(0, 2.71, -0.048, 6.84, 0.25, 0.42);
  frame.board(0, pavilionFloor / 2, -1.21, 7, pavilionFloor, 2.68);
  box(hut, soffit, 1.91, 1.36, -0.19, 2.76, 2.58, 0.11);
  for (let i = -22; i <= 22; i++) {
    const x = i * 0.143;
    const h = 3.13 - 0.285 * Math.abs(x);
    frame.board(x, 2.815 + h / 2, -0.052, 0.042, h, 0.31);
    if (x >= 0.49) frame.board(x, 1.36, -0.032, 0.046, 2.48, 0.32);
    box(hut, soffit, x, 2.815 + h / 2, -0.23, 0.146, h, 0.049);
  }
  frame.finish();
  sign(hut, red, 0.95, 1.68, 0.14, 0.223);
  // Low light diffuses through the folded hem. It travels with each curtain
  // so the open doorway never leaves an exposed light bar across the floor.
  const cloth = surface(
    'Pavilion linen',
    `
    float y=max(p.y-${pavilionFloor},0.);
    float pleat=.76+.24*abs(N.z);
    float bounce=exp(-y*5.);
    vec3 c=vec3(1.,.906,.817)*(.58+.072*uv.y+.092*bounce+.047*day)*pleat;
    float light=.255*exp(-y*13.)+.182*exp(-y*35.)+.16*soft(y,.011);
    c+=vec3(1.,.841,.61)*light*(.84+.16*pleat);
    c-=.027*soft(y-.039,.003);
    return c+weave(vec2(p.x,p.y));
  `,
    0xdfcbb5,
  );
  passage(g, cloth, -7.675, -17.646, 1.76, 2.61, pavilionFloor - 0.003);
  curtain(hut, cloth, -2.55, -2.26, 1.17, 2.61, 0, 0.156, pavilionFloor - 0.003);
  curtain(hut, cloth, -0.15, -2.26, 0.71, 2.61, 0, 0.156, pavilionFloor - 0.003);
  box(hut, soffit, 0, 3.7, -2.31, 6.67, 2.24, 0.046);
  box(hut, soffit, 1.79, 1.37, -2.36, 3.22, 2.69, 0.076);
  box(hut, soffit, 0, 2.633, -1.28, 6.68, 0.05, 2.52);
  garden(g, 4.98, 0.002, -17.12, 7.5, 5, 2.78, 88, 1.01, gardenLimit);
  garden(g, -1.82, 0.002, -17.08, 1.53, 1, 2.45, 301, 0.88, gardenLimit);
  for (const x of globes) {
    ball(g, led, x, 0.33, globeZ, 0.146);
    halo(g, x, 0.33, globeZ, 1.06);
  }
  // Opaque return of the entrance lobby, under the service roof.
  box(g, limestone, 19.64, 1.86, -7.16, 0.69, 3.72, 0.36);
  box(g, limestone, -4.55, 1.97, -7.16, 30.91, 3.94, 0.32).userData.bakeFace = 5;
  return g;
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { filamentLamps } from './lamps';
import { black, glow, ivory, led, lit, paint, seed, solid, surface, trim } from './materials';
import { lathe, box, boxes, contact, cylinder, ground, group, half, halo, mesh, panel, pi, rods, v } from './model';
import { frontTrack, rearTrack } from './drapery';
import { curtain } from './garden';
import { bottle } from './products';

const liquid = surface(
  'Prologue · projected water',
  `
  vec2 q = (uv-.5)*vec2(2.04,3.2);
  vec2 f=vec2(q.x+sin(t*.17)*.33,q.y*1.9);
  float warp=field(f*1.81+vec2(-t*.082,sin(.42*t)*.35));
  float hum=field(f*3.05+vec2(.043*t,sin(.31*t)*.42));
  float h=q.y+sin(q.x*2.22-.61*t)*.16+sin(2.14*q.y+q.x+.61*t)*.12;
  h+=.87*(warp-.5)+.25*(hum-.5);
  float l=sin(h*5.8+1.8*sin(h*3.32)+hum*4.+q.x*1.38);
  float i=.21+.55*smoothstep(-.88,.6,l)+.21*soft(l+.23,.22)+.11*hum;
  i+=.44*soft(h+.48,.22);
  i*=1.-smoothstep(.61,.99,abs(uv.y*2.-1.));
  i*=.75+.22*abs(N.z)+.1*cos(uv.x*98.);
  return rgb(38.,34.,42.) + i*vec3(.74,.81,.96)+weave(vec2(uv.x*4.23,p.y));
`,
  0x8588a3,
);
const folds = surface(
  'Silver voile',
  `
  float a=.64+.36*abs(dot(N,normalize(vec3(.57,.05,.83))));
  float d=.28*(1.-uv.y*.37)*exp(-.37*abs(p.z+22.63));
  float hem=soft(p.y-.074,.006)+.68*soft(p.y-.055,.004);
  vec3 cloth=rgb(55.,54.,64.)*a + vec3(.8,.85,1.)*a*d;
  return cloth*(1.-.26*exp(-p.y*7.)-.135*hem)+weave(vec2(uv.x*4.7,p.y));
`,
  0x46424b,
);

// Paired curtains draw aside as the visitor approaches either face of a passage.
type Passage = { x: number; z: number; width: number; left: T.Mesh; right: T.Mesh };
const passages: Passage[] = [];
export function passage(g: T.Group, m: T.Material, x: number, z: number, w: number, h: number, hem = 0) {
  const left = curtain(g, m, x - w / 4, z - 0.004, w / 2, h, 0, 0.156, hem);
  const right = curtain(g, m, x + w / 4, z + 0.004, w / 2, h, 0, 0.156, hem);
  passages.push({ x, z, width: w, left, right });
}
export function drawCurtains(eye: T.Vector3) {
  for (const { x, z, width, left, right } of passages) {
    const distance = Math.hypot(Math.max(Math.abs(eye.x - x) - width * 0.43, 0), eye.z - z);
    const k = 0.058 + 0.942 * T.MathUtils.smoothstep(distance, 0.42, 1.91);
    left.scale.x = right.scale.x = k;
    left.position.x = x - width * (0.5 - k * 0.25) + 0.022;
    right.position.x = x + width * (0.5 - k * 0.25) - 0.022;
  }
}
function introduction(g: T.Group) {
  passage(g, folds, -9.5, rearTrack + 0.108, 2.32, 3.98);
  for (const [x, w] of [
    [-10.61, 3.78],
    [-6.71, 0.42],
  ]) {
    box(g, black, x, 1.92, -18.22, w, 3.84, 0.09);
    curtain(g, folds, x, frontTrack, w, 3.82, pi);
  }
  box(g, black, -9.5, 3.39, -18.15, 6, 1.78, 0.14);
  box(g, black, -9.5, 4.03, -20.39, 6.1, 0.16, 4.84);
  const floor = surface(
    'Slate carpet',
    `
    float distanceSide=abs(abs(p.x+9.5)-2.81);
    float shadow=1.-.4*exp(-distanceSide*4.5)-.29*soft(p.z+22.7,.22);
    vec3 c=vec3(.17,.164,.185)+vec3(.17,.18,.22)*pool(p.xz+vec2(9.48,22.65),vec2(2.7,1.55));
    float brushed=soft(p.x+9.5,.74)*(.5+rough(p.xz*vec2(22.,.62)));
    return c*shadow+pile(p.xz)+vec3(.023,.024,.03)*brushed;
  `,
    0x45434d,
  );
  ground(g, floor, -9.5, 0.021, -20.39, 6.05, 4.84);
  for (const x of [-12.5, -6.5]) {
    box(g, black, x, 1.99, -20.43, 0.12, 4, 4.89);
    curtain(g, folds, x + (x < -10 ? 0.162 : -0.162), -20.49, 4.49, 3.97, x < -10 ? half : -half);
  }
  // A central opening links the two projection spaces. Short-throw projection on the west wall.
  curtain(g, liquid, -6.78, -20.49, 4.23, 3.9, -half, 0.176);
  for (const x of [-11.57, -7.43]) {
    box(g, black, x, 2, -22.78, 1.86, 4, 0.15);
    curtain(g, folds, x, rearTrack, 2.02, 4);
  }
  box(g, black, -9.5, 3.3, -22.79, 2.5, 1.46, 0.15);
}

// One light mask with a soft penumbra. Both side walls and the end wall
// project in metres, so the lettering tracks the plaster even at a grazing angle.
const projection = paint(2048, 768, (c) => {
  c.fillStyle = '#fff';
  c.textBaseline = 'middle';
  for (const [row, title] of ['PITERA', 'FACIAL TREATMENT ESSENCE', 'SK-II    ·    LOCK IN YOUTH'].entries()) {
    c.save();
    c.font = '202px Arial';
    c.letterSpacing = '4px';
    const width = c.measureText(title).width;
    c.translate(1024, 128 + row * 256);
    c.scale(1840 / (width + (row === 0 ? 108 : 0)), 1);
    const left = row === 0 ? -(width + 108) / 2 : -width / 2;
    // Optical bloom, then a slightly defocused centre, both in the same mask.
    for (const [blur, alpha] of [
      [19, 0.47],
      [2.3, 0.81],
    ]) {
      c.save();
      c.globalAlpha = alpha;
      c.filter = 'blur(' + blur + 'px)';
      c.fillText(title, left, 7);
      if (row === 0) {
        c.font = 'bold 55px Arial';
        c.letterSpacing = '0px';
        c.fillText('TM', left + width + 2, -54);
      }
      c.restore();
    }
    c.restore();
  }
});

const wall = surface(
  'Caustic reflection',
  `
  bool end=abs(N.z)>.85;
  vec2 q=vec2(end?p.x+9.5:p.z+29.,p.y);
  float time=t*.091;
  vec2 r=q*vec2(1.63,.89)+vec2(0.,time);
  vec2 d=vec2(field(r+time),field(r.yx*1.23+vec2(2.,-time)));
  float a=field(r+3.66*d);
  float b=field(r*2.3+2.1*d+time);
  float caustic=.58*soft(a-.58,.109)+.21*soft(b-.25,.078)+.38*a;
  float light=end ? pool(q-vec2(0.,.96),vec2(1.04,1.36)) : pow(.5+.5*sin(q.x*2.04+.9),2.)*soft(p.y-1.3,1.6);
  float top=1.-.345*smoothstep(.54,4.48,p.y);
  // Measure distance to the adjoining wall, excluding the wall being shaded.
  float edge=end ? 3.-abs(p.x+9.5) : min(p.z+34.4,-22.82-p.z);
  float corner=1.-.207*exp(-max(0.,edge)*2.25);
  vec3 c=vec3(.676,.561,.487)*top*corner;
  c+=vec3(1.,.967,.926)*light*(.051+caustic*(end?.345:.217));
  if(end && p.z < -34.){
    // A broad, neutral wash silhouettes the bottle above the brighter cast glass.
    float bloom=pool(q-vec2(0.,.81),vec2(.83,.84));
    c=mix(c,rgb(174.,164.,153.)+.038*(a-.5),.78*soft(q.x,1.47));
    c+=vec3(1.,.99,.96)*(.116+.23*caustic)*bloom;
  }
  c+=vec3(.07,.037,.004)*soft(q.y-.27,.47);
  c+=.054*(a-.4)+mineral(q)*.79;
  float sediment=field(q*vec2(4.4,1.7));
  c*=1.-(.11+.21*sediment)*exp(-max(p.y-.09,0.)*7.8);
  c-=.028*soft(p.y-.224-.078*sediment,.026);
  vec2 mark=vec2(2.);
  float row=0.;
  if(end && p.z < -34.) {
    mark=(q-vec2(0.,2.21))/vec2(1.12,.269);
  } else if(!end && abs(abs(p.x+9.5)-3.)<.005) {
    float farText=1.-step(-28.6,p.z);
    bool caption=p.y<1.967;
    row=caption ? 2. : farText;
    vec2 size=caption ? vec2(.81,.065) : vec2(mix(.58,1.45,farText),.105);
    mark=vec2((p.z+26.63+3.94*farText)*sign(p.x+9.5),p.y-(caption?1.932:2.02))/size;
  }
  if(max(abs(mark.x),abs(mark.y))<.5) {
    float mask=texture2D(artwork,vec2(.5+mark.x,1.-(row+.5-mark.y)/3.)).a;
    // Keep the soft falloff inside its row, including during minification.
    mask*=(1.-smoothstep(.45,.5,abs(mark.x)))*(1.-smoothstep(.37,.485,abs(mark.y)));
    // Projected light adds to the existing wash and catches the same pores.
    vec3 beam=vec3(.61,.66,.75)*mask*(.89+1.38*mineral(q)+.14*a);
    c=sqrt(c*c+beam);
  }
  return c;
`,
  0xccb39f,
  projection,
);
// Sample the same sinuous edge as the physical light strip on both adjacent surfaces.
const pathLight = `
  float pathZ=-p.z-22.8;
  float lateral=p.x+9.5;
  float w=1.62+.321*cos(pathZ*1.49+step(0.,lateral)*2.56)+.185*sin(pathZ*1.94);
  float edge=abs(abs(lateral)-mix(w,3.,smoothstep(7.42,8.95,pathZ)));
  float light=soft(edge,.138)*(1.-smoothstep(8.21,8.9,pathZ));
  float spot=(soft(pathZ-2.542,.24)+soft(pathZ-6.452,.24))*soft(edge-.14,.322);
`;
const ripple = surface(
  'Projected rings',
  `
  ${pathLight}
  vec2 q=p.xz+vec2(9.5,22.8);
  float b=0.;
  for(int i=0;i<10;i++){
    float k=float(i);
    float r=distance(q,vec2((mod(k,2.)-.5)*2.26+.43*sin(k*3.8),-1.22-k*.915));
    float h=r*19.-1.56*t+k*1.4;
    b+=(.083*cos(h)+.028*sin(1.87*h)+.022)*exp(-2.22*r*r);
    b+=.046*exp(-9.*r*r);
  }
  vec3 c=vec3(.656,.528,.413)+b*1.03;
  c+=vec3(.13,.077,.012)*light+vec3(.34,.271,.167)*spot;
  c+=vec3(.284,.232,.178)*pool(q+vec2(0.,10.47),vec2(.766,1.11));
  return c+.64*mineral(q)+.022*rough(q*196.)+.028*(field(q*2.1)-.5);
`,
  0xbca188,
);
const bed = surface(
  'Pearl bed',
  `
  ${pathLight}
  vec2 q=p.xz*24.+vec2(n(p.xz*123.),n(p.zx*113.))*.26;
  q.x+=mod(floor(q.y),2.)*.5;
  float r=length(fract(q)-.5);
  float h=hash(floor(q));
  float glint=soft(r-.26,.12)*(.15+h*.31)+.33*soft(r,.13);
  vec3 c=vec3(.55,.438,.362)*(.79+.26*h)+glint*.56+.11*rough(q*5.);
  c+=vec3(.436,.274,.064)*(light+.48*soft(edge,.36));
  return c+vec3(1.,.856,.598)*spot*.551;
`,
  0xc8af95,
);

function path(g: T.Group) {
  const geo = new T.PlaneGeometry(1, 1, 1, 178);
  const a = geo.getAttribute('position');
  const sides: T.Vector3[][] = [[], []];
  for (let i = 0; i < a.count; i++) {
    const u = 0.5 - a.getY(i),
      d = u * 11.6,
      side = i % 2;
    const peak = T.MathUtils.smoothstep(d, 7.42, 8.95);
    const w = 1.62 + 0.321 * Math.cos(d * 1.49 + side * 2.56) + 0.185 * Math.sin(d * 1.94);
    const x = (side * 2 - 1) * T.MathUtils.lerp(w, 3, peak);
    a.setXYZ(i, -9.5 + x, 0.105, -22.8 - d);
    sides[side].push(v(-9.5 + x, 0.052, -22.8 - d));
  }
  geo.computeVertexNormals();
  mesh(g, geo, ripple);
  const lights = rods(glow, 8),
    edge = rods(trim, 8);
  for (const side of sides) {
    for (let i = 1; i < side.length; i++) {
      edge.rod(side[i - 1], side[i], 0.052);
      lights.rod(side[i - 1].clone().setY(0.017), side[i].clone().setY(0.017), 0.063);
    }
    for (const i of [39, 99]) {
      const { x, z } = side[i];
      const sign = Math.sign(x + 9.5);
      const fixture = box(g, ivory, x + sign * 0.14, 0.115, z, 0.078, 0.211, 0.19);
      fixture.rotation.z = sign * 0.55;
      box(g, led, x + sign * 0.078, 0.21, z, 0.095, 0.02, 0.195).rotation.z = sign * 0.55;
      halo(g, x + 0.065 * sign, 0.225, z, 0.714);
    }
  }
  edge.finish(g);
  lights.finish(g);
}

export function essence(root: T.Scene) {
  const g = group(root, '03  Water prologue');
  introduction(g);
  const room = group(root, '04  PITERA™ · essence');
  ground(room, bed, -9.5, 0.01, -28.6, 6.01, 11.6);
  path(room);
  box(room, black, -9.5, 4.32, -28.63, 6.11, 0.15, 11.73);
  panel(room, wall, -9.5, 2.14, -34.41, 6.08, 4.28);
  panel(room, wall, -12.5, 2.14, -28.63, 11.68, 4.28, half);
  panel(room, wall, -6.5, 2.14, -27.46, 9.32, 4.28, -half);
  panel(room, wall, -6.5, 2.14, -34.26, 0.32, 4.28, -half);
  panel(room, wall, -6.5, 3.42, -33.11, 2.04, 1.76, -half);
  for (const x of [-11.57, -7.43]) panel(room, wall, x, 2.14, -22.87, 1.86, 4.28, pi);
  panel(room, wall, -9.5, 3.43, -22.87, 2.32, 1.73, pi);
  const trims = boxes(solid(0x8f7869, 0.61, 0.21));
  for (const x of [-12.48, -6.52]) {
    trims.put(x, 4.13, -28.6, 0.075, 0.18, 11.67);
    trims.put(x, 0.116, -27.42, 0.04, 0.143, 9.24);
  }
  trims.put(-9.5, 4.13, -34.37, 6, 0.2, 0.092);
  trims.finish(room);
  const glass = new T.MeshPhysicalMaterial({
    name: 'Rippled cast glass',
    transmission: 0.96,
    ior: 1.48,
    thickness: 0.298,
    roughness: 0.054,
    clearcoat: 0.72,
    clearcoatRoughness: 0.056,
    envMapIntensity: 1.25,
    attenuationColor: 0xedf4f7,
    attenuationDistance: 1.01,
    side: T.DoubleSide,
  });
  // Continuous 3D noise forms a cast surface without a seam at the back.
  const noise = new SimplexNoise({ random: seed(691) });
  const column = new T.CylinderGeometry(0.203, 0.219, 1.09, 180, 196);
  const a = column.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i);
    const warp = noise.noise3d(x * 8, y * 6, z * 8);
    const d =
      1 +
      0.035 * noise.noise3d(x * 21, y * 14 + warp * 0.45, z * 21) +
      0.013 * noise.noise3d(x * 40 + 0.7 * warp, y * 28, z * 40);
    a.setXYZ(i, x * d, y, z * d);
  }
  column.computeVertexNormals();
  mesh(room, column, glass, -9.5, 0.651, -33.28);
  cylinder(room, glass, -9.5, 1.202, -33.28, 0.126, 0.012, 80);
  cylinder(room, led, -9.5, 0.143, -33.28, 0.265, 0.072);
  halo(room, -9.5, 0.23, -33.01, 0.984);
  bottle(room, -9.5, 1.208, -33.28, 0, 1.36);
  const wires = rods(solid(0x574d43), 6);
  const lamps = filamentLamps();
  const rim = solid(0xe2c39c, 0.24, 0.84);
  const shade = new T.MeshPhysicalMaterial({
    name: 'Clear pendant shade',
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    roughness: 0.084,
    clearcoat: 1,
    clearcoatRoughness: 0.054,
    envMapIntensity: 1.3,
    side: T.DoubleSide,
  });
  const disc = lathe(
    [
      [0, -0.004],
      [0.19, -0.004],
      [0.205, -0.002],
      [0.21, 0.001],
      [0.21, 0.004],
      [0.2, 0.006],
      [0, 0.006],
    ],
    80,
  );
  const band = new T.TorusGeometry(0.208, 0.0022, 8, 80);
  for (let i = 0; i < 10; i++) {
    const x = -9.5 + ((i % 2) - 0.5) * 2.26 + 0.43 * Math.sin(i * 3.8),
      z = -24.02 - i * 0.915;
    const y = 2.6 + 0.28 * Math.sin(i * 2.44);
    wires.put(x, (4.25 + y + 0.68) / 2, z, 0.004, 4.25 - y - 0.68, 0.004);
    for (let j = 0; j < 3; j++) {
      const theta = (2 * j * pi) / 3;
      wires.rod(v(x, y + 0.67, z), v(x + 0.202 * Math.cos(theta), y, z + 0.202 * Math.sin(theta)), 0.002);
    }
    cylinder(room, trim, x, y + 0.72, z, 0.041, 0.179);
    cylinder(room, led, x, y + 0.627, z, 0.034, 0.011);
    mesh(room, disc, shade, x, y, z);
    mesh(room, band, rim, x, y, z).rotation.x = half;
    cylinder(room, trim, x, y - 0.012, z, 0.029, 0.04);
    cylinder(room, rim, x, y - 0.031, z, 0.028, 0.006);
    const radius = 0.078;
    lamps.add(x, y - 0.031 - 1.15 * radius, z, radius, i * 1.79, 1.16);
    halo(room, x, y + 0.627, z, 0.49);
  }
  lamps.finish(room);
  wires.finish(room);
  for (const z of [-25, -29, -32.41])
    for (const dx of [-0.54, 0, 0.54]) {
      box(room, black, -9.5 + dx, 4.19, z, 0.125, 0.046, 0.18);
      cylinder(room, black, -9.5 + dx, 4.042, z, 0.077, 0.25, 16).rotation.x = -0.35;
      cylinder(room, glow, -9.5 + dx, 3.92, z + 0.04, 0.046, 0.009, 16);
    }
  contact(room, -9.5, 0.106, -33.28, 0.9);
  const threshold = lit(0x41372c);
  const door = group(room, 'Sliding return', -6.491, 0, -33.11, -half);
  box(door, wall, 0, 1.27, 0, 2.02, 2.54, 0.052);
  box(door, trim, -0.69, 1.06, 0.082, 0.21, 0.025, 0.071);

  box(room, threshold, -6.485, 0.071, -33.12, 0.08, 0.13, 1.98);
  return { intro: g, room, door };
}

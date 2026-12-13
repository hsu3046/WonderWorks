// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { castVolume, flaconGeometry, rose } from './flacon';
import { makePrintBatch, radius, serumPearls, sides } from './packaging';
import { brass, chrome, paint, shadow, solid } from './materials';
import { hangingPosition, lockCount, salonRing } from './plan';
import { Batch, cards, contact, cylinder, group, half, lathe, mesh, pi, rods, tube, type XYZ } from './model';

// Use tangent quarter ellipses for the heel and cap. The pole has a flat
// tangent so a small off-axis reflection cannot pinch into a dark star.
function quarter(cx: number, cy: number, rx: number, ry: number, start: number, steps: number) {
  const profile: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + (half * i) / steps;
    profile.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return profile;
}
const tallProfile: [number, number][] = [
  [0, 0],
  ...quarter(0.016, 0.008, 0.008, 0.008, -half, 10),
  [radius, 0.012],
  ...quarter(0.02, 0.125, 0.004, 0.009, 0, 8),
  [0, 0.134],
];
const smallProfile: [number, number][] = [
  [0, 0.00215],
  ...quarter(0.0127, 0.022, 0.0113, 0.01985, -half, 14),
  ...quarter(0.0228, 0.053, 0.0012, 0.0015, 0, 5),
  [0, 0.0545],
];
const essence = lathe(tallProfile, sides);
const serum = lathe(smallProfile, sides);
// A sealed volume under the cap. The liquid is drawn up along the inside
// wall by a fraction of a millimetre, then levels off towards the centre.
function liquid(small: boolean) {
  const inner = small ? 0.02035 : 0.0219;
  const level = small ? 0.05335 : 0.1314;
  const neck = small ? inner : 0.0182;
  const foot = small ? 0.00945 : 0.007;
  const curve = small ? 0.0198 : 0.005;
  const shape: [number, number][] = [
    [0, foot],
    ...quarter(inner - curve, foot + curve, curve, curve, -half, 10),
    // The essence follows the rounded shoulder until it meets the neck.
    ...(small ? [] : quarter(neck, 0.124, inner - neck, 0.007, 0, 9)),
    [neck, level],
    [neck, level + 0.00062],
    [neck - 0.00026, level + 0.00032],
    [neck - 0.0008, level + 0.0001],
    [neck - 0.002, level],
    [neck * 0.65, level],
    [0, level],
  ];
  const fill = new T.MeshPhysicalMaterial({
    name: small ? 'Amber serum' : 'PITERA essence',
    transmission: small ? 0.364 : 0.48,
    ior: 1.34,
    roughness: small ? 0.415 : 0.66,
    thickness: inner * 2,
    attenuationDistance: 0.05,
    color: small ? 0xffedd2 : 0xfffdf9,
    attenuationColor: small ? 0xffe3a8 : 0xeff2ec,
    envMapIntensity: 0.62,
    side: T.FrontSide,
  });
  const geometry = lathe(shape, 48);
  if (small) {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) uv.setY(i, (position.getY(i) - foot) / (level + 0.00062 - foot));
    fill.map = serumPearls();
    fill.bumpMap = fill.map;
    fill.bumpScale = 0.00011;
    fill.emissiveMap = fill.map;
    fill.emissive.setHex(0xffe4bb);
    fill.emissiveIntensity = 0.39;
  }
  return { shape: geometry, fill };
}
const goldLiquid = liquid(true);
const paleLiquid = liquid(false);
const capProfile: [number, number][] = [
  [0.0229, 0.05416],
  [0.02335, 0.0545],
  ...quarter(0, 0.063, 0.02335, 0.0224, 0, 22),
];
const cap = lathe(capProfile, sides);
const crown = cap.getAttribute('normal');
for (let i = capProfile.length - 1; i < crown.count; i += capProfile.length) crown.setXYZ(i, 0, 1, 0);

const lid = lathe(
  [
    [0, 0.132],
    [0.0236, 0.132],
    [0.024, 0.1324],
    ...quarter(0.0231, 0.175, 0.0009, 0.0009, 0, 6),
    [0.022, 0.1759],
    [0.0214, 0.17566],
    [0.019, 0.1757],
    [0, 0.17555],
  ],
  sides,
);
// All polished parts sample the same prefiltered room lighting.
const liner = solid(0xe6ded3, 0.28, 0.16);
const silver = solid(0xf5f5f9, 0.118, 0.985);
silver.name = 'Satin silver';
silver.envMapIntensity = 1.05;
// Optical thicknesses are in metres. Only the metal closures stay opaque.
const frost = new T.MeshPhysicalMaterial({
  name: 'Frosted essence glass',
  transmission: 0.9,
  thickness: 0.0021,
  transparent: true,
  opacity: 0.76,
  ior: 1.48,
  roughness: 0.615,
  attenuationColor: 0xf9fbfc,
  attenuationDistance: 0.106,
  clearcoat: 0.67,
  clearcoatRoughness: 0.09,
  envMapIntensity: 1.48,
  emissive: 0xfffdf7,
  emissiveIntensity: 0.162,
});
const nectar = new T.MeshPhysicalMaterial({
  name: 'Clear serum glass',
  transmission: 0.975,
  thickness: 0.0029,
  transparent: true,
  opacity: 0.105,
  ior: 1.51,
  roughness: 0.242,
  attenuationColor: 0xfff4e1,
  attenuationDistance: 0.115,
  clearcoat: 0.9,
  clearcoatRoughness: 0.07,
  envMapIntensity: 1.86,
});
// Portable viewers often omit other transmissive meshes when sampling
// the scene behind glass. Keep the contents visible in that first pass,
// and leave all refraction to the clear and frosted outer bottles.
export function staticProduct(material: T.Material): T.Material {
  if (material === rose) return castVolume();
  if (
    material instanceof T.MeshPhysicalMaterial &&
    (material === paleLiquid.fill || material === goldLiquid.fill)
  ) {
    const liquid = material.clone();
    liquid.transmission = 0;
    return liquid;
  }
  if (material === nectar || material === frost) {
    const glass = material.clone();
    glass.transparent = false;
    glass.opacity = 1;
    return glass;
  }
  if (material === silver) {
    // Assist viewers with no studio reflections.
    const cap = silver.clone();
    cap.metalness = 0.78;
    cap.roughness = 0.18;
    return cap;
  }
  return material;
}

const serumPrint = makePrintBatch(smallProfile, true);
const essencePrint = makePrintBatch(tallProfile, false);
export class Products {
  gold = new Batch(goldLiquid.shape, goldLiquid.fill);
  pale = new Batch(paleLiquid.shape, paleLiquid.fill);
  frosted = new Batch(essence, frost);
  lids = new Batch(lid, silver);
  seals = rods(liner, 48);
  vials = new Batch(serum, nectar);
  domes = new Batch(cap, silver);
  heels = rods(silver, sides);
  smallPrint = serumPrint();
  tallPrint = essencePrint();
  cast = cards(shadow);
  add(x: number, y: number, z: number, angle: number, small: boolean, s = 1) {
    const neck = small ? 0.0178 : 0.0155;
    this.seals.put(x, y + (small ? 0.0551 : 0.131) * s, z, neck * s, (small ? 0.0025 : 0.008) * s, neck * s);
    const inside = small ? this.gold : this.pale;
    inside.put(x, y, z, s);
    if (small) {
      this.vials.put(x, y, z, s, s, s, 0, angle);
      this.domes.put(x, y, z, s);
      this.heels.put(x, y + 0.0011 * s, z, 0.0132 * s, 0.0022 * s, 0.0132 * s);
    } else {
      this.frosted.put(x, y, z, s, s, s, 0, angle);
      this.lids.put(x, y, z, s);
    }
    const print = small ? this.smallPrint : this.tallPrint;
    print.put(x, y, z, s, s, s, 0, angle);
    const size = (small ? 0.068 : 0.084) * s;
    this.cast.put(x, y + 0.0003, z, size, size, 1, -half);
  }
  finish(parent: T.Group) {
    for (const b of Object.values(this))
      if (b instanceof Batch) {
        const object = b.finish(parent);
        // Complete the fluid first, then blend just the transparent outer glass.
        if (b === this.vials || b === this.frosted) object.renderOrder = 1;
      }
  }
}
export function bottle(parent: T.Group, x: number, y: number, z: number, a: number, s = 1) {
  const bottles = new Products();
  bottles.add(x, y, z, a, false, s);
  bottles.finish(parent);
}

const crystal = new T.MeshPhysicalMaterial({
  name: 'Crystal shackle',
  transmission: 0.99,
  thickness: 0.035,
  ior: 1.51,
  roughness: 0.038,
  envMapIntensity: 1.63,
  clearcoat: 0.72,
  clearcoatRoughness: 0.041,
  side: T.DoubleSide,
});
// The curved return of a solid rod darkens the edges of the transmitted
// scene. A thin strip catches the light at the critical angle.
function glassReturn(material: T.MeshPhysicalMaterial, strength: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.returnStrength = { value: strength };
    shader.fragmentShader =
      'uniform float returnStrength;\n' +
      shader.fragmentShader.replace(
        '#include <transmission_fragment>',
        `
      #include <transmission_fragment>
      #ifdef USE_TRANSMISSION
        float cosine=abs(dot(v,n));
        float rim=1.-smoothstep(.28,.80,cosine);
        float glint=1.-smoothstep(.0,.074,abs(cosine-.58));
        totalDiffuse *= 1.-returnStrength*rim;
        totalSpecular += vec3(.92,.82,.63)*returnStrength*glint*.41;
      #endif
    `,
      );
    if (material.transparent) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        diffuseColor.a = mix(opacity, 1., rim);
        outgoingLight += totalSpecular*(1.-diffuseColor.a)/diffuseColor.a;
        #include <opaque_fragment>
      `,
      );
    }
  };
}
glassReturn(crystal, 0.975);
glassReturn(nectar, 0.706);
glassReturn(frost, 0.16);
// Prefilter the testing room's soft lighting once. Reflect tall diffusers,
// the ivory ceiling and the table instead of the default room's point-like boxes.
export function productLighting(pmrem: T.PMREMGenerator) {
  const room = new T.Scene();
  room.background = new T.Color(0x17151b);
  const plane = new T.PlaneGeometry();
  function panel(x: number, y: number, z: number, w: number, h: number, tint: number, gain = 1) {
    const mat = new T.MeshBasicMaterial({ color: tint });
    mat.color.multiplyScalar(gain);
    const face = mesh(room, plane, mat, x, y, z);
    face.scale.set(w, h, 1);
    face.lookAt(0, 0, 0);
    return mat;
  }
  const lights = [
    panel(0, 3, 0, 6.2, 6.2, 0xf9f6f2, 0.21),
    panel(0, -1, 0, 7.2, 7.2, 0xffffff),
    panel(2.6, 0, 0, 4.4, 4.8, 0xe9dfcd),
    panel(-2.6, 0, 0, 3.3, 4.9, 0xefeef4, 1.2),
    panel(-1.45, 0.22, 1.76, 1.01, 4.7, 0xfff8ef, 2.05),
    panel(-0.48, 0.25, -2.36, 0.68, 4.3, 0xfffbf8, 1.64),
    panel(0.83, 0, -2.27, 1.74, 4.65, 0xc8bdaf),
    panel(-1.89, 0.1, -0.84, 0.16, 4.5, 0xfffcfa, 4.5),
    panel(0.67, 0.14, 1.94, 0.22, 3.8, 0xfff6e8, 3.7),
    panel(1.97, 0.22, 0.72, 0.2, 3.4, 0xfff9f2, 4.2),
    panel(1.97, 0.23, -0.73, 0.3, 3.5, 0x1a161f),
    panel(1.14, 1.76, -0.36, 0.21, 0.21, 0xfff7e6, 6.4),
    panel(-0.31, 1.91, 1.09, 0.18, 0.18, 0xfff2e4, 6),
    panel(-1.36, 1.26, -1.35, 0.18, 0.18, 0xfff8f1, 5.6),
  ];
  // The plinth masks the light directly below. A soft horizon keeps the
  // reflected underside from becoming a solid band of colour.
  lights[1].map = paint(256, 256, (ctx) => {
    const pool = ctx.createRadialGradient(128, 128, 8, 128, 128, 137);
    pool.addColorStop(0, '#463933');
    pool.addColorStop(0.37, '#9a8884');
    pool.addColorStop(0.74, '#e1cec0');
    pool.addColorStop(1, '#86776f');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 256, 256);
  });
  lights[3].map = paint(256, 256, (ctx) => {
    const falloff = ctx.createLinearGradient(0, 0, 256, 205);
    falloff.addColorStop(0, '#ffffff');
    falloff.addColorStop(0.53, '#eae9e8');
    falloff.addColorStop(1, '#787270');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 256, 256);
  });
  const environment = pmrem.fromScene(room, 0.035, 0.1, 10, { size: 128 }).texture;
  for (const material of [nectar, frost, rose, crystal, silver]) material.envMap = environment;
  plane.dispose();
  for (const mat of lights) {
    mat.map?.dispose();
    mat.dispose();
  }
}

const clear = new T.MeshPhysicalMaterial({
  name: 'Clear plinth',
  transmission: 0.95,
  thickness: 0.018,
  ior: 1.48,
  roughness: 0.1,
});
export function lock(parent: T.Group, x: number, y: number, z: number) {
  const g = group(parent, 'Pink glass lock', x, y, z);
  cylinder(g, clear, 0, 0.007, 0, 0.115, 0.014, 96).scale.z = 0.09;
  const body = mesh(g, flaconGeometry(), rose, 0, 0.014, 0);
  // Sweep the complete shackle as one tube, with no reflective seam at the bend.
  const path: XYZ[] = [
    [-0.087, 0.201, 0],
    [-0.087, 0.274, 0],
  ];
  for (let i = 0; i <= 20; i++) {
    const a = (i * pi) / 20;
    path.push([-0.087 * Math.cos(a), 0.289 + 0.087 * Math.sin(a), 0]);
  }
  path.push([0.087, 0.274, 0], [0.087, 0.201, 0]);
  for (const side of [-1, 1]) {
    const arc = tube(g, crystal, path, 0.013, 96, 28);
    arc.position.z = side * 0.019;
    for (const x of [-0.087, 0.087]) cylinder(g, clear, x, 0.203, side * 0.019, 0.016, 0.003, 48);
  }
  const tester = new Products();
  tester.add(0, 0.203, 0, 0, true, 1.14);
  tester.finish(g);
  contact(g, 0, 0, 0, 0.45, 0.3);
  return { display: g, body };
}
export function hangingLocks(parent: T.Group) {
  const pendant = new T.MeshPhysicalMaterial({
    name: 'Clear miniature lock',
    color: 0xfff4e9,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    clearcoat: 0.7,
    envMapIntensity: 0.75,
  });
  const body = new Batch(
    lathe(
      [
        [0, 0],
        [0.013, 0.001],
        [0.021, 0.006],
        [0.025, 0.016],
        [0.025, 0.047],
        [0, 0.048],
      ],
      32,
    ),
    pendant,
  );
  const bail = new Batch(new T.TorusGeometry(0.016, 0.0035, 10, 24, pi), chrome);
  const fixing = solid(0xaa9883, 0.39, 0.66);
  const seat = rods(solid(0x74675e, 0.61, 0.25), 24);
  const bush = rods(fixing, 24);
  const collet = rods(solid(0x746759, 0.36, 0.48), 14);
  const drop = rods(solid(0x92531e, 0.29, 0.69), 24);
  const bead = new Batch(new T.TorusGeometry(0.024, 0.0013, 6, 32), chrome);
  const base = rods(brass, 24),
    shanks = rods(chrome),
    wires = rods(solid(0x8a7e75, 0.56, 0.26), 8);
  for (let i = 0; i < lockCount; i++) {
    const { x, y, z, angle, eye, start, end } = hangingPosition(i);
    body.put(x, y, z, 1, 1, 1, 0, angle);
    bail.put(x, y + 0.057, z, 1, 1, 1, 0, angle);
    for (const j of [-1, 1])
      shanks.put(
        x + j * Math.cos(angle) * 0.016,
        y + 0.052,
        z - j * Math.sin(angle) * 0.016,
        0.0035,
        0.011,
        0.0035,
      );
    base.put(x, y + 0.047, z, 0.0255, 0.0025, 0.0255);
    base.put(x, y + 0.004, z, 0.016, 0.005, 0.016);
    drop.put(x, y + 0.009, z, 0.019, 0.009, 0.019);
    bead.put(x, y + 0.016, z, 1, 1, 1, pi / 2);
    // The crimp overlaps the shackle. The cable ends inside the recessed ceiling gripper.
    const top = salonRing.ceiling;
    seat.put(x, top - 0.0009, z, 0.02, 0.002, 0.02);
    bush.put(x, top - 0.004, z, 0.016, 0.006, 0.016);
    bush.put(x, top - 0.013, z, 0.008, 0.015, 0.008);
    collet.put(x, top - 0.023, z, 0.0041, 0.008, 0.0041);
    collet.put(x, eye + 0.007, z, 0.0031, 0.016, 0.0031);
    wires.put(x, (start + end) / 2, z, 0.00115, end - start, 0.00115);
  }
  for (const b of [body, bail, base, shanks, wires, seat, bush, collet, drop, bead]) b.finish(parent);
}

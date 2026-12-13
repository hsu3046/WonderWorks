// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
/// <reference types="vite/client" />
import * as T from 'three';
import { box, boxes, cards, half, panel, pi, rods, v } from './model';
import { laneEnd, streetEnd } from './plan';
import { solid, surface } from './materials';

import atelier from './street/atelier.webp?inline';
import brick from './street/brick.webp?inline';
import gallery from './street/gallery.webp?inline';
import leather from './street/leather.webp?inline';
import fashion from './street/fashion.webp?inline';
import roastery from './street/roastery.webp?inline';
import bakery from './street/bakery.webp?inline';
import press from './street/press.webp?inline';
import shoes from './street/shoes.webp?inline';
import linen from './street/linen.webp?inline';
import plants from './street/plants.webp?inline';
import mill from './street/mill.webp?inline';
import foundry from './street/foundry.webp?inline';
import loft from './street/loft.webp?inline';
import warehouse from './street/warehouse.webp?inline';
import showroom from './street/showroom.webp?inline';
// Photographs by Tjwlgns, CC BY 4.0. Links, projection and colour changes in README.
import west from './street/yeonmujang-01.webp?inline';
import east from './street/yeonmujang-03.webp?inline';
import lane from './street/yeonmujang-04.webp?inline';

// World-space spans, in metres. Each shop has a dedicated ground-floor map.
// The upper floors sit behind the lintel, with separate UVs and roof outlines.
const shops = [
  { src: linen, from: -48, to: -39.5 },
  { src: mill, from: -39.5, to: -30.9 },
  { src: atelier, from: -30.9, to: -21.9 },
  { src: plants, from: -21.9, to: -9.9 },
  { src: fashion, from: -9.9, to: 3.1 },
  { src: roastery, from: 3.1, to: 16.6 },
  { src: brick, from: 16.6, to: 30.4 },
  { src: shoes, from: 30.4, to: 46.2 },
  { side: true, src: press, from: -48.2, to: -38.9 },
  { side: true, src: bakery, from: -38.9, to: -28.9 },
  { side: true, src: leather, from: 24.96, to: 34.96 },
  { side: true, src: gallery, from: 34.96, to: 46.2 },
];
const roofs = [
  { src: foundry, from: -48, to: -16, h: 8.2, start: 0 },
  { src: loft, from: -16, to: 16.6, h: 7.55, start: 0 },
  { src: warehouse, from: 16.6, to: 46.2, h: 8.05, start: 0 },
  { side: true, src: showroom, from: 24.96, to: 46.2, h: 5.2, start: 0.39 },
];
const blocks = [...shops, ...roofs];

// Shared display-space colours at the contact between ground and backdrop.
export const pavement = `
  vec3 roadTone=mix(rgb(69.,64.,65.),rgb(142.,141.,139.),day);
  vec3 walkTone=mix(rgb(101.,91.,83.),rgb(184.,180.,174.),day);
  float fade=smoothstep(${streetEnd - 23}.,${streetEnd}.,abs(p.x));
`;

// Measured skyline in a 500 x 375 proof. Use it to constrain the colour key
// to the sky and roof edge, protecting the blue glass of the storefronts.
const streets = [
  {
    src: west,
    x: -streetEnd,
    z: 4.4,
    width: 32,
    angle: half,
    horizon: 0.384,
    roof: [
      [0, 83],
      [78, 82],
      [145, 124],
      [146, 101],
      [223, 99],
      [231, 123],
      [231, 172],
      [245, 172],
      [245, 166],
      [253, 166],
      [254, 172],
      [270, 175],
      [270, 180],
      [286, 179],
      [286, 135],
      [313, 129],
      [334, 132],
      [334, 49],
      [345, 20],
      [500, 16],
    ],
  },
  {
    src: east,
    x: streetEnd,
    z: 8.3,
    width: 30,
    angle: -half,
    horizon: 0.386,
    roof: [
      [0, 21],
      [39, 21],
      [59, 98],
      [80, 98],
      [80, 126],
      [113, 150],
      [118, 145],
      [118, 138],
      [126, 137],
      [126, 134],
      [157, 136],
      [157, 120],
      [160, 120],
      [160, 136],
      [164, 136],
      [164, 126],
      [172, 125],
      [172, 129],
      [198, 129],
      [202, 142],
      [208, 144],
      [208, 151],
      [215, 155],
      [228, 158],
      [228, 163],
      [240, 163],
      [245, 169],
      [245, 186],
      [256, 186],
      [256, 194],
      [267, 194],
      [267, 175],
      [275, 175],
      [275, 170],
      [285, 169],
      [285, 165],
      [296, 162],
      [302, 158],
      [302, 130],
      [316, 114],
      [316, 64],
      [337, 24],
      [345, 20],
      [500, 21],
    ],
  },
  {
    src: lane,
    ...laneEnd,
    angle: 0,
    horizon: 0.465,
    roof: [
      [0, 0],
      [58, 0],
      [58, 18],
      [115, 18],
      [152, 54],
      [179, 112],
      [198, 159],
      [228, 160],
      [268, 103],
      [321, 61],
      [358, 0],
      [500, 0],
    ],
  },
];

// Source coordinates in the same 500 x 375 frame as the skyline. A fixture
// carries a luminous aperture, a wall wash and reflected light below it.
type Practical = [number, number, number, number, number];
const practicals: Practical[][] = [
  [
    [115, 199, 14, 25, 0.77],
    [142, 192, 7, 22, 0.49],
    [162, 199, 13, 24, 0.52],
    [212, 184, 7, 18, 0.49],
    [236, 205, 5, 14, 0.48],
    [250, 202, 4, 17, 0.82],
    [273, 209, 2, 11, 0.57],
    [292, 207, 6, 15, 0.81],
    [313, 201, 6, 18, 0.71],
    [360, 195, 9, 26, 0.84],
  ],
  [
    [125, 167, 12, 44, 0.54],
    [161, 191, 7, 28, 0.9],
    [195, 205, 6, 14, 0.82],
    [215, 180, 5, 20, 0.59],
    [248, 211, 2, 9, 0.62],
    [266, 205, 3, 10, 0.63],
    [280, 203, 5, 11, 0.62],
    [299, 205, 6, 13, 0.64],
    [332, 201, 10, 24, 0.71],
    [349, 193, 8, 26, 0.71],
  ],
  [
    [113, 167, 12, 22, 0.81],
    [182, 179, 7, 19, 0.55],
    [223, 179, 5, 20, 0.71],
    [258, 183, 9, 20, 0.76],
    [331, 164, 8, 31, 0.77],
    [368, 161, 11, 35, 0.87],
  ],
];

function streetLighting(view: number) {
  const fixedLights = practicals[view]
    .map(
      ([x, y, r, h, strength]) => `{
    vec2 d=px-vec2(${x}.,${y}.);
    float w=${r}., h=${h}.;
    float wash=soft(d.x,w*(.27+.76*sat(d.y/h)))*smoothstep(-.5,1.4,d.y)*soft(d.y,.81*h);
    float lens=pool(d,vec2(.15*w,.027*h));
    float halo=pool(d,vec2(.56*w,.225*h));
    float bounce=pool(d-vec2(0.,h),vec2(w*1.3,h*.32));
    direct+=${strength}*(1.52*lens+.19*halo);
    indirect+=${strength}*(wash+.29*halo+.42*bounce);
  }`,
    )
    .join('\n');
  const windows = [
    `
    // Glazing behind the masonry and the poles, excluding the roof sign.
    pane=vec2((px.x-196.)/8.13,(px.y-111.)/10.79);
    zone=step(196.,px.x)*step(px.x,222.)*step(111.,px.y)*step(px.y,171.);
    transmittance=smoothstep(.22,.46,l)*(1.-smoothstep(.7,.84,l));
    `,
    `
    pane=vec2((px.x-222.05)/2.585,(px.y-165.1)/2.09);
    zone=step(222.,px.x)*step(px.x,240.1)*step(165.,px.y)*step(px.y,206.);
    transmittance=(1.-smoothstep(.57,.83,l))*smoothstep(.19,.36,l);
    `,
    `
    pane=vec2((px.x-102.)/7.23,(px.y-101.)/7.55);
    zone=step(102.,px.x)*step(px.x,148.)*step(101.,px.y)*step(px.y,110.);
    transmittance=smoothstep(.12,.39,l);
    `,
  ][view];
  return `
    // Keep the original chroma. Skylight falls on upper storeys, while
    // warm light from doorways and signs grazes the pavement and pedestrians.
    float streetLevel=smoothstep(172.,226.,px.y);
    vec3 tint=mix(vec3(.286,.38,.552),vec3(.417,.367,.35),streetLevel);
    vec3 night=c*tint+vec3(.014,.023,.046);
    night+=vec3(.16,.083,.039)*(1.-air)*smoothstep(.03,.18,c.r-c.b)*smoothstep(.26,.74,c.r);
    float indirect=0.,direct=0.;
    ${fixedLights}
    vec2 pane;
    float zone,transmittance;
    ${windows}
    vec2 cell=floor(pane);
    float lamp=hash(cell+vec2(51.,7.));
    vec2 aperture=1.-smoothstep(vec2(.283,.254),vec2(.476,.39),abs(fract(pane)-.5));
    float window=zone*aperture.x*aperture.y*transmittance;
    vec3 bulb=mix(vec3(.94,.54,.209),vec3(1.,.856,.623),hash(cell+71.));
    night+=bulb*window*smoothstep(.67,.82,lamp)*(.34+.47*hash(cell+27.))*(.82+.18*fract(pane.y));
    float crowd=pool(px-vec2(245.,216.),vec2(39.,10.));
    float scatter=field(px*vec2(.51,.24));
    indirect+=crowd*(.21+.37*scatter);
    float shade=.14+.83*l;
    night+=vec3(.978,.562,.208)*indirect*shade;
    night+=vec3(1.,.784,.468)*direct;
    night+=vec3(.37,.21,.091)*crowd*smoothstep(.68,.93,l)*smoothstep(.39,.81,scatter);
    // Ease the hard sun/shade boundary in the source street, keeping feet crisp.
    float asphalt=smoothstep(226.,248.,px.y)*(1.-smoothstep(.06,.23,max(c.r,c.b)-c.g));
    night=mix(night,vec3(.25,.23,.244)+.22*(l-.51)+vec3(.133,.075,.041)*indirect,
              asphalt*smoothstep(.23,.57,l)*.68);
  `;
}

// Both the dome and the portions of sky around aerial wires use the same sky.
export const skyColour = `mix(mix(rgb(18.,69.,137.),rgb(3.,17.,54.),pow(sat(-V.y),.65)),
      mix(rgb(215.,233.,246.),rgb(43.,143.,229.),pow(sat(-V.y),.6)),day)`;

export async function streetTextures(renderer: T.WebGLRenderer) {
  const loader = new T.TextureLoader();
  const limit = Math.min(
    renderer.capabilities.maxTextureSize,
    matchMedia('(pointer:coarse)').matches ? 2048 : 4096,
  );
  return Promise.all(
    [...blocks, ...streets].map(async ({ src }) => {
      let map: T.Texture = await loader.loadAsync(src);
      const image = map.image as HTMLImageElement;
      if (image.width > limit) {
        const buffer = document.createElement('canvas');
        buffer.width = limit;
        buffer.height = Math.round((image.height * limit) / image.width);
        buffer.getContext('2d')!.drawImage(image, 0, 0, buffer.width, buffer.height);
        map = new T.CanvasTexture(buffer);
      }
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return map;
    }),
  );
}

// Independent elevations preserve parallax against nearby street furniture.
// Key only the saturated sky above the roofs, exposing the 3D skyline behind it.
export function streetscape(g: T.Group, maps: T.Texture[]) {
  const trim = solid(0x423f3b, 0.65, 0.28);
  const coping = solid(0x605954);
  // The distant bays share the same maps. Batch repeated panels per material.
  const extensions: ReturnType<typeof cards>[] = [];
  blocks.forEach((block, i) => {
    const { from, to } = block;
    const high = i >= shops.length;
    const roof = roofs[i - shops.length];
    const width = to - from;
    const x = (from + to) / 2;
    const opposite = !block.side;
    const angle = opposite ? pi : 0;
    const out = opposite ? -1 : 1;
    const z = opposite ? 16.12 : x < 0 ? -0.68 : -0.75;
    const h = high ? roof.h : 3.75;
    const base = high ? 3.61 : -0.12;
    const front = surface(
      'Yeonmujang · ' + i,
      `
    vec2 st=vec2(uv.x,mix(${(high ? roof.start : 0).toFixed(3)},1.,uv.y));
    vec3 c=pow(texture2D(artwork,st).rgb,vec3(.45455));
    float sky=c.b-max(c.g,c.r);
    if(p.y>4.5 && sky>.204 && c.b>.48) discard;
    float window=smoothstep(.09,.48,c.r-c.b)*smoothstep(.47,.92,c.r);
    vec3 night=c*vec3(.653,.666,.75)+c*window*vec3(.47,.367,.202);
    night+=vec3(.028,.048,.073)*smoothstep(.28,.94,uv.y);
    vec3 sun=pow(c,vec3(.79))*vec3(1.05,1.076,1.1);
    sun=mix(sun,vec3(dot(sun,vec3(.24,.64,.12))),.52*window);
    float occlusion=.77+.23*smoothstep(.0,.26,p.y);
    float shade=1.-.24*soft(p.y-3.60,.105);
    vec3 colour=mix(night*.89,sun*.95,day)*occlusion*shade;
    float distanceFade=smoothstep(41.,94.,abs(p.x));
    return mix(colour,mix(vec3(.27,.26,.27),vec3(.65,.65,.66),day),.19*distanceFade);
  `,
      0x63554b,
      maps[i],
    );
    extensions.push(cards(front));
    panel(g, front, x, base + h / 2, z - (high ? 0.085 : 0) * out, width, h, angle);
    if (!high) {
      box(g, trim, x, 3.62, z, width, 0.093, 0.34);
      box(g, coping, x, 3.7, z - 0.04 * out, width, 0.084, 0.23);
      box(g, trim, from, 1.8, z + 0.024 * out, 0.065, 3.65, 0.105);
      box(g, coping, x, -0.04, z, width, 0.132, 0.18);
    }
  });
  // Returns give the two exposed corners thickness from oblique viewpoints.
  const brick = surface(
    'Old brick',
    `
    vec2 q=p.zy*vec2(4.5,13.);
    q.x+=mod(floor(q.y),2.)*.5;
    float mortar=1.-smoothstep(.07,.16,min(fract(q.x)*2.,fract(q.y)));
    vec3 c=rgb(91.,59.,47.)+.09*(hash(floor(q))-.5)+.044*rough(q*5.);
    return mix(c,vec3(.41,.36,.33),.47*mortar)*mix(.52,1.2,day)*(.65+.35*smoothstep(0.,2.,p.y));
  `,
    0x644535,
  );
  box(g, brick, -29.08, 3.47, -4.7, 0.36, 7.12, 8);
  // Recessed steel workshop windows give the exposed return real depth.
  const glazing = solid(0x223040, 0.25, 0.55);
  box(g, brick, -38.55, 5.3, -1.02, 19.3, 3.45, 0.46);
  box(g, trim, -38.55, 7.03, -1.02, 19.46, 0.13, 0.67);
  for (let j = 0; j < 5; j++) {
    const cx = -30.86 - j * 3.83;
    box(g, glazing, cx, 5.23, -0.748, 3.07, 1.87, 0.1);
    for (let k = -3; k <= 3; k++) box(g, trim, cx + k * 0.51, 5.23, -0.682, 0.033, 1.92, 0.08);
    for (let k = -1; k <= 1; k++) box(g, trim, cx, 5.23 + k * 0.93, -0.682, 3.12, 0.04, 0.08);
  }
  box(g, solid(0x756e66), 25.14, 4.0, -5.77, 0.36, 8.13, 10);
  // Carry the kerb and shop returns past the last walkable position. The last
  // pair steps towards the street so the margins of the photos stay occluded.
  const cornice = boxes(trim);
  const downpipes = rods(coping);
  const runs = [
    { start: -48, opposite: true, bays: [10, 4, 9, 7], roofs: [2, 1] },
    { start: -48.2, opposite: false, bays: [2, 5, 11, 1], roofs: [1, 0] },
    { start: 46.2, opposite: true, bays: [9, 0, 2, 8], roofs: [0, 3] },
    { start: 46.2, opposite: false, bays: [3, 1, 10, 4], roofs: [2, 1] },
  ];
  for (const { start, opposite, bays, roofs: top } of runs) {
    const direction = Math.sign(start);
    const out = opposite ? -1 : 1;
    const angle = opposite ? pi : 0;
    const length = (streetEnd - Math.abs(start)) / bays.length;
    for (const [j, id] of bays.entries()) {
      const edge = start + j * direction * length;
      const x = edge + (direction * length) / 2;
      const z = (opposite ? 16.12 : -0.68) + (j >= 2 ? 1.7 * out : 0);
      extensions[id].put(x, 1.755, z, length, 3.75, 1, 0, angle);
      cornice.put(x, 3.62, z, length, 0.16, 0.33);
      cornice.put(x, -0.05, z, length, 0.13, 0.19);
      downpipes.put(edge, 1.77, z + out * 0.05, 0.061, 3.66, 0.061);
      if (j % 2 === 0) {
        const roofId = top[j / 2];
        const h = roofs[roofId].h;
        const cx = edge + direction * length;
        extensions[shops.length + roofId].put(cx, 3.61 + h / 2, z - out * 0.085, 2 * length, h, 1, 0, angle);
        // The keyed skyline has variable height. Stop the return below its parapet.
        if (j === 2) {
          const height = 3.61 + h * 0.77;
          box(g, brick, edge, height / 2 - 0.12, z - out * 0.96, 0.16, height, 1.98);
          cornice.put(edge, height - 0.12, z - out * 0.96, 0.25, 0.095, 2.1);
          downpipes.put(edge - direction * 0.106, height / 2 - 0.1, z - out * 0.31, 0.061, height, 0.061);
        }
      }
    }
  }
  // Continue the left workshop along the open alley. Its opposite wall is
  // already the limestone shell of the courtyard and exhibition rooms.
  const bayDepth = (-8.7 - laneEnd.z) / 3;
  for (const [j, id] of [1, 10, 0].entries()) {
    const z = -8.7 - (j + 0.5) * bayDepth;
    extensions[id].put(-28.9, 1.755, z, bayDepth, 3.75, 1, 0, half);
    box(g, brick, -29.08, 5.37, z, 0.36, 3.52, bayDepth);
    cornice.put(-28.9, 3.66, z, 0.38, 0.15, bayDepth);
    downpipes.put(-28.84, 1.77, z + bayDepth / 2, 0.055, 3.66, 0.055);
  }
  extensions.forEach((batch) => batch.finish(g));
  cornice.finish(g);
  downpipes.finish(g);
  // Match each photograph's vanishing point to eye height on the road.
  streets.forEach(({ x, z, width, angle, horizon, roof }, i) => {
    const h = width * 0.75;
    // Plain metal fascia in the photo projection. Coordinates are in the same
    // 500 × 375 reference space as each roof, before the curb projection.
    const covers = [
      [
        [407, 109, 433, 206],
        [358, 161, 371, 196],
      ],
      [[357, 34, 375, 172]],
      [
        [294, 141, 305, 189],
        [308, 145, 317, 169],
        [338, 155, 351, 165],
      ],
    ][i];
    const fascia = covers
      .map(
        ([left, top, right, bottom]) =>
          `if(px.x>${left}. && px.x<${right}. && px.y>${top}. && px.y<${bottom}.) c=vec3(.23,.24,.25)+.07*field(px*.15);`,
      )
      .join('\n');
    const film = surface(
      'Yeonmujang · street ' + i,
      `
      ${pavement}
      // Preserve straight lines and human proportions down to the pavement.
      float v=${horizon}+(p.y-1.6)/${h.toFixed(4)};
      vec3 c=pow(texture2D(artwork,vec2(uv.x,v)).rgb,vec3(.45455));
      vec2 px=vec2(uv.x,1.-v)*vec2(500.,375.);
      // Distance above the roof in source pixels. Preserve dark cables and
      // hardware against the sky instead of cutting them off at the parapet.
      float air=smoothstep(-2.4,-.4,uv.y);
      float blue=smoothstep(.043,.183,c.b-c.r)*smoothstep(.52,.81,c.b);
      float cloud=smoothstep(.56,.87,min(c.g,c.b));
      float sky=max(air*max(blue,cloud),smoothstep(-4.,1.,uv.y)*blue);
      if(sky>.998) discard;
      ${fascia}
      float l=dot(c,vec3(.24,.65,.11));
      vec3 neutral=mix(vec3(l),c,.59);
      ${streetLighting(i)}
      // Reduce sunlit highlights on the photographed asphalt only.
      float groundLight=1.-smoothstep(.0,.86,p.y);
      vec3 noon=mix(c,neutral,.42)*.91;
      float road=groundLight*smoothstep(.32,.63,l);
      night=mix(night,roadTone+(l-.72)*.28,.69*road);
      noon=mix(noon,roadTone+(l-.79)*.41,.91*road);
      vec3 col=mix(night,noon,day);
      float sidewalk=${i === 2 ? '0.' : 'smoothstep(10.17,10.29,p.z)'};
      vec3 base=mix(roadTone,walkTone,sidewalk);
      float blend=smoothstep(-.115,.135+.28*road,p.y);
      return mix(mix(base,col,blend),${skyColour},sky);
    `,
      0x62574e,
      maps[blocks.length + i],
    );
    const strip = new T.PlaneGeometry(width, h, roof.length - 1, 1);
    const { position, uv } = strip.attributes;
    roof.forEach(([px, py], j) => {
      const u = px / 500;
      // Store signed vertical sky distance in the spare UV coordinate.
      position.setXY(j, (u - 0.5) * width, h * 0.5);
      uv.setXY(j, u, py);
      position.setX(j + roof.length, (u - 0.5) * width);
      uv.setXY(j + roof.length, u, py - 375);
    });
    const backdrop = new T.Mesh(strip, film);
    backdrop.position.set(x, 1.6 + (0.5 - horizon) * h, z);
    backdrop.rotation.y = angle;
    g.add(backdrop);
  });

  const posts = rods(solid(0x736e67), 16);
  const cable = rods(solid(0x18161b), 5);
  for (const x of [-42, -21.9, 16.6, 38]) {
    posts.put(x, 4.09, 15.25, 0.112, 8.24, 0.112);
    posts.put(x, 7.43, 15.25, 0.048, 1.42, 0.048, half);
    for (const d of [-0.44, 0, 0.44]) {
      posts.put(x, 7.51, 15.25 + d, 0.053, 0.162, 0.053);
      const endX = x === -42 ? -21.9 : x === -21.9 ? 16.6 : x === 16.6 ? 38 : 46;
      const pt = (t: number) => v(x + (endX - x) * t, 7.58 - 0.036 * (endX - x) * t * (1 - t) * 4, 15.25 + d);
      for (let j = 0; j < 18; j++) cable.rod(pt(j / 18), pt((j + 1) / 18), 0.012);
    }
  }
  posts.finish(g);
  cable.finish(g);
}

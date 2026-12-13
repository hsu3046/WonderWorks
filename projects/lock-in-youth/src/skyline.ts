// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type * as T from 'three';
import { seed, surface } from './materials';
import { boxes } from './model';
import { westTower } from './plan';

// Each volume contains whole storeys and bays. Office lighting is shared by
// adjacent panes of one room, with different blinds and reflections per pane.
const storey = 3.62;
type Style = 'blue' | 'loft' | 'brick' | 'ribbon' | 'fin';
const bays = {
  blue: [13, 9],
  loft: [8, 10],
  brick: [4, 6],
  ribbon: [11, 10],
  fin: [7, 11],
};
function windows(style: Style) {
  const [front, side] = bays[style];
  const brick = style === 'brick';
  const divisions = brick ? 3 : style === 'loft' ? 2 : 1;
  return surface(
    'Neighbourhood · ' + style,
    `
    float horizontal=abs(N.x);
    vec2 face=vec2(p.x+p.z,p.y);
    vec2 q=vec2(uv.x*mix(${front}.,${side}.,horizontal),p.y/${storey});
    vec2 bay=floor(q);
    float address=floor(dot(p.xz,abs(N.xz))*8.);
    vec2 id=bay+vec2(address,0.);
    vec2 st=fract(q);
    vec2 frame=.5-abs(st-.5);
    float room=hash(floor(id/vec2(${brick ? '1.' : '3.'},1.)));
    float pane=hash(id);
    vec3 r=reflect(-V,N);
    float level=smoothstep(4.,45.,p.y);
    float sky=field(vec2(r.x+r.z,r.y)*vec2(3.6,7.)+pane*.042);
    float cloud=smoothstep(.32,.79,sky+.17*level);
    vec3 night=mix(rgb(12.,19.,32.),rgb(51.,82.,123.),.15+.56*cloud+.26*level);
    vec3 sun=mix(rgb(42.,94.,124.),rgb(174.,208.,218.),.11+.76*cloud);
    vec3 paneColour=mix(night,sun,day)*(${style === 'blue' ? 'vec3(.68,.91,1.015)' : style === 'fin' ? 'vec3(.68,.74,.83)' : 'vec3(.88,.84,.81)'});
    paneColour*=.72+.25*pane+.16*(1.-horizontal);

    // A small recess behind the glazing gives the blinds and the ceiling
    // lights a different parallax to the mullions when walking in the court.
    vec2 ray=vec2(dot(V,vec3(N.z,0.,-N.x)),V.y)/max(.24,abs(dot(V,N)));
    vec2 back=st-ray*vec2(.105,.134);
    float blind=smoothstep(.98-.71*pane,1.-.71*pane,back.y);
    float ceiling=smoothstep(.74,.77,back.y);
    float fixture=soft(back.y-.88,.019)*smoothstep(.09,.18,frame.x);
    vec3 interior=mix(rgb(187.,134.,84.),rgb(181.,202.,217.),step(.72,hash(id.yx+23.)));
    interior*=.27+.32*st.y+.29*ceiling-.31*blind;
    interior+=vec3(.49,.41,.27)*fixture*(1.-blind);
    float occupied=smoothstep(.724,.764,room)*(.6+.4*pane);
    vec3 c=mix(paneColour,interior,occupied*(1.-day*.89)*.82);
    c+=mix(vec3(.025),vec3(.078),day)*blind*(.31+.6*pane);
    c*=.74+.26*smoothstep(0.,.14,frame.x);
    float mullion=abs(fract(q.x*${divisions}.)-.5);
    float vline=smoothstep(.463,.493,mullion);
    float hline=1.-smoothstep(.007,.021,abs(st.y-${brick ? '.58' : '.77'}));
    c=mix(c,mix(rgb(14.,19.,25.),rgb(51.,63.,75.),day),max(vline,hline)*.87);
    ${
      brick
        ? `
      float head=.83-.154*pow(abs(st.x-.5)*2.,4.);
      float reveal=min(frame.x-.12,min(st.y-.135,head-st.y));
      vec2 brick=face/vec2(.25,.091);
      brick.x+=.5*mod(floor(brick.y),2.);
      float mortar=smoothstep(.82,1.,fract(brick.y));
      vec3 clay=mix(rgb(77.,46.,45.),rgb(162.,91.,62.),day);
      clay*=.72+.23*hash(floor(brick))+.087*mortar;
      c*=.46+.54*smoothstep(.0,.074,reveal);
      c=mix(c,clay,1.-smoothstep(-.008,.001,reveal));
    `
        : `
      float opaque=1.-smoothstep(.09,.1,st.y);
      c=mix(c,paneColour*.65,opaque);
      c*=.44+.56*smoothstep(0.,.035,frame.y);
    `
    }
    if(abs(N.y)>.5) return vec3(.11+.21*day);
    return c*(.62+.38*smoothstep(0.,16.,p.y));
  `,
    0x253142,
  );
}

function cladding(name: string, tone: string, lit: string) {
  return surface(
    name,
    `
    vec2 q=vec2(p.x+p.z,p.y);
    float seam=1.-smoothstep(.001,.016,abs(fract(q.x*.5)-.5));
    float shade=.68+.26*abs(N.z)-.24*max(0.,-N.y);
    float stains=.13*(field(q*vec2(1.39,.135))-.5);
    return mix(rgb(${tone}),rgb(${lit}),day)*(shade+stains-.11*seam)+.55*mineral(q);
  `,
    0x635f58,
  );
}

export function skyline(g: T.Group) {
  const skins = {
    blue: boxes(windows('blue')),
    loft: boxes(windows('loft')),
    brick: boxes(windows('brick')),
    ribbon: boxes(windows('ribbon')),
    fin: boxes(windows('fin')),
  };
  const pale = boxes(cladding('Limestone bands', '95.,98.,109.', '232.,222.,205.'));
  const steel = boxes(cladding('Graphite steel', '37.,42.,55.', '83.,92.,99.'));
  const mullions = boxes(cladding('Aluminium', '63.,72.,84.', '163.,169.,165.'));
  const dark = boxes(cladding('Recessed vents', '12.,17.,23.', '35.,48.,54.'));
  const random = seed(792);
  function block(style: Style, x: number, z: number, w: number, d: number, floors: number, base = 0) {
    const h = floors * storey;
    skins[style].put(x, base + h / 2, z, w, h, d);
    const trim = style === 'brick' ? pale : style === 'blue' ? mullions : steel;
    const ledge = style === 'brick' ? 0.36 : style === 'loft' ? 0.27 : 0.11;
    const overhang = style === 'ribbon' ? 0.59 : 0.061;
    for (let i = 1; i <= floors; i++) {
      const level = base + storey * i;
      trim.put(x, level - 0.03, z, w + 2 * overhang, ledge, d + 2 * overhang);
      if (style === 'ribbon') {
        const lip = i % 3 === 0 ? 0.98 : 0.69;
        pale.put(x, level - lip / 2 - 0.098, z, w + 0.84, lip, d + 0.84);
      }
    }
    if (style === 'fin' || style === 'loft' || style === 'brick') {
      const [front, side] = bays[style];
      const pitch = style === 'loft' ? 2 : 1;
      const rib = style === 'fin' ? 0.58 : style === 'brick' ? 0.23 : 0.19;
      const frame = style === 'loft' ? mullions : pale;
      // On the west side the projections stay inside the alley setback.
      // Keep corner piers shallow. Full-depth end piers would hide the
      // glazing of the adjoining face and flicker where surfaces coincide.
      for (const sideSign of [-1, 1]) {
        for (let j = 0; j <= front; j += pitch) {
          frame.put(x + (w - rib) * (j / front - 0.5), base + h / 2, z + sideSign * (d / 2 + 0.078), rib, h, 0.18);
        }
        for (let j = 0; j <= side; j += pitch) {
          frame.put(x + sideSign * (w / 2 + 0.029), base + h / 2, z + (d - rib) * (j / side - 0.5), 0.082, h, rib);
        }
      }
    }
    return base + h;
  }
  function terrace(x: number, z: number, w: number, d: number, y: number) {
    const h = 3.28;
    for (const side of [-1, 1]) {
      const sx = x + side * (w / 2 - 0.18),
        sz = z + side * (d / 2 - 0.18);
      for (let i = -2; i <= 2; i++) {
        steel.put(x + i * (w - 0.36) * 0.25, y + h / 2, sz, 0.22, h, 0.22);
        if (Math.abs(i) !== 2) steel.put(sx, y + h / 2, z + i * (d - 0.36) * 0.25, 0.22, h, 0.22);
      }
      for (const k of [0.38, 0.72, 1.06]) {
        mullions.put(x, y + k, sz, w, 0.055, 0.055);
        mullions.put(sx, y + k, z, 0.055, 0.055, d);
      }
    }
    // A partially open pergola keeps the perimeter beams visible from below.
    for (let i = 0; i <= 6; i++) steel.put(x, y + h, z + (i / 6 - 0.5) * d, w + 0.24, 0.27, 0.22);
    for (const s of [-1, 1]) steel.put(x + (s * w) / 2, y + h, z, 0.24, 0.27, d + 0.24);
    mullions.put(x + w * 0.24, y + h + 0.16, z, w * 0.53, 0.09, d + 0.38);
    dark.put(x - w * 0.14, y + 1.59, z, w * 0.3, 3.18, d * 0.48);
  }
  function plantRoom(x: number, z: number, w: number, y: number) {
    steel.put(x, y + 0.97, z, w, 1.94, 3.6);
    for (let j = 0; j < 8; j++) dark.put(x, y + 0.37 + 0.16 * j, z, w + 0.025, 0.087, 3.65);
    mullions.put(x, y + 1.96, z, w + 0.3, 0.12, 3.9);
  }
  // Terraced strip windows on the street, with a much taller colonnaded
  // office at the back of the alley. Preserve the lane sight line.
  const lower = block('ribbon', -38.5, -13.24, 17, 15, 7);
  const west = block('ribbon', -40.2, -14.4, 13, 11, 2, lower);
  plantRoom(-41, -14, 8, west);
  const tower = block('fin', westTower.x, westTower.z, westTower.width, westTower.depth, 13);
  pale.put(-39, tower + 1.04, -30, 6.2, 2.08, 8);
  const east = block('brick', 27, -20, 11, 17, 5);
  plantRoom(26, -24, 5.3, east);
  const studio = block('loft', 44, -12.74, 13, 16, 6);
  terrace(44, -12.74, 12.6, 15.8, studio);

  // A glazed step and a pale stair core with paired slit windows share a
  // podium. The neighbouring building ends in an open steel rooftop pavilion.
  const podium = block('blue', 3, -51, 22, 14, 8);
  const crown = block('blue', 5.9, -52.3, 16.2, 11.4, 5, podium);
  pale.put(9.22, crown / 2 + 0.74, -44.86, 4.3, crown + 1.48, 4.48);
  for (let i = 0; i < 13; i++) {
    for (const offset of [-0.51, 0.51]) dark.put(9.22 + offset, 1.97 + i * storey, -42.59, 0.43, 1.22, 0.08);
    mullions.put(9.22, i * storey, -42.604, 4.32, 0.055, 0.055);
  }
  plantRoom(3.5, -53, 6, crown);
  const loft = block('loft', -17, -51, 15, 17, 8);
  terrace(-17, -51, 14.6, 16.6, loft);

  // Low warehouse returns behind the street photographs.
  for (const [i, style] of (['brick', 'fin', 'loft', 'ribbon', 'blue', 'brick', 'loft'] as const).entries()) {
    const x = (i - 3) * 18,
      z = 28 + random() * 5;
    const roof = block(style, x, z, 12 + random() * 3, 15, 4 + Math.floor(random() * 5));
    plantRoom(x + random() * 4 - 2, z, 5 + random() * 3, roof);
  }
  for (const batch of [...Object.values(skins), steel, pale, mullions, dark]) batch.finish(g);
}

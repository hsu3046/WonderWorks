// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Four butterflies of Korean meadows: cabbage white, clouded yellow, small copper and swallowtail.
// Their wings are drawn cell by cell, swing on hinges, let the sun through and close over the back on a flower.
import * as T from 'three';
import { caster, env, matter, MIRROR, mix, smooth, windOn, type Noise, type Shadows } from './env';
import type { Land } from './land';
import type { Flowers } from './plants';

type P = readonly [number, number];
const TAU = Math.PI * 2, random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---- wings on paper: x away from the body, y towards the head, 360 units from hinge to tip -----------
const TILE = { w: 400, h: 640, k: 1.1, x: 13, fore: 276, hind: 347 };
/** The two boxes that hold a front and a hind wing: left, bottom, right, top. */
const FORE = [-10, -34, 350, 250], HIND = [-10, -265, 350, 30];
const WHITE_F: P[] = [[0, 0], [30, 62], [67, 107], [147, 172], [237, 212], [280, 215], [294, 203], [301, 137], [299, 57], [285, 14], [262, 0], [180, -6], [87, -8], [20, -6]];
const WHITE_H: P[] = [[0, 2], [40, 16], [95, 20], [177, 8], [237, -36], [272, -102], [267, -160], [227, -205], [157, -228], [97, -220], [47, -160], [12, -80]];
const YELLOW_F: P[] = [[0, 0], [30, 66], [75, 118], [150, 178], [235, 220], [284, 230], [299, 217], [299, 150], [290, 70], [272, 14], [245, -2], [160, -8], [80, -8], [18, -6]];
const COPPER_F: P[] = [[0, 0], [35, 70], [90, 130], [170, 190], [240, 226], [278, 231], [290, 214], [285, 150], [272, 80], [250, 20], [225, 0], [150, -10], [70, -10], [15, -6]];
const COPPER_H: P[] = [[0, 2], [50, 20], [110, 20], [190, 2], [238, -40], [258, -90], [252, -130], [235, -165], [216, -186], [206, -208], [186, -196], [150, -205], [100, -195], [55, -140], [15, -70]];
const TAIL_F: P[] = [[0, 0], [55, 88], [127, 159], [199, 204], [252, 222], [284, 213], [286, 191], [266, 115], [243, 52], [212, 7], [181, -2], [73, -6], [12, -4]];
const TAIL_H: P[] = [[0, 2], [73, 12], [136, 10], [172, -4], [199, -31], [206, -58], [202, -76], [208, -98], [198, -116], [198, -148], [182, -158], [188, -183], [208, -219], [222, -246], [212, -254], [194, -228], [172, -206], [154, -201], [140, -215], [127, -230], [113, -224], [109, -201], [78, -183], [55, -139], [28, -67]];

/** Every wing is drawn twice, seen from above and from below. */
function wingTexture(): T.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = TILE.w * 4; canvas.height = TILE.h * 2; const g = canvas.getContext('2d')!, rnd = random(1861);
  const trace = (points: readonly P[], round = .5) => { const n = points.length; g.beginPath(); points.forEach((p, i) => { const a = points[(i + n - 1) % n]!, b = points[(i + 1) % n]!, c = points[(i + 2) % n]!; if (!i) g.moveTo(p[0], p[1]); g.bezierCurveTo(p[0] + (b[0] - a[0]) * round / 3, p[1] + (b[1] - a[1]) * round / 3, b[0] - (c[0] - p[0]) * round / 3, b[1] - (c[1] - p[1]) * round / 3, b[0], b[1]); }); g.closePath(); };
  const patch = (colour: string, points: readonly P[], round = .4) => { trace(points, round); g.fillStyle = colour; g.fill(); };
  const spot = (colour: string, x: number, y: number, a: number, b = a, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fillStyle = colour; g.fill(); };
  /** Loose scales. They are what makes the edge of every colour on a wing look soft. */
  const dust = (colour: string, count: number, at: () => P, size = 1.5) => { g.fillStyle = colour; for (let i = 0; i < count; i++) { const [x, y] = at(), r = size * (.5 + .8 * rnd()); g.fillRect(x - r / 2, y - r / 2, r, r); } };
  const base = (reach: number, from: number, to: number) => (): P => { const r = reach * rnd() ** 1.7, a = mix(from, to, rnd()); return [Math.cos(a) * r, Math.sin(a) * r]; };
  const near = (x: number, y: number, r: number, flat = 1) => (): P => { const q = r * (rnd() + rnd() - .2), a = rnd() * TAU; return [x + Math.cos(a) * q, y + Math.sin(a) * q * flat]; };
  const veins = (colour: string, width: number, ends: readonly P[], cell: P) => { g.strokeStyle = colour; g.lineCap = 'round'; ends.forEach(([x, y], i) => { g.lineWidth = width; g.beginPath(); const early = i < 2; g.moveTo(early ? 0 : cell[0], early ? 0 : cell[1]); g.quadraticCurveTo(cell[0] + (x - cell[0]) * .4, cell[1] + (y - cell[1]) * .52, x, y); g.stroke(); }); g.lineWidth = width; g.beginPath(); g.moveTo(0, 0); g.lineTo(cell[0], cell[1]); g.stroke(); };
  const wing = (kind: number, below: number, hind: boolean, outline: readonly P[], paint: () => void) => {
    const ox = kind * TILE.w, oy = below * TILE.h; g.save(); g.beginPath(); g.rect(ox, oy + (hind ? TILE.fore + 38 : 0), TILE.w, hind ? TILE.h - TILE.fore - 38 : TILE.fore + 38); g.clip();
    g.setTransform(TILE.k, 0, 0, -TILE.k, ox + TILE.x, oy + (hind ? TILE.hind : TILE.fore)); trace(outline); g.clip(); paint(); g.restore();
  };
  const VF: P[] = [[150, 180], [235, 225], [290, 222], [302, 165], [302, 110], [296, 60], [270, 0], [170, -8]], VH: P[] = [[180, 8], [245, -40], [275, -100], [265, -165], [222, -208], [155, -230], [95, -220], [45, -160]];

  for (const below of [0, 1]) {
    const up = !below;
    // Cabbage white. Below, the hind wing is pale yellow with grey dust.
    wing(0, below, false, WHITE_F, () => {
      patch('#f2f1e6', [[-20, -50], [330, -50], [330, 260], [-20, 260]], 0); dust('rgba(96,92,84,.55)', up ? 2600 : 900, base(170, .02, 1.05), 1.7); veins('rgba(120,116,100,.30)', 1.5, VF, [150, 92]);
      if (up) { for (let i = 0; i < 1500; i++) { const t = rnd(), x = mix(222, 300, t) - 6 * rnd(), y = 214 - (4 + 62 * t ** 1.5) * rnd() ** 1.4; dust('rgba(74,66,62,.75)', 1, () => [x, y], 2.6); } } else { g.globalAlpha = .6; patch('#e9dfa2', [[232, 215], [300, 214], [302, 150], [270, 176]], 1); g.globalAlpha = 1; }
      for (const [x, y, r] of [[214, 111, 17], [204, 38, 15]] as const) { spot('rgba(58,50,48,.9)', x, y, r, r * .72, .2); dust('rgba(58,50,48,.7)', 160, near(x, y, r, .8), 2.2); }
    });
    wing(0, below, true, WHITE_H, () => {
      patch(up ? '#f3f2e8' : '#ece5b4', [[-20, -260], [330, -260], [330, 60], [-20, 60]], 0); dust(up ? 'rgba(110,106,96,.45)' : 'rgba(92,96,70,.55)', up ? 900 : 3600, base(up ? 150 : 280, -1.5, .1), 1.7); veins('rgba(130,126,100,.32)', 1.5, VH, [120, -60]);
      if (up) { spot('rgba(66,58,54,.85)', 178, -14, 11, 16, .3); dust('rgba(66,58,54,.6)', 120, near(178, -14, 14), 2.2); }
    });
    // Clouded yellow: a dark border with yellow windows, one dark spot, one orange spot.
    wing(1, below, false, YELLOW_F, () => {
      patch(up ? '#f0cf32' : '#e6cf58', [[-20, -50], [330, -50], [330, 260], [-20, 260]], 0); dust('rgba(80,78,40,.5)', up ? 1500 : 700, base(140, .02, 1.05), 1.7); veins('rgba(120,96,20,.35)', 1.5, VF, [150, 92]); spot('#33291f', 154, 104, 9, 12, .4);
      if (up) { patch('#33291f', [[190, 206], [240, 232], [310, 240], [312, 0], [262, -10], [240, 28], [250, 78], [236, 126], [214, 168]], .6); for (const [x, y, a, b] of [[262, 184, 9, 15], [270, 143, 8, 14], [276, 98, 8, 13], [268, 44, 8, 14]] as const) spot('#ecca3e', x, y, a, b, .1); }
      else for (const [x, y] of [[250, 165], [262, 122], [264, 78], [254, 38]] as const) spot('rgba(70,50,36,.8)', x, y, 5);
    });
    wing(1, below, true, WHITE_H, () => {
      patch(up ? '#eccb3a' : '#dcc64e', [[-20, -260], [330, -260], [330, 60], [-20, 60]], 0); dust('rgba(92,92,40,.5)', up ? 1800 : 2600, base(230, -1.5, .1), 1.7); veins('rgba(120,96,20,.35)', 1.5, VH, [120, -60]);
      if (up) { spot('#e8842a', 118, -86, 16, 14); g.lineWidth = 24; g.strokeStyle = '#3a2d20'; g.beginPath(); g.moveTo(206, 0); g.quadraticCurveTo(290, -70, 262, -168); g.stroke(); dust('rgba(58,45,32,.8)', 420, () => { const a = -.2 - 1.05 * rnd(), r = 262 - 20 * rnd() ** 2; return [Math.cos(a) * r, Math.sin(a) * r]; }, 3); }
      else { spot('#a65a34', 116, -86, 14); spot('#f6efdc', 116, -86, 8); for (const [x, y] of [[214, -52], [226, -96], [216, -140], [182, -176]] as const) spot('rgba(140,70,40,.6)', x, y, 5); }
    });
    // Small copper: orange with dark squares in front, brown with an orange hem behind.
    wing(2, below, false, COPPER_F, () => {
      patch(up ? '#ee7a1c' : '#eaa04e', [[-20, -50], [330, -50], [330, 260], [-20, 260]], 0); veins('rgba(70,34,16,.55)', 1.8, [[170, 186], [240, 222], [280, 222], [290, 165], [286, 110], [276, 62], [248, 4], [150, -10]], [146, 96]);
      if (up) { patch('#33231c', [[60, 104], [170, 196], [250, 240], [300, 245], [300, 0], [236, -14], [226, 22], [240, 80], [244, 140], [236, 184], [176, 176], [92, 118]], .5); dust('rgba(51,35,28,.8)', 900, base(90, .0, 1.05), 2.4); } else patch('rgba(176,150,128,.9)', [[236, 236], [300, 240], [300, 10], [262, 10], [262, 90], [262, 170]], .5);
      for (const [x, y, r] of [[78, 60, 11], [118, 84, 11], [152, 106, 13], [206, 158, 11], [214, 136, 11], [208, 110, 11], [190, 70, 13], [196, 44, 12], [166, 26, 11]] as const) { if (!up) spot('rgba(250,224,170,.8)', x, y, r * 1.3); spot('#2c1e19', x, y, r, r * .86, .5); }
    });
    wing(2, below, true, COPPER_H, () => {
      patch(up ? '#46322a' : '#a8937f', [[-20, -260], [330, -260], [330, 60], [-20, 60]], 0); dust(up ? 'rgba(120,84,60,.4)' : 'rgba(80,64,54,.4)', 2600, base(260, -1.5, .1), 2); veins(up ? 'rgba(20,12,10,.5)' : 'rgba(84,66,54,.4)', 1.6, VH, [110, -56]);
      if (up) { for (const [x, y] of [[226, -62], [232, -96], [220, -130], [196, -158], [160, -176], [122, -172]] as const) spot('#ec7a20', x, y, 19, 15, Math.atan2(y, x)); for (const [x, y] of [[244, -72], [246, -108], [230, -146], [200, -178], [160, -196]] as const) spot('#2a1b16', x, y, 8); }
      else { for (const [x, y] of [[60, -20], [92, -52], [80, -92], [128, -20], [150, -54], [146, -96], [120, -128], [186, -40]] as const) spot('rgba(60,44,36,.8)', x, y, 5); g.lineWidth = 7; g.strokeStyle = '#d8642c'; g.setLineDash([18, 7]); g.beginPath(); g.moveTo(246, -92); g.quadraticCurveTo(232, -170, 130, -196); g.stroke(); g.setLineDash([]); }
    });
    // Swallowtail: yellow panes between black veins, blue dust and one red eye.
    const gold = up ? '#ecd884' : '#eee0a4', dark = up ? '#1d1613' : '#3a302a', at = (points: readonly P[]): P[] => points.map(([x, y]) => [(x - 418) * .895, (428 - y) * .895]);
    wing(3, below, false, TAIL_F, () => {
      patch(dark, [[-20, -50], [330, -50], [330, 260], [-20, 260]], 0); dust('rgba(226,206,128,.75)', up ? 2200 : 4600, () => { const r = 190 * rnd(), a = mix(-.02, .98, rnd()); return [Math.cos(a) * r, Math.sin(a) * r]; }, 1.7);
      for (const c of [[[500, 298], [518, 290], [546, 325], [522, 338], [505, 320]], [[547, 270], [562, 254], [583, 280], [566, 299]], [[584, 240], [598, 221], [616, 221], [612, 237], [596, 245]], [[603, 244], [651, 237], [646, 259], [601, 256]], [[604, 262], [642, 262], [633, 286], [604, 279]], [[578, 291], [631, 290], [623, 313], [570, 309]], [[553, 318], [621, 318], [613, 343], [550, 333]], [[533, 341], [616, 348], [609, 373], [516, 353]], [[516, 361], [609, 377], [611, 400], [513, 399]], [[513, 403], [612, 404], [613, 426], [513, 426]]] as P[][]) patch(gold, at(c), .25);
      for (const [x, y, a, b] of [[708, 200, 12, 9], [700, 223, 9, 11], [690, 248, 8, 11], [680, 274, 8, 12], [671, 303, 8, 13], [664, 333, 8, 13], [659, 365, 8, 14], [652, 398, 9, 15]] as const) { const [q] = at([[x, y]]); spot(gold, q![0], q![1], a * .9, b * .9, -.25); }
      dust(up ? 'rgba(226,206,128,.55)' : 'rgba(236,222,160,.8)', up ? 500 : 1500, () => { const t = rnd(); return [mix(205, 262, t) - 8 + 22 * rnd(), mix(4, 205, t)]; }, 1.7);
    });
    wing(3, below, true, TAIL_H, () => {
      patch(dark, [[-20, -270], [330, -270], [330, 60], [-20, 60]], 0); patch(gold, at([[425, 424], [560, 420], [571, 445], [573, 472], [566, 500], [552, 530], [543, 560], [524, 590], [503, 606], [488, 604], [462, 560], [430, 470]]), .5);
      dust('rgba(40,32,26,.55)', 1100, base(120, -1.5, .1), 1.8); veins(dark, 2.6, at([[566, 428], [574, 470], [566, 500], [544, 556], [502, 606], [470, 580]]), [70, -44]); g.lineWidth = 7; g.strokeStyle = dark; g.beginPath(); g.moveTo(94, -52); g.quadraticCurveTo(112, -66, 102, -84); g.stroke();
      for (const [x, y, a, b] of [[580, 447, 11, 12], [585, 485, 12, 13], [588, 520, 13, 14], [582, 555, 14, 16], [566, 585, 14, 19], [541, 603, 15, 19]] as const) { const [q] = at([[x, y]]); dust('rgba(96,122,196,.9)', 330, near(q![0], q![1], a * .72, b / a), 1.9); }
      for (const c of [[[600, 455], [611, 460], [606, 472]], [[612, 497], [630, 508], [615, 524], [608, 512]], [[608, 545], [624, 540], [638, 556], [622, 562]], [[594, 585], [612, 580], [625, 600], [605, 612]], [[580, 626], [598, 620], [616, 640], [600, 646], [586, 638]], [[628, 480], [638, 486], [645, 512], [636, 506]], [[632, 530], [648, 542], [640, 556]], [[628, 572], [638, 578], [634, 600]], [[560, 655], [574, 646], [588, 656], [566, 676]]] as P[][]) patch(gold, at(c), .6);
      { const [q] = at([[515, 634]]); spot('#b8371c', q![0], q![1], 14, 14); dust('rgba(96,122,196,.9)', 160, near(q![0] + 2, q![1] + 15, 8, .5), 1.9); }
    });
  }
  const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.flipY = false; return t;
}

// ---- the animal: a body with feelers and legs, and four sheets that carry the wings ------------------
/** part: 0 body, 1 front wing, 2 hind wing, 3 feeler, 4 leg. Lengths in units of the paper. */
function shape(): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], uv: number[] = [], ix: number[] = [];
  const put = (p: readonly number[], n: readonly number[], kind: number, side: number, u = 0, v = 0) => { pos.push(...p); nor.push(...n); part.push(kind, side); uv.push(u, v); return pos.length / 3 - 1; };
  // Body: z towards the head. Rows are middle z, height, radius.
  const rows = [[-172, -8, 2], [-160, -7, 9], [-120, -3, 14], [-80, 0, 17], [-40, 2, 18], [-22, 3, 14], [-4, 4, 25], [22, 5, 28], [44, 4, 23], [56, 3, 13], [66, 3, 17], [78, 2, 16], [88, 0, 4]] as const, n = 8;
  rows.forEach(([z, y, r], j) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); put([c * r, y + s * r, z], [c, s, 0], 0, j >= 10 ? 1 : 0); if (j && i < n) { const k = pos.length / 3 - 1, w = n + 1; ix.push(k - w, k, k + 1, k - w, k + 1, k - w + 1); } } });
  const thread = (points: readonly (readonly [number, number, number])[], r: readonly number[], kind: number, side: number) => { points.forEach((p, j) => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = Math.cos(a), s = Math.sin(a), R = r[j]!; put([p[0] + c * R, p[1] + s * R, p[2]], [c, s, 0], kind, side); } if (j) { const k = pos.length / 3 - 3; for (let i = 0; i < 3; i++) { const b = (i + 1) % 3; ix.push(k + i - 3, k + i, k + b, k + i - 3, k + b, k + b - 3); } } }); };
  for (const s of [-1, 1]) {
    thread([[s * 7, 8, 80], [s * 34, 26, 120], [s * 66, 36, 164], [s * 92, 38, 196], [s * 100, 38, 206], [s * 104, 37, 212]], [2.2, 1.7, 1.7, 2.6, 5, 2], 3, s);
    for (const [z, out, back] of [[34, 46, 26], [14, 58, -4], [-4, 54, -40]] as const) thread([[s * 14, -10, z], [s * out * .8, -6, z + back * .5], [s * out, -46, z + back]], [3, 2.4, 1.4], 4, s);
    for (const [kind, box] of [[2, HIND], [1, FORE]] as const) {
      const [l, b, r, t] = box as [number, number, number, number], nx = 7, ny = 4, first = pos.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = mix(l, r, i / nx), y = mix(b, t, j / ny); put([x, 0, y], [0, 1, 0], kind, s, (TILE.x + x * TILE.k) / (TILE.w * 4), ((kind === 1 ? TILE.fore : TILE.hind) - y * TILE.k) / (TILE.h * 2)); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = first + j * (nx + 1) + i; ix.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aPart', new T.Float32BufferAttribute(part, 2)); g.setAttribute('aUv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

const VERTEX = /* glsl */`
in vec2 aPart,aUv;in vec4 iAt,iTurn,iWing,iMore;
out vec3 vP,vN;out vec2 vUv;out vec3 vKind;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec3 p=position,n=normal;float k=aPart.x,s=aPart.y;
  if(k>.5&&k<2.5){
    // The sheet swings on its hinge. Its tip and its rear edge follow a little later.
    float a=(k<1.5?0.:iWing.y)*-1.+iWing.z*(k<1.5?-1.:-.35),c=cos(a),d=sin(a);vec2 q=vec2(c*p.x-d*p.z,d*p.x+c*p.z);
    float o=clamp(q.x/330.,0.,1.),th=iWing.x-iMore.x*(o*o*.55+max(0.,-q.y)/360.*.42)-(k<1.5?0.:iMore.x*.12);
    p=vec3(s*(6.+cos(th)*q.x),7.+sin(th)*q.x+(k<1.5?1.2:0.),q.y+16.);n=vec3(-s*sin(th),cos(th),0.);
  }else if(k>3.5)p=mix(vec3(p.x*.45,-14.+(p.y+10.)*.15,p.z*.6-20.),p,iMore.y);
  else if(k<.5&&p.z<-30.)p.y+=iMore.z*(p.z+30.)*.35;
  float m=iAt.w/360.;vP=iAt.xyz+spin(iTurn,p*m);vN=spin(iTurn,n);vUv=aUv+vec2(iWing.w*.25,0.);vKind=vec3(k,s,iWing.w);gl_Position=clip(vP);
}`;
const FRAGMENT = /* glsl */`
in vec3 vP,vN;in vec2 vUv;in vec3 vKind;uniform sampler2D uWings;
void main(){
  vec3 v=normalize(cameraPosition-vP),n=normalize(vN),alb,thin=vec3(0.);float rough=.62,alpha=1.;
  float sun=min(farShadow(vP),nearShadow(vP,.0010,ign(gl_FragCoord.xy)));
  if(vKind.x>.5&&vKind.x<2.5){
    float top=step(0.,dot(n,v));
    vec4 a=texture(uWings,vUv),b=texture(uWings,vUv+vec2(0.,.5));alpha=clamp((a.a-.5)/max(fwidth(a.a),.004)+.5,0.,1.);if(alpha<.05)discard;
    vec3 A=a.rgb/max(a.a,.2),B=b.rgb/max(b.a,.2);alb=mix(B,A,top)*.86;thin=A*B*.62;if(top<.5)n=-n;
  }else{
    int s=int(vKind.z+.5);alb=s==0?vec3(.20,.195,.17):s==1?vec3(.30,.24,.07):s==2?vec3(.07,.045,.035):mix(vec3(.022,.017,.014),vec3(.62,.50,.20),smoothstep(.10,.45,abs(n.y+.25)*step(.0,.6-abs(n.y))));
    alb*=.75+.5*texture(uNoise,vP.xz*30.).a;if(vKind.x>2.5)alb=vec3(.035,.028,.022);thin=alb*.35;rough=.85;if(dot(n,v)<0.)n=-n;
  }
  vec3 c=shade(alb,n,vP,rough,.03,1.,sun,thin);outColor=vec4(air(c,vP),alpha);
}`;
const CUT = 'in vec3 vP,vN;in vec2 vUv;in vec3 vKind;uniform sampler2D uWings;void cut(){if(vKind.x>.5&&vKind.x<2.5&&texture(uWings,vUv).a<.5)discard;}';

/** size: metres from hinge to wing tip. beat: strokes a second. pace: metres a second. */
const KINDS = [
  { size: .0265, beat: 10.5, pace: 1.55, shut: 1.50, glide: .05, share: 7 }, { size: .0265, beat: 11.5, pace: 1.9, shut: 1.52, glide: .04, share: 3 },
  { size: .0172, beat: 14, pace: 1.5, shut: 1.0, glide: .10, share: 3 }, { size: .0430, beat: 7, pace: 1.8, shut: .46, glide: .34, share: 3 },
] as const;
interface Fly {
  kind: number; size: number; at: T.Vector3; v: T.Vector3; push: T.Vector3; turn: T.Quaternion; yaw: number; pitch: number; roll: number; phase: number; wing: number; late: number; fast: number; sit: number;
  state: 'fly' | 'land' | 'rest'; until: number; jerk: number; glide: number; flower: number; goal: T.Vector3; high: number; mate: number; seed: number;
}
const A = new T.Vector3(), B = new T.Vector3(), W = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion();
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Butterflies {
  readonly mesh: T.Mesh; readonly list: Fly[] = [];
  private readonly at: T.InstancedBufferAttribute; private readonly turn: T.InstancedBufferAttribute; private readonly wing: T.InstancedBufferAttribute; private readonly more: T.InstancedBufferAttribute;
  private readonly rnd = random(77123); private readonly trail: T.Vector3[] = []; private trailAt = 0;
  constructor(private readonly land: Land, private readonly noise: Noise, private readonly flowers: Flowers, shadows: Shadows, dog: T.Vector3, calm: boolean) {
    KINDS.forEach((k, kind) => { for (let i = 0; i < (calm ? Math.ceil(k.share / 2) : k.share); i++) this.list.push({ kind, size: k.size * (.92 + .16 * this.rnd()), at: new T.Vector3(), v: new T.Vector3(), push: new T.Vector3(), turn: new T.Quaternion(), yaw: this.rnd() * TAU, pitch: 0, roll: 0, phase: this.rnd() * TAU, wing: 1, late: 0, fast: 1, sit: 0, state: 'fly', until: 0, jerk: 0, glide: 0, flower: -1, goal: new T.Vector3(), high: .5, mate: -1, seed: this.rnd() }); });
    const n = this.list.length, g = new T.InstancedBufferGeometry(), s = shape(); g.index = s.index; for (const name of ['position', 'normal', 'aPart', 'aUv']) g.setAttribute(name, s.getAttribute(name));
    const own = (name: string) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = own('iAt'); this.turn = own('iTurn'); this.wing = own('iWing'); this.more = own('iMore'); g.instanceCount = n;
    const uniforms = { uWings: { value: wingTexture() } }; this.mesh = new T.Mesh(g, matter({ name: 'butterfly', side: T.DoubleSide, vertex: VERTEX, fragment: FRAGMENT, uniforms, coverage: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.layers.enable(MIRROR);
    shadows.add(this.mesh, caster('butterfly', VERTEX, CUT, uniforms), true, false);
    // Half of them already sit when the picture opens.
    this.list.forEach((f, i) => { this.choose(f, dog, dog); if (i % 2 && f.flower >= 0) { flowers.tip(f.flower, f.at); f.state = 'rest'; f.sit = 1; f.until = 2 + 8 * this.rnd(); } else { f.at.copy(f.goal); f.at.y += .15 + .5 * this.rnd(); f.until = 2 + 4 * this.rnd(); } });
    this.write();
  }

  /** Pick the next flower: near the dog, but not under its feet, and not where it has just walked. */
  private choose(f: Fly, dog: T.Vector3, from: T.Vector3, eye?: T.Vector3): void {
    const F = this.flowers, r = this.rnd; f.flower = -1; f.mate = -1; let best = 1e9;
    for (let i = 0; i < 160; i++) {
      const k = Math.floor(r() * F.count), x = F.x(k), z = F.z(k), d = Math.hypot(x - dog.x, z - dog.z); if (d < 1.1 || d > 11) continue;
      const side = eye ? Math.abs(turnTo(Math.atan2(dog.x - eye.x, dog.z - eye.z), Math.atan2(x - eye.x, z - eye.z))) : 0, cost = Math.abs(d - 2.8) * .5 + Math.hypot(x - from.x, z - from.z) * .22 + r() * 2.2 + Math.max(0, side - .45) * 2.4; if (cost < best && !this.trail.some(p => Math.hypot(p.x - x, p.z - z) < .28)) { best = cost; f.flower = k; }
    }
    if (f.flower >= 0) F.tip(f.flower, f.goal); else { const a = r() * TAU, l = 2 + 4 * r(); f.goal.set(dog.x + Math.cos(a) * l, 0, dog.z + Math.sin(a) * l); f.goal.y = Math.max(this.land.height(f.goal.x, f.goal.z), -9) + .5; }
    f.high = .22 + .75 * r() ** 1.6; f.until = 6 + 8 * r(); f.state = 'fly';
  }

  update(dt: number, dog: T.Vector3, dogSpeed: number, eye: T.Vector3): void {
    const r = this.rnd, F = this.flowers; if ((this.trailAt -= dt) < 0) { this.trailAt = .3; this.trail.push(dog.clone()); if (this.trail.length > 90) this.trail.shift(); }
    this.list.forEach((f, i) => {
      const K = KINDS[f.kind]!, away = Math.hypot(f.at.x - dog.x, f.at.z - dog.z); f.until -= dt; let hold = 0;
      if (f.state === 'rest') {
        F.tip(f.flower, A); f.at.lerp(A, 1 - Math.exp(-dt * 30)); f.v.set(0, 0, 0); f.sit = Math.min(1, f.sit + dt * 5); hold = 1;
        if (f.until < 0 || away < .42 + dogSpeed * .32) { this.choose(f, dog, f.at, eye); f.v.set((r() - .5) * .8, 1.1, (r() - .5) * .8); if (away < 1.4) f.v.add(B.subVectors(f.at, dog).setY(0).normalize().multiplyScalar(.9)); f.high += .25; }
      } else {
        // Far away and out of sight: come back from the side.
        if (away > 15) { const a = Math.atan2(dog.x - eye.x, dog.z - eye.z) + (r() > .5 ? 1 : -1) * (.75 + .5 * r()), l = 5.5 + 3 * r(); f.at.set(dog.x + Math.sin(a) * l, 0, dog.z + Math.cos(a) * l); f.at.y = this.land.height(f.at.x, f.at.z) + .6; this.choose(f, dog, f.at, eye); }
        if (f.flower >= 0) F.tip(f.flower, f.goal);
        const mate = f.mate >= 0 ? this.list[f.mate]! : null; if (mate) { const a = f.phase * .11 + i; f.goal.set(mate.at.x + Math.cos(a) * .12, mate.at.y + .05 * Math.sin(a * 1.7), mate.at.z + Math.sin(a) * .12); }
        A.subVectors(f.goal, f.at); const flat = Math.hypot(A.x, A.z), ground = Math.max(this.land.height(f.at.x, f.at.z), env.uPond.value.z), close = f.flower >= 0 && f.until < 2.6;
        if (f.state === 'fly' && close && flat < .55) f.state = 'land';
        const landing = f.state === 'land'; f.sit = landing && A.length() < .09 ? Math.min(1, f.sit + dt * 6) : Math.max(0, f.sit - dt * 7);
        // Where it wants to go: over the flowers in curves, then down on one of them.
        const speed = K.pace * (landing ? clamp(A.length() * 3.2, .10, .75) : mate ? 1.15 : .62 + .38 * Math.sin(f.phase * .043 + f.seed * 9)); B.copy(A); if (!landing && !mate) { B.y = 0; const c = Math.sin(env.uTime.value * .9 + f.seed * 50) * .9, x = B.x, z = B.z; B.x = x * Math.cos(c) - z * Math.sin(c); B.z = x * Math.sin(c) + z * Math.cos(c); }
        if (B.lengthSq() > 1e-8) B.normalize(); B.multiplyScalar(speed); if (!landing && !mate) B.y = (ground + f.high + .16 * Math.sin(env.uTime.value * 1.3 + f.seed * 30) - f.at.y) * 2.2;
        // Nothing about the flight is straight: every few strokes it is thrown to a new side.
        if ((f.jerk -= dt) < 0) { f.jerk = .07 + .20 * r(); const j = landing ? 1.1 * Math.min(1, A.length() * 4) : 8.5; f.push.set((r() - .5) * j, (r() - .42) * j * 1.25, (r() - .5) * j); if (!landing && r() < K.glide) f.glide = .18 + .42 * r(); }
        windOn(this.noise, f.at.x, f.at.z, W); B.addScaledVector(W, landing ? .02 : .16);
        if (away < .75 && f.at.y < dog.y + .6) { const k = (.75 - away) * 5; B.x += (f.at.x - dog.x) / Math.max(away, .05) * k; B.z += (f.at.z - dog.z) / Math.max(away, .05) * k; B.y += k * .5; if (landing) this.choose(f, dog, f.at, eye); }
        f.v.lerp(B, 1 - Math.exp(-dt * (landing ? 9 : 4.2))).addScaledVector(f.push, dt); f.at.addScaledVector(f.v, dt); f.at.y = Math.max(f.at.y, ground + .03);
        if (landing && A.length() < .011) { f.state = 'rest'; f.until = 2 + 6 * r(); f.mate = -1; }
        if (f.until < -4) { if (r() < .4 && f.kind !== 3) { const k = this.list.findIndex((o, j) => j !== i && o.kind === f.kind && o.state === 'fly' && o.at.distanceTo(f.at) < 2.2); this.choose(f, dog, f.at, eye); if (k >= 0) { f.mate = k; f.flower = -1; } } else this.choose(f, dog, f.at, eye); }
      }
      // ---- wings ------------------------------------------------------------------------------------
      f.fast += ((hold ? 0 : 1) - f.fast) * (1 - Math.exp(-dt * 7)); f.glide -= dt; const gliding = f.glide > 0 && !hold ? 1 : 0, before = f.wing;
      if (!hold && !gliding) f.phase += dt * K.beat * TAU * (.86 + .3 * f.seed + (f.v.y > .3 ? .16 : 0));
      // At rest they close, and now and then open slowly to the sun.
      const bask = f.kind === 3 ? .5 + .5 * Math.sin(env.uTime.value * .8 + f.seed * 20) : smooth(.35, 1, Math.sin(env.uTime.value * (.5 + f.seed * .4) + f.seed * 40)), still = f.kind === 3 ? mix(.30, .75, bask) : mix(K.shut, K.shut * .42, bask), beat = gliding ? .32 : .36 + 1.08 * Math.sin(f.phase) + .12 * Math.sin(2 * f.phase + .8);
      f.wing = mix(gliding ? before + (beat - before) * (1 - Math.exp(-dt * 22)) : beat, still, 1 - f.fast); f.late += ((f.wing - before) / Math.max(dt, 1e-3) * .013 - f.late) * (1 - Math.exp(-dt * 45));
      // ---- body -------------------------------------------------------------------------------------
      const v = Math.hypot(f.v.x, f.v.z); if (!hold && v > .12) { const miss = turnTo(f.yaw, Math.atan2(f.v.x, f.v.z)); f.yaw += miss * (1 - Math.exp(-dt * 8)); f.roll += (clamp(-miss * .8, -.7, .7) - f.roll) * (1 - Math.exp(-dt * 8)); } else f.roll *= Math.exp(-dt * 5);
      f.pitch += ((hold ? .32 + .3 * (f.seed - .5) : clamp(.30 + f.v.y * .22, -.2, .9)) - f.pitch) * (1 - Math.exp(-dt * 7)); Q.setFromEuler(E.set(-f.pitch + (hold ? 0 : .10 * Math.cos(f.phase)), f.yaw, f.roll, 'YXZ')); f.turn.copy(Q);
    });
    this.write();
  }

  /** The one that the dog would notice: close, moving, and not behind it. */
  notice(dog: T.Vector3, yaw: number, out: T.Vector3): boolean {
    let best = 3.2, found = false; for (const f of this.list) { if (f.state === 'rest') continue; const d = f.at.distanceTo(dog), a = Math.abs(turnTo(yaw, Math.atan2(f.at.x - dog.x, f.at.z - dog.z))); if (d > .3 && a < 1.5 && d + a * .8 < best) { best = d + a * .8; out.copy(f.at); found = true; } } return found;
  }

  private write(): void {
    this.list.forEach((f, i) => {
      // A stroke down lifts the body, a stroke up lets it sink. On a flower the feet touch.
      const up = f.state === 'rest' ? f.size * .115 : f.size * (.115 - .34 * Math.sin(f.phase - .5) * f.fast); this.at.setXYZW(i, f.at.x, f.at.y + up, f.at.z, f.size); this.turn.setXYZW(i, f.turn.x, f.turn.y, f.turn.z, f.turn.w);
      this.wing.setXYZW(i, f.wing, 0, mix(.0, .42, 1 - f.fast) * (f.kind === 3 ? .35 : 1), f.kind); this.more.setXYZW(i, clamp(f.late, -.8, .8), f.sit, f.fast * .5, 0);
    });
    this.at.needsUpdate = this.turn.needsUpdate = this.wing.needsUpdate = this.more.needsUpdate = true;
  }
}

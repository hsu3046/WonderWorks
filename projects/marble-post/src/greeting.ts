// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The red sheep and its postage are printed directly on the same 8:5 stock
// as the other cards. All dimensions below use a 1024 × 640 design grid.
import { tau, type Ctx } from './kit.ts';

const ink = '#143640',
  pine = '#176051',
  dark = '#0c4644',
  chalk = '#fff7d8',
  gold = '#d3912e';
const sun = '#f4ba50',
  honey = '#ffdb77',
  scarlet = '#d53923',
  crimson = '#a62420',
  rust = '#81241a';

function fill(c: Ctx, color: string, d: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
function stroke(c: Ctx, color: string, size: number, d: string) {
  c.strokeStyle = color;
  c.lineWidth = size;
  c.stroke(new Path2D(d));
}
function oval(c: Ctx, color: string, x: number, y: number, rx: number, ry = rx, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, tau);
  c.fill();
}
function star(c: Ctx, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r * 0.77, r);
  fill(c, color, 'M0 -1 Q.09 -.13 1 0 Q.09 .13 0 1 Q-.09 .13 -1 0 Q-.09 -.13 0 -1');
  c.restore();
}
function blossom(c: Ctx, x: number, y: number, r: number, color: string, turn: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(r / 24, r / 24);
  for (let i = 0; i < 5; i++) {
    oval(c, color, 0, -13, 11.6, 12);
    c.rotate(tau / 5);
  }
  for (let i = 0; i < 10; i++) {
    stroke(c, gold, 1.4, 'M0 0V-10');
    oval(c, honey, 0, -10, 1.85);
    c.rotate(tau / 10);
  }
  oval(c, gold, 0, 0, 4.9);
  c.restore();
}
function sprig(c: Ctx, x: number, y: number, scale: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  stroke(c, dark, 3, 'M0 0Q31 -16 58 -13');
  for (const [px, py, a] of [
    [8, -4, -1.53],
    [24, -9, -1],
    [31, -10, 0.5],
    [48, -13, -0.31],
  ]) {
    c.save();
    c.translate(px, py);
    c.rotate(a);
    fill(c, pine, 'M0 0Q12 -17 34 -1Q16 11 0 0Z');
    stroke(c, '#86a75b', 1.2, 'M3 0Q15 -2 26 -1');
    c.restore();
  }
  c.restore();
}

function horn(c: Ctx) {
  // One print block reflected for the two ridged, curled horns.
  c.save();
  c.translate(111, -28);
  oval(c, rust, 1, 5, 55, 57);
  oval(c, '#b96725', 0, 0, 54, 54);
  fill(
    c,
    honey,
    'M-51 14 C-67 -26 -33 -63 6 -56 C50 -49 70 -4 43 31 C25 55 -13 55 -28 30 C-42 6 -29 -20 -6 -22 C18 -24 29 -1 16 13 Q11 18 5 16 C14 4 4 -6 -5 -1 C-20 7 -7 31 14 24 C39 16 33 -22 5 -29 C-18 -35 -43 -15 -39 14 Z',
  );
  stroke(c, '#ffeaa0', 3.2, 'M-43 -29 Q-20 -64 19 -46 M32 -38 Q46 -25 47 -12');
  stroke(
    c,
    '#c78930',
    3.4,
    'M-30 -47 L-22 -35 M-6 -55 L-5 -36 M18 -50 L12 -32 M37 -36 L25 -22 M51 -15 L34 -9 M51 6 L35 4 M43 26 L31 17 M28 39 L22 28 M9 46 L8 31 M-12 41 L-7 29 M-26 28 L-15 23',
  );
  c.restore();
}

function sheep(c: Ctx) {
  // Fleece and little silk scarf behind the envelope.
  c.save();
  c.translate(270, 267);
  fill(
    c,
    crimson,
    'M-101 47 Q-138 40 -140 81 Q-176 85 -166 123 Q-191 156 -145 170 Q-138 201 -88 196 Q-31 233 17 220 Q59 223 90 199 Q132 208 141 175 Q181 166 160 133 Q171 100 135 88 Q136 47 95 49Z',
  );
  fill(
    c,
    scarlet,
    'M-119 65 Q-144 60 -142 99 Q-178 116 -149 143 Q-161 172 -118 170 Q-82 208 -42 176 L97 191 Q144 190 133 146 Q176 129 135 94 Q127 51 97 68Z',
  );
  fill(c, dark, 'M-98 70 Q-146 93 -183 80 L-168 100 L-191 116 Q-149 130 -89 94Z');
  stroke(c, gold, 5, 'M-159 89L-161 115 M-146 90L-145 114');
  fill(c, pine, 'M-106 50 Q-133 66 -100 93 Q-16 129 90 95 Q132 72 100 50Z');
  stroke(c, honey, 4, 'M-103 76 Q-20 114 100 77');
  // The head tilts independently of the letter in its hooves.
  c.save();
  c.rotate(-0.094);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    fill(c, crimson, 'M95 -23 Q142 -29 182 3 Q154 54 108 17Z');
    fill(c, '#ef8b69', 'M115 0 Q153 -5 170 8 Q140 29 115 0Z');
    c.restore();
  }
  fill(
    c,
    crimson,
    'M-117 -98 C-146 -106 -163 -72 -139 -49 Q-161 -15 -127 10 Q-144 51 -99 60 Q-91 92 -48 81 Q-39 101 -8 93 Q24 105 47 82 Q91 100 108 56 Q145 53 128 12 Q164 -5 139 -42 Q161 -88 116 -97Z',
  );
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    horn(c);
    c.restore();
  }
  // A pear-shaped face and a soft two-colour muzzle.
  fill(c, '#ffca8a', 'M-86 -50 C-95 28 -61 93 0 95 C73 94 86 36 87 -49Z');
  fill(c, chalk, 'M-86 -64 C-91 21 -55 85 1 85 C59 85 86 29 87 -64Z');
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    oval(c, '#f89472', 53, 27, 14, 8, -0.18);
    oval(c, ink, 38, 6, 10, 13);
    oval(c, chalk, 38 - side * 3, 1.4, 3);
    oval(c, '#ffcd84', 38 + side * 3, 12, 1.45);
    stroke(c, ink, 3.3, 'M30 -17 Q35 -20 42 -18');
    c.restore();
  }
  fill(c, ink, 'M-11 22 Q-14 16 0 17 Q14 16 11 22 L4 29 Q0 33 -4 29Z');
  stroke(c, ink, 3.8, 'M0 27 L0 34 C-1 42 -14 48 -19 37 M0 34 C1 42 14 48 19 37');
  // Red wool with deliberately unequal scallops and hand-cut curls.
  fill(
    c,
    crimson,
    'M-108 -106 Q-126 -85 -110 -60 Q-118 -29 -88 -26 Q-65 -13 -47 -33 Q-29 -8 -3 -29 Q19 -9 42 -31 Q72 -12 88 -34 Q126 -33 110 -68 Q130 -94 98 -112Z',
  );
  fill(
    c,
    scarlet,
    'M-100 -69 C-130 -72 -132 -117 -94 -122 Q-94 -156 -48 -149 C-36 -177 -1 -178 15 -161 C51 -178 77 -158 79 -140 Q115 -143 113 -114 C148 -98 129 -65 106 -64 Q124 -29 84 -35 Q65 -14 43 -40 Q23 -12 -2 -38 Q-28 -15 -47 -42 Q-78 -15 -91 -42 Q-122 -40 -100 -69Z',
  );
  stroke(
    c,
    '#f97540',
    5,
    'M-106 -92 C-88 -129 -49 -108 -61 -85 C-69 -73 -84 -80 -80 -90 M-47 -127 Q-34 -152 -7 -144 M18 -128 C47 -151 72 -119 56 -104 Q44 -95 38 -108 M75 -92 Q97 -112 111 -94',
  );
  stroke(c, crimson, 4, 'M-44 -73 C-30 -91 0 -80 -7 -62 Q-13 -51 -24 -60 M27 -68 Q44 -83 62 -62');
  c.restore();

  // Clasped envelope with a folded flap and a red seal.
  c.save();
  c.translate(-3, 154);
  c.rotate(0.079);
  c.fillStyle = rust;
  c.fillRect(-90, -40, 180, 104);
  c.fillStyle = '#ffe9af';
  c.fillRect(-89, -45, 178, 104);
  fill(c, chalk, 'M-89 59 L0 -1 L89 59Z');
  stroke(c, '#bf8244', 2.5, 'M-87 57L-24 12 M87 57L24 12');
  fill(c, chalk, 'M-89 -45H89L0 16Z');
  stroke(c, '#bf8244', 3, 'M-89 -42L0 16L89 -42');
  fill(c, scarlet, 'M0 31 C-47 -1 -10 -13 0 1 C10 -13 47 -1 0 31');
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    fill(c, ink, 'M110 -17 Q128 -4 110 24 Q83 33 67 5 L83 4 L70 -4 Q73 -18 90 -19Z');
    c.restore();
  }
  c.restore();
  c.restore();
}

export function redSheep(c: Ctx) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  oval(c, gold, 270, 287, 211);
  oval(c, chalk, 270, 287, 208);
  oval(c, sun, 270, 287, 202);
  // A radiating sunrise and plum blossom sprigs frame the red silhouette.
  c.save();
  c.translate(270, 271);
  c.beginPath();
  c.arc(0, 16, 202, 0, tau);
  c.clip();
  for (let i = 0; i < 38; i++) {
    c.rotate(tau / 38);
    fill(c, '#facb68', 'M0 0 L-6 -225 L11 -225Z');
  }
  c.restore();
  sheep(c);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(270, 0);
    c.scale(side, 1);
    sprig(c, 153, 422, 0.88, -1.08);
    sprig(c, 153, 414, 0.85, 0.14);
    sprig(c, 110, 463, 0.77, 0.4);
    blossom(c, 149, 430, 29, side === 1 ? scarlet : crimson, side * 0.3);
    blossom(c, 180, 387, 17, chalk, 0.48);
    blossom(c, 113, 469, 15, crimson, 0.32);
    c.restore();
  }
  star(c, 100, 128, 20, gold);
  star(c, 412, 161, 12, chalk);
  star(c, 129, 170, 11, chalk);
  star(c, 63, 185, 10, scarlet);
  star(c, 442, 106, 12, scarlet);
  star(c, 485, 139, 8, gold);
  c.restore();
}

// One quiet intaglio landscape stamp carries the denomination. The sheep
// on the left is the only character on the front of this card.
export function mountainStamp(c: Ctx, x: number, y: number, size: number) {
  const sage = '#467063',
    sky = '#8eab8b';
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(0.092);
  c.fillStyle = '#c9bea1';
  c.fillRect(-45, -48, 94, 106);
  c.fillStyle = '#fffae3';
  c.fillRect(-47, -54, 94, 108);
  for (const side of [-1, 1]) {
    for (let y = -48; y <= 48; y += 8) oval(c, '#fffae3', side * 47, y, 3);
    for (let x = -42; x <= 42; x += 8) oval(c, '#fffae3', x, side * 54, 3);
  }
  c.fillStyle = sage;
  c.fillRect(-41, -48, 82, 96);
  c.fillStyle = sky;
  c.fillRect(-37, -44, 74, 88);
  oval(c, '#ffe59c', 18, -24, 10);
  for (let i = 0; i < 5; i++) stroke(c, '#dce4bd', 1.1, 'M-37 ' + (i * 4 - 38) + 'h' + (34 + 7 * Math.cos(i * 3)));
  fill(c, sage, 'M-38 4Q-14 -6 -4 -25 L3 -25Q12 -10 38 1V45H-38Z');
  fill(c, chalk, 'M-17 -10 L-4 -25H3L17 -10L7 -14L6 -10L-1 -17L-10 -9L-7 -15Z');
  fill(c, '#275348', 'M-38 7L-23 1L-4 11L19 4L38 10V45H-38Z');
  // US one-ounce letter price on 26 Dec 2026, printed on a fictional stamp.
  // https://www.usps.com/ship/first-class-mail.htm
  c.font = 'bold 34px Georgia,serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = chalk;
  c.fillText('82¢', 0, 27, 67);
  c.restore();
}

// Draw the four figures as display lettering so the year has the same
// proportions on a phone, on a print and in the 4K close-up.
const two =
  'M0 122 C7 89 61 74 61 32 C61 -2 17 2 16 22 C39 22 37 53 17 53 C-8 53 -6 -1 46 -1 C74 -1 91 11 91 34 C91 69 44 75 21 102 C44 96 77 113 86 87 L93 89 L86 128 C64 133 24 116 5 131Z';
const zero =
  'M50 -2 C83 -2 99 28 99 65 C99 102 82 132 50 132 C18 132 1 102 1 65 C1 29 17 -2 50 -2Z M50 7 C33 7 31 32 31 65 C31 99 35 123 50 123 C66 123 69 99 69 65 C69 32 66 7 50 7Z';
const seven = 'M5 0 Q48 6 93 0 L96 7 C76 42 55 73 55 121 Q49 137 26 129 C25 93 50 65 76 27 C52 31 17 13 7 45 L0 44Z';
export function printYear(c: Ctx) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  mountainStamp(c, 925, 98, 0.84);
  star(c, 552, 116, 17, gold);
  star(c, 605, 93, 9, scarlet);
  star(c, 952, 198, 14, gold);
  star(c, 924, 165, 7, gold);
  // Optically center the actual ink, including the slant of the capitals.
  const italic = (label: string, x: number, y: number, width: number, px: number) => {
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = 'italic bold ' + px + 'px Georgia, "Times New Roman", serif';
    const m = c.measureText(label);
    c.translate(x, y);
    c.scale(width / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), 1);
    c.fillStyle = ink;
    c.fillText(
      label,
      (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    );
    c.restore();
  };
  italic('Happy', 728, 164, 258, 93);
  italic('New Year', 743, 261, 403, 96);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(728, 178);
    c.scale(side, 1);
    stroke(c, gold, 3.4, 'M147 10Q162 2 181 1M148 20Q164 19 172 23');
    c.restore();
  }
  c.save();
  c.translate(538, 342);
  c.scale(1.015, 1.08);
  const year = new Path2D();
  for (const [d, x] of [
    [two, 0],
    [zero, 101],
    [two, 211],
    [seven, 314],
  ] as const)
    year.addPath(new Path2D(d), new DOMMatrix().translate(x, 0));
  c.save();
  c.translate(3.2, 4.2);
  c.fillStyle = gold;
  c.fill(year, 'evenodd');
  c.restore();
  c.lineWidth = 4;
  c.strokeStyle = chalk;
  c.stroke(year);
  c.fillStyle = '#c52d1e';
  c.fill(year, 'evenodd');
  star(c, 151, 65, 18, gold);
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.translate(745, 545);
    c.scale(side, 1);
    stroke(c, gold, 2.3, 'M77 0H178');
    oval(c, gold, 184, 0, 3.8);
    sprig(c, 17, 5, 0.61, 0.14);
    c.restore();
  }
  blossom(c, 745, 545, 19, scarlet, 0.2);
  c.restore();
}

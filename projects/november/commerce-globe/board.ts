// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A street board: seven plies pressed over a mould, grip tape, a printed
// underside that has seen a few rails, cast trucks and urethane wheels.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { point, random, tex } from '../shared/studio';
import { axleZ, deckBottom, deckThickness as thickness } from './footing';
import { wheelRadius } from './physics';
import { parkSky, reliefMap } from './finish';

const halfLength = 0.53,
  halfBreadth = 0.152,
  shoulder = halfLength - 0.165,
  roundness = 2 / 2.35;
const track = 0.121;

const ease = (v: number) => {
  const t = T.MathUtils.clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
/** The mould: concave across the board, and a kick at either end. */
function pressed(x: number, z: number) {
  const along = Math.abs(z);
  const hollow = 0.0105 * ease((Math.abs(x) / halfBreadth - 0.3) / 0.7) * (1 - 0.65 * ease((along - 0.31) / 0.16));
  const past = Math.max(0, along - 0.35),
    bend = 0.065;
  return hollow + 0.39 * (past < bend ? (past * past) / (2 * bend) : past - bend / 2);
}

/** Points down one side of the outline, from tail to nose. */
function outline() {
  const side: { x: number; z: number }[] = [];
  const turns = 14,
    runs = 26;
  const arc = (i: number) => {
    const a = (i / turns) * (Math.PI / 2);
    return {
      x: halfBreadth * 0.985 * Math.cos(a) ** roundness,
      z: shoulder + (halfLength - shoulder) * Math.sin(a) ** roundness,
    };
  };
  for (let i = turns; i > 0; i--) {
    const { x, z } = arc(i);
    side.push({ x: i === turns ? 0 : x, z: -z });
  }
  for (let i = 0; i <= runs; i++) {
    const z = -shoulder + (2 * shoulder * i) / runs;
    side.push({ x: halfBreadth * (1 - 0.015 * ease(Math.abs(z) / shoulder)), z });
  }
  for (let i = 1; i <= turns; i++) {
    const { x, z } = arc(i);
    side.push({ x: i === turns ? 0 : x, z });
  }
  return side;
}

function deckGeometry() {
  const side = outline();
  const n = side.length;
  // Outward direction at each point of the outline.
  const out = side.map((_, i) => {
    if (i === 0) return { x: 0, z: -1 };
    if (i === n - 1) return { x: 0, z: 1 };
    const a = side[i - 1]!,
      b = side[i + 1]!;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      d = Math.hypot(dx, dz);
    return { x: dz / d, z: -dx / d };
  });
  const inset = 0.0036;
  function face(top: boolean) {
    const across = 14;
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    for (let i = 0; i < n; i++) {
      const edge = Math.max(0, side[i]!.x - inset * out[i]!.x),
        z = side[i]!.z - inset * out[i]!.z;
      for (let j = 0; j <= across; j++) {
        const x = edge * ((2 * j) / across - 1);
        position.push(x, deckBottom + pressed(x, z) + (top ? thickness : 0), z);
        uv.push(0.5 + (top ? -1 : 1) * (x / (2 * halfBreadth)), 0.5 + z / (2 * halfLength));
        if (i && j) {
          const a = (i - 1) * (across + 1) + j - 1,
            b = a + 1,
            c = a + across + 1,
            d = c + 1;
          if (top) index.push(a, c, b, b, c, d);
          else index.push(a, b, c, b, d, c);
        }
      }
    }
    return build(position, uv, index);
  }
  function rim() {
    // Router bits leave both edges round, so light runs along the plies.
    const profile = [
      [-inset, thickness],
      [-0.0011, thickness - 0.0009],
      [0, thickness - 0.0036],
      [0, 0.0036],
      [-0.0011, 0.0009],
      [-inset, 0],
    ] as const;
    const ring = [
      ...side.map((p, i) => ({ ...p, nx: out[i]!.x, nz: out[i]!.z })),
      ...side
        .map((p, i) => ({ x: -p.x, z: p.z, nx: -out[i]!.x, nz: out[i]!.z }))
        .reverse()
        .slice(1),
    ];
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    let run = 0;
    const m = profile.length;
    ring.forEach((p, i) => {
      if (i) run += Math.hypot(p.x - ring[i - 1]!.x, p.z - ring[i - 1]!.z);
      const lift = deckBottom + pressed(p.x, p.z);
      profile.forEach(([d, y], j) => {
        position.push(p.x + p.nx * d, lift + y, p.z + p.nz * d);
        uv.push(run * 2.2, y / thickness);
        if (i && j) {
          const a = (i - 1) * m + j - 1,
            c = a + m;
          index.push(a, c, a + 1, a + 1, c, c + 1);
        }
      });
    });
    return build(position, uv, index);
  }
  return { grip: face(true), print: face(false), plies: rim() };
}
function build(position: number[], uv: number[], index: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const plain = (texture: T.Texture) => {
  texture.colorSpace = T.NoColorSpace;
  return texture;
};

function gripTape() {
  const rng = random(8812);
  const w = 384,
    h = 1344;
  const map = tex(w, h, (c) => {
    c.fillStyle = '#232428';
    c.fillRect(0, 0, w, h);
    const grit = c.getImageData(0, 0, w, h);
    for (let i = 0; i < grit.data.length; i += 4) {
      const v = (rng() - 0.5) * 26 + (rng() < 0.012 ? 60 : 0);
      for (let k = 0; k < 3; k++) grit.data[i + k] = grit.data[i + k]! + v;
    }
    c.putImageData(grit, 0, 0);
    // Shoes leave chalky dust where they stand, and polish the grit away.
    const at = (z: number) => h * (0.5 - z / (2 * halfLength));
    for (const [z, spread, count] of [
      [0.29, 0.05, 90],
      [-0.29, 0.05, 90],
      [-0.44, 0.035, 60],
      [0.38, 0.04, 45],
      [0, 0.16, 26],
    ] as const)
      for (let i = 0; i < count; i++) {
        const x = w * (0.5 + (rng() + rng() - 1) * 0.42),
          y = at(z + (rng() + rng() - 1) * spread * 1.6);
        c.save();
        c.translate(x, y);
        c.rotate((rng() - 0.5) * 1.1);
        const r = 10 + rng() * 34;
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        const tone = rng() < 0.7 ? '184,170,152' : '120,122,130';
        g.addColorStop(0, `rgba(${tone},${0.05 + rng() * 0.08})`);
        g.addColorStop(1, `rgba(${tone},0)`);
        c.fillStyle = g;
        c.scale(1.9, 0.55);
        c.fillRect(-r, -r, 2 * r, 2 * r);
        c.restore();
      }
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = `rgba(196,186,170,${0.04 + rng() * 0.12})`;
      c.lineWidth = 0.6 + rng() * 1.6;
      const x = rng() * w,
        y = rng() * h,
        d = 12 + rng() * 60;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + d * 0.5, y + (rng() - 0.5) * 22, x + d, y + (rng() - 0.5) * 36);
      c.stroke();
    }
    // The tape went on in two pieces. The gap shows the stained top ply.
    c.save();
    c.translate(w / 2, at(0.185));
    c.rotate(-0.13);
    c.fillStyle = '#c4502f';
    c.fillRect(-w, -4, 2 * w, 8);
    c.fillStyle = '#7b2a17';
    c.fillRect(-w, -5, 2 * w, 1.6);
    c.restore();
  });
  map.anisotropy = 8;
  const grit = reliefMap(256, 41, (rand) => rand() ** 2.2, 1.9);
  grit.repeat.set(3, 10.5);
  grit.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, normalMap: grit, roughness: 0.86, envMap: parkSky(), envMapIntensity: 0.5 });
}

const ink = {
  night: '#17265c',
  coral: '#f0603f',
  peach: '#ffb27a',
  sun: '#ffd166',
  cream: '#fff1d4',
  teal: '#1f9a98',
  mint: '#8edcc8',
};
/** The underside: an evening over the bay, drawn for this board. */
function paintBay(c: CanvasRenderingContext2D, w: number, h: number) {
  const sky = c.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, ink.night);
  sky.addColorStop(0.4, '#7a3a78');
  sky.addColorStop(0.72, ink.coral);
  sky.addColorStop(1, ink.peach);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const rng = random(77);
  c.fillStyle = ink.cream;
  for (let i = 0; i < 46; i++) {
    c.globalAlpha = 0.35 + rng() * 0.6;
    c.beginPath();
    c.arc(rng() * w, rng() * h * 0.24, 0.8 + rng() * 2.2, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  // Half the sun is above the water. Its lower bands thin out into the haze.
  const cx = w * 0.5,
    cy = h * 0.47,
    r = w * 0.43;
  c.fillStyle = ink.coral;
  c.globalAlpha = 0.35;
  for (const grow of [1.32, 1.17]) {
    c.beginPath();
    c.arc(cx, cy, r * grow, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  c.save();
  c.beginPath();
  for (let i = 0, y = -r; y < r; i++) {
    const band = i === 0 ? r * 0.98 : r * (0.15 - 0.012 * i),
      gap = r * (0.028 + 0.012 * i);
    c.rect(cx - r, cy + y, 2 * r, Math.max(3, band));
    y += Math.max(3, band) + gap;
  }
  c.clip();
  const glow = c.createLinearGradient(0, cy - r, 0, cy + r);
  glow.addColorStop(0, '#fff0a8');
  glow.addColorStop(0.55, ink.sun);
  glow.addColorStop(1, '#ff8a4a');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(cx, cy, r, 0, 7);
  c.fill();
  c.restore();
  // Rows of swell, each drawn over the one behind.
  const rows = [ink.mint, ink.teal, ink.cream, '#1b6f8f', ink.coral, ink.teal, ink.cream, ink.night];
  rows.forEach((color, i) => {
    const top = h * (0.565 + i * 0.047),
      length = w / (3.2 - i * 0.16),
      high = 13 + i * 3.4;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) {
      const t = (((x / length + i * 0.41) % 1) + 1) % 1;
      // A leaning crest that breaks to one side.
      c.lineTo(x, top - high * Math.sin(Math.PI * t ** 1.7) ** 1.25);
    }
    c.lineTo(w, h);
    c.fillStyle = color;
    c.fill();
  });
  // One palm leans in from the edge.
  c.fillStyle = c.strokeStyle = '#141b45';
  c.lineCap = 'round';
  const crown = { x: w * 0.6, y: h * 0.305 };
  c.beginPath();
  c.moveTo(w * 1.02, h * 0.6);
  c.quadraticCurveTo(w * 0.93, h * 0.42, crown.x + 5, crown.y);
  c.lineTo(crown.x - 6, crown.y + 4);
  c.quadraticCurveTo(w * 0.84, h * 0.43, w * 0.88, h * 0.6);
  c.fill();
  for (let i = 0; i < 9; i++) {
    const a = -2.95 + i * 0.36,
      reach = w * (0.3 + 0.05 * Math.sin(i * 2.4));
    const tip = { x: crown.x + Math.cos(a) * reach, y: crown.y + Math.sin(a) * reach * 0.72 + reach * 0.42 };
    const bow = { x: crown.x + Math.cos(a) * reach * 0.62, y: crown.y + Math.sin(a) * reach * 0.95 - reach * 0.12 };
    for (let k = 0; k <= 26; k++) {
      const t = k / 26,
        x = (1 - t) ** 2 * crown.x + 2 * t * (1 - t) * bow.x + t * t * tip.x,
        y = (1 - t) ** 2 * crown.y + 2 * t * (1 - t) * bow.y + t * t * tip.y;
      const leaf = w * 0.085 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) + 2;
      c.lineWidth = 3.4 - 1.9 * t;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.sign(tip.x - crown.x || 1) * leaf * 0.35, y + leaf);
      c.stroke();
    }
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(crown.x, crown.y);
    c.quadraticCurveTo(bow.x, bow.y, tip.x, tip.y);
    c.stroke();
  }
  c.strokeStyle = ink.cream;
  c.lineWidth = 4;
  for (const [x, y, s] of [
    [0.24, 0.235, 24],
    [0.36, 0.205, 15],
    [0.17, 0.2, 12],
  ] as const) {
    c.beginPath();
    c.moveTo(w * x - s, h * y - s * 0.32);
    c.quadraticCurveTo(w * x - s * 0.4, h * y - s * 0.62, w * x, h * y);
    c.quadraticCurveTo(w * x + s * 0.4, h * y - s * 0.62, w * x + s, h * y - s * 0.32);
    c.stroke();
  }
  // The name of the park runs along the tail.
  c.save();
  c.translate(w * 0.5, h * 0.912);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `italic 900 ${w * 0.2}px "Arial Black", "Helvetica Neue", Helvetica, sans-serif`;
  c.lineJoin = 'round';
  c.transform(1, -0.1, 0, 1, 0, 0);
  c.fillStyle = ink.coral;
  c.fillText('SEASIDE', 5, 7, w * 0.86);
  c.fillStyle = ink.cream;
  c.fillText('SEASIDE', 0, 0, w * 0.86);
  c.restore();
}
function underside() {
  const w = 512,
    h = 1792;
  const rng = random(5150);
  // Every rail and kerb took some lacquer with it: across the middle from
  // slides, around the trucks from grinds, and down to the wood at the tips.
  const worn = tex(w, h, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    const line = (x: number, y: number, dx: number, dy: number, width: number, alpha: number) => {
      c.strokeStyle = `rgba(255,255,255,${alpha})`;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + dx, y + dy);
      c.stroke();
    };
    for (let i = 0; i < 230; i++) {
      const y = h * (0.5 + (rng() + rng() + rng() - 1.5) * 0.24);
      line(rng() * w - 60, y, 60 + rng() * w * 0.8, (rng() - 0.5) * 46, 0.5 + rng() ** 3 * 5, 0.12 + rng() * 0.55);
    }
    for (let i = 0; i < 90; i++)
      line(rng() * w, rng() * h, (rng() - 0.5) * 170, (rng() - 0.5) * 170, 0.5 + rng(), 0.1 + rng() * 0.3);
    for (const end of [0, 1])
      for (let i = 0; i < 190; i++) {
        const x = w * (0.5 + (rng() + rng() - 1) * 0.42),
          y = Math.abs(end * h - (rng() ** 2.6 * 78 + 3));
        c.fillStyle = `rgba(255,255,255,${0.3 + rng() * 0.6})`;
        c.beginPath();
        c.ellipse(x, y, 3 + rng() * 16, 1.5 + rng() * 5, (rng() - 0.5) * 0.7, 0, 7);
        c.fill();
      }
    for (let i = 0; i < 60; i++) {
      const left = rng() < 0.5 ? rng() * 7 : w - rng() * 7;
      c.fillStyle = `rgba(255,255,255,${0.4 + rng() * 0.5})`;
      c.fillRect(left, h * (0.12 + rng() * 0.76), 2 + rng() * 4, 4 + rng() * 26);
    }
  });
  const wear: HTMLCanvasElement = worn.image;
  const mask = wear.getContext('2d')!.getImageData(0, 0, w, h);
  const map = tex(w, h, (c) => {
    paintBay(c, w, h);
    const print = c.getImageData(0, 0, w, h);
    for (let i = 0; i < print.data.length; i += 4) {
      const m = (mask.data[i]! / 255) ** 1.2,
        x = (i / 4) % w;
      const grain = 0.86 + 0.14 * Math.sin(x * 0.55 + 3 * Math.sin((i / 4 / w) * 0.011 + x * 0.05));
      print.data[i] = print.data[i]! * (1 - m) + 214 * grain * m;
      print.data[i + 1] = print.data[i + 1]! * (1 - m) + 172 * grain * m;
      print.data[i + 2] = print.data[i + 2]! * (1 - m) + 122 * grain * m;
    }
    c.putImageData(print, 0, 0);
  });
  const rough = plain(
    tex(w, h, (c) => {
      const data = c.createImageData(w, h);
      for (let i = 0; i < data.data.length; i += 4) {
        data.data[i] = data.data[i + 2] = 0;
        data.data[i + 1] = 84 + 0.5 * mask.data[i]! + 14 * rng();
        data.data[i + 3] = 255;
      }
      c.putImageData(data, 0, 0);
    }),
  );
  map.anisotropy = rough.anisotropy = 8;
  return new T.MeshStandardMaterial({
    map,
    roughnessMap: rough,
    roughness: 1,
    envMap: parkSky(),
    envMapIntensity: 0.75,
  });
}

function plies() {
  const rng = random(377);
  // Maple, with two veneers stained before the press.
  const layers = ['#d9b07c', '#cf9f69', '#e2603f', '#dcb583', '#1f8f92', '#d3a673', '#dcb583'];
  const map = tex(512, 112, (c) => {
    layers.forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(0, i * 16, 512, 16);
      c.fillStyle = '#5b351c88';
      c.fillRect(0, i * 16, 512, 1.4);
      for (let j = 0; j < 90; j++) {
        c.fillStyle = rng() < 0.6 ? '#6b41241c' : '#fff0d020';
        c.fillRect(rng() * 512, i * 16 + rng() * 15, 14 + rng() * 80, 1);
      }
    });
    for (let j = 0; j < 40; j++) {
      c.fillStyle = `rgba(60,42,34,${0.1 + rng() * 0.22})`;
      c.fillRect(rng() * 512, rng() * 112, 4 + rng() * 30, 2 + rng() * 8);
    }
  });
  map.wrapS = T.RepeatWrapping;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, roughness: 0.58, envMap: parkSky(), envMapIntensity: 0.5 });
}

/** A solid turned around the x axis, from `[radius, x]` pairs. */
const turned = (profile: readonly (readonly [number, number])[], sides: number) =>
  new T.LatheGeometry(
    profile.map(([r, x]) => new T.Vector2(r, x)),
    sides,
  ).rotateZ(-Math.PI / 2);
/** A rod between two points. */
function bar(a: T.Vector3, b: T.Vector3, radius: number, tip = radius, sides = 14) {
  const d = b.clone().sub(a);
  return new T.CylinderGeometry(tip, radius, d.length(), sides)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(point(0, 1, 0), d.clone().normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
function join(parts: T.BufferGeometry[]) {
  const same = parts.map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(flat.attributes))
      if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
    return flat;
  });
  const whole = mergeGeometries(same);
  if (!whole) throw new Error('Cannot build the board.');
  return whole;
}

function trucks() {
  const drop = deckBottom - wheelRadius;
  // Kingpins face each other. Heights are measured from the axle.
  const seat = point(0, 0.004, -0.017),
    top = point(0, drop - 0.014, -0.03);
  const yoke = new T.ExtrudeGeometry(
    new T.Shape([
      new T.Vector2(-0.072, -0.006),
      new T.Vector2(0.072, -0.006),
      new T.Vector2(0.064, 0.006),
      new T.Vector2(0.019, 0.021),
      new T.Vector2(-0.019, 0.021),
      new T.Vector2(-0.064, 0.006),
    ]),
    { depth: 0.012, bevelEnabled: true, bevelSize: 0.0045, bevelThickness: 0.0045, bevelSegments: 3 },
  ).translate(0, 0, -0.007);
  const cast = join([
    turned(
      [
        [0, -0.093],
        [0.0088, -0.093],
        [0.0098, -0.091],
        [0.0104, -0.07],
        [0.0128, -0.03],
        [0.0128, 0.03],
        [0.0104, 0.07],
        [0.0098, 0.091],
        [0.0088, 0.093],
        [0, 0.093],
      ],
      20,
    ),
    yoke,
    // A ring around the kingpin, and the pivot on the other side.
    new T.CylinderGeometry(0.0165, 0.0175, 0.009, 20)
      .rotateX(-0.24)
      .translate(0, seat.y + 0.012, seat.z - 0.004),
    bar(point(0, 0.004, 0.006), point(0, drop - 0.012, 0.031), 0.0115, 0.0055),
  ]);
  const steel = join([
    bar(point(-0.1505, 0, 0), point(0.1505, 0, 0), 0.0042, 0.0042, 10),
    ...[-1, 1].map((s) => bar(point(s * 0.1465, 0, 0), point(s * 0.1515, 0, 0), 0.0076, 0.0076, 6)),
  ]);
  const plate = [
    new RoundedBoxGeometry(0.058, 0.0115, 0.096, 3, 0.004).translate(0, drop - 0.0105, 0),
    bar(seat.clone().setY(seat.y - 0.013), top, 0.0046),
    bar(seat.clone().setY(seat.y - 0.012), seat.clone().setY(seat.y - 0.003), 0.0088, 0.0088, 6),
  ];
  const soft = [
    new T.BoxGeometry(0.06, 0.005, 0.098).translate(0, drop - 0.0025, 0),
    ...[0.022, 0.0395].map((y) => {
      const t = (y - seat.y) / (top.y - seat.y);
      return turned(
        [
          [0.005, -0.0062],
          [0.0118, -0.0062],
          [0.0138, -0.003],
          [0.0138, 0.003],
          [0.0118, 0.0062],
          [0.005, 0.0062],
        ],
        18,
      )
        .rotateZ(Math.PI / 2)
        .rotateX(-0.24)
        .translate(0, y, seat.z + (top.z - seat.z) * t);
    }),
  ];
  const bolts = [-1, 1].flatMap((x) =>
    [-0.034, 0.03].map((z) => ({ x: x * 0.0215, z })),
  );
  return { cast, steel, plate, soft, bolts };
}

const wheelProfile = [
  [0.0125, -0.0195],
  [0.018, -0.0205],
  [0.031, -0.0245],
  [0.036, -0.025],
  [0.0415, -0.0225],
  [0.045, -0.0175],
  [wheelRadius, -0.011],
  [wheelRadius, 0],
  [wheelRadius, 0.011],
  [0.045, 0.0175],
  [0.0415, 0.0225],
  [0.036, 0.025],
  [0.031, 0.0245],
  [0.018, 0.0205],
  [0.0125, 0.0195],
] as const;
function urethane() {
  const rng = random(61);
  const map = tex(512, 256, (c) => {
    c.fillStyle = '#f7ecd6';
    c.fillRect(0, 0, 512, 256);
    // v follows the profile: a face, the tread, and the other face.
    const step = 256 / (wheelProfile.length - 1);
    for (const face of [0, 1]) {
      const v = (row: number) => (face ? 256 - row * step : row * step);
      c.fillStyle = ink.coral;
      c.fillRect(0, Math.min(v(1.15), v(1.45)), 512, 0.3 * step);
      c.fillStyle = ink.night;
      for (let i = 0; i < 6; i++) c.fillRect(i * 85.3 + 8, Math.min(v(1.6), v(1.95)), i % 3 ? 26 : 58, 0.35 * step);
    }
    const tread = c.createLinearGradient(0, 4.4 * step, 0, 9.6 * step);
    tread.addColorStop(0, '#6d5d5000');
    tread.addColorStop(0.3, '#6d5d5078');
    tread.addColorStop(0.7, '#6d5d5078');
    tread.addColorStop(1, '#6d5d5000');
    c.fillStyle = tread;
    c.fillRect(0, 4.4 * step, 512, 5.2 * step);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = rng() < 0.7 ? '#4b403c22' : '#ffffff44';
      c.fillRect(rng() * 512, (3.6 + rng() * 6.8) * step, 6 + rng() * 60, 0.6 + rng() * 1.6);
    }
  });
  map.wrapS = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.42, envMap: parkSky(), envMapIntensity: 0.5 });
}

export function skateboard() {
  const sky = parkSky();
  const deck = new T.Group(),
    rig = new T.Group();
  rig.add(deck);
  const part = (parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material) => {
    const o = new T.Mesh(geometry, material);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const metal = (color: string, roughness: number) =>
    new T.MeshStandardMaterial({ color, roughness, metalness: 0.92, envMap: sky, envMapIntensity: 1 });
  const alloy = metal('#c9ccd0', 0.4),
    steel = metal('#a9b0b8', 0.26),
    rubber = new T.MeshStandardMaterial({ color: '#23262e', roughness: 0.8, envMap: sky, envMapIntensity: 0.4 }),
    bushing = new T.MeshStandardMaterial({ color: ink.coral, roughness: 0.38, envMap: sky, envMapIntensity: 0.6 });
  const shell = deckGeometry();
  part(deck, shell.grip, gripTape());
  part(deck, shell.print, underside());
  part(deck, shell.plies, plies());

  const { cast, steel: axle, plate, soft, bolts } = trucks();
  const around = (g: T.BufferGeometry, end: number) =>
    (end < 0 ? g.clone().rotateY(Math.PI) : g.clone()).translate(0, wheelRadius, end * axleZ);
  const both = (parts: T.BufferGeometry[]) => join(parts.flatMap((g) => [around(g, 1), around(g, -1)]));
  part(deck, both(plate), alloy);
  part(deck, both([soft[0]!]), rubber);
  part(deck, both(soft.slice(1)), bushing);
  const heads: T.BufferGeometry[] = [],
    marked: T.BufferGeometry[] = [];
  for (const end of [-1, 1])
    for (const [i, { x, z }] of bolts.entries()) {
      const at = end * (axleZ + z);
      const head = new T.CylinderGeometry(0.0044, 0.0044, 0.0012, 12).translate(x, deckBottom + thickness + 0.0002, at);
      // One odd bolt tells the nose from the tail.
      (end > 0 && i === 1 ? marked : heads).push(head);
      heads.push(new T.CylinderGeometry(0.005, 0.005, 0.005, 6).translate(x, deckBottom - 0.0185, at));
    }
  part(deck, join(heads), steel);
  part(deck, join(marked), bushing);

  const tyre = turned(wheelProfile, 40),
    polyurethane = urethane();
  const bearing = join([
    turned([[0.0045, -0.0186], [0.0128, -0.0186], [0.0128, 0.0186], [0.0045, 0.0186]], 24),
    turned([[0.0078, -0.0192], [0.0092, -0.0192], [0.0092, 0.0192], [0.0078, 0.0192]], 24),
  ]);
  const wheels: T.Object3D[] = [];
  const hangers = [-1, 1].map((end) => {
    const hanger = new T.Group();
    hanger.position.set(0, wheelRadius, end * axleZ);
    rig.add(hanger);
    part(hanger, end < 0 ? cast.clone().rotateY(Math.PI) : cast, alloy);
    part(hanger, axle, steel);
    for (const side of [-1, 1]) {
      const wheel = new T.Group();
      wheel.position.x = side * track;
      hanger.add(wheel);
      part(wheel, tyre, polyurethane);
      part(wheel, bearing, steel);
      wheels.push(wheel);
    }
    return hanger;
  });
  /** Contact points of the four wheels, rear pair first. */
  const contacts = [-1, 1].flatMap((end) => [-1, 1].map((side) => point(side * track, 0, end * axleZ)));
  return {
    rig,
    contacts,
    /** Roll the wheels, and lean the deck on its bushings so that both trucks steer. */
    move(roll: number, lean: number) {
      for (const w of wheels) w.rotation.x = roll;
      deck.rotation.z = lean;
      deck.position.x = Math.sin(lean) * 0.075;
      hangers[0]!.rotation.y = lean * 0.9;
      hangers[1]!.rotation.y = -lean * 0.9;
    },
  };
}

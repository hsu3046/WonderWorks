// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { air, at, gates, halfDepth, halfWidth, hoop, landing, lines, lip, mouthWidth, tide } from './lines';
import { bridges, ramps, junction, pointAt, type Route } from './connections';
import { bankPad, dropPad, rails, type Rider } from './physics';

const colors = { air: '#ff7154', ridge: '#9996ff', tide: '#35d9c7' };
const xy = ({ x, z }: { x: number; z: number }) => x.toFixed(2) + ',' + z.toFixed(2);

// Keep north fixed. The map uses the actual decks, including the water
// gap. Only the arrow transform changes while the rider moves.
export function minimap() {
  const map = document.getElementById('minimap')!;
  const paths: string[] = [];
  function stroke(line: Route, from: number, to: number, color: string) {
    const steps = Math.ceil((to - from) / 1.25);
    const points = Array.from({ length: steps + 1 }, (_, i) =>
      xy(pointAt(line, from + ((to - from) * i) / steps)),
    );
    if ('nodes' in line) {
      points.unshift(xy(at(line.from, line.from.length - junction[line.from.id], 0)));
      points.push(xy(at(line.to, junction[line.to.id], 0)));
    }
    paths.push(`<polyline points="${points.join(' ')}" stroke="${color}" stroke-width="${line.width * 1.6}"/>`);
  }
  for (const line of bridges) stroke(line, 0, line.length, '#ffcb4c');
  for (const line of lines) {
    if (line === air) {
      stroke(line, 0, lip, colors.air);
      stroke(line, landing, line.length, colors.air);
    } else stroke(line, 0, line.length, colors[line.id]);
  }
  for (const line of lines) {
    for (const end of [false, true]) {
      const edge = (d: number, side: number) =>
        xy(at(line, end ? line.length - d : d, side * mouthWidth(line, d) * .8));
      const points = [edge(-line.apron, -1), edge(0, -1), edge(0, 1), edge(-line.apron, 1)];
      paths.push(`<polygon points="${points.join(' ')}" fill="${colors[line.id]}"/>`);
    }
  }
  const ring = at(air, hoop, 0);
  map.innerHTML = `
    <rect x="${-halfWidth}" y="${-halfDepth}" width="${halfWidth * 2}" height="${halfDepth * 2}" rx="1" fill="#ffebcb"/>
    <path d="M-18.5 -5v10 M18.5 -11v21 M-12 -15h11" stroke="#da9c7d" stroke-width="4"/>
    <path d="M${dropPad.x} ${dropPad.z} l${dropPad.dx * dropPad.run} ${dropPad.dz * dropPad.run}" stroke="#da9c7d" stroke-width="4"/>
    <rect x="${bankPad.x - bankPad.halfX}" y="${bankPad.z - bankPad.halfZ}" width="${2 * bankPad.halfX}" height="${2 * bankPad.halfZ}" rx="1" fill="#95bd58"/>
    <circle r="3.3" fill="#5bbebf"/>
    <g fill="none" stroke-linejoin="round">${paths.join('')}</g>
    <g stroke="#273c66" stroke-width="1.35" stroke-linecap="round">
      ${rails.map((r) => `<polyline fill="none" points="${r.points.map(xy).join(' ')}"/>`).join('')}
    </g>
    ${ramps
      .map((r) => {
        const line = bridges.find((l) => l.id === r.id)!;
        const p = pointAt(line, r.s, r.offset);
        if (!r.target)
          return `<path transform="translate(${xy(p)}) rotate(45)" fill="#fc5330" stroke="#fff" stroke-width=".75" d="M-1.8 -1.8h3.6v3.6h-3.6z"/>`;
        const q = pointAt(r.target.line, r.target.s);
        return `<path d="M${xy(p)} L${xy(q)}" stroke="#83fff3" stroke-dasharray="2 1.6" stroke-width="1.4"/>
      <circle cx="${p.x}" cy="${p.z}" r="2" fill="#00aea8" stroke="white" stroke-width=".85"/>`;
      })
      .join('')}
    <circle cx="${ring.x}" cy="${ring.z}" r="2.55" stroke="#fff7e6" stroke-width="1.4" fill="#f94e24"/>
    ${gates
      .map(({ s, offset }) => {
        const p = at(tide, s, offset);
        return `<circle cx="${p.x}" cy="${p.z}" r="1.65" fill="#ffda55" stroke="#1c4764" stroke-width=".7"/>`;
      })
      .join('')}
    <path d="M-53 -35v-6l4 6v-6" fill="none" stroke="#fff" stroke-width="1.35" stroke-linejoin="round"/>
    <g id="rider-pin" stroke-linejoin="round">
      <path d="M0 -7L5.1 5 0 3 -5.1 5Z" stroke="#152447" stroke-width="4"/>
      <path d="M0 -7L5.1 5 0 3 -5.1 5Z" stroke="white" stroke-width="1.6" fill="#ff4226"/>
    </g>`;
  const pin = map.querySelector('#rider-pin')!;
  return (r: Rider) =>
    pin.setAttribute('transform', `translate(${xy(r)}) rotate(${180 - (r.heading * 180) / Math.PI})`);
}

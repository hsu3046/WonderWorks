// SPDX-License-Identifier: GPL-3.0-only
import { islands, trails } from './layout';
import { specimens, number } from './specimens';
import type { Visitor } from './walk';

type Location = Pick<Visitor, 'x' | 'z' | 'yaw'>;

export function galleryMap({ x, z, yaw }: Location) {
  const paths = trails
    .map(
      ({ width, points }) =>
        `<polyline points="${points.map((p) => p.x.toFixed(2) + ',' + p.z.toFixed(2)).join(' ')}" stroke-width="${width}"/>`,
    )
    .join('');
  const rocks = islands.map(([cx, cz, r]) => `<circle cx="${cx}" cy="${cz}" r="${r}" />`).join('');
  const markers = specimens
    .map(({ pose: [px, pz], name }, i) => {
      return `<button class="pin" data-index="${i}" title="${name}" aria-label="${number(i)} ${name}" style="left:${50 + (px * 100) / 82}%;top:${50 + (pz * 100) / 121}%">${number(i)}</button>`;
    })
    .join('');
  return `<div class="floorplan" role="group" aria-label="전시 지도" >
    <svg viewBox="-41 -60.5 82 121" aria-hidden="true">
      <rect x="-38" y="-58" width="76" height="116" rx="4" fill="#152b2e"  stroke="#bda574" stroke-width=".25"/>
      <g stroke="#92754b">${paths}</g>
      <g fill="#365452" stroke="#52716b" stroke-width=".3">${rocks}</g>
      <path d="M-4 58h8" stroke="#efca88" stroke-width="1.2"/>
    </svg>
    ${markers}
    <svg viewBox="-41 -60.5 82 121" class="you" role="img" aria-label="현재 위치와 시선 방향">
      <g transform="translate(${x} ${z}) rotate(${(-yaw * 180) / Math.PI})" stroke-width=".45">
        <path d="M0 0l-5 -8q5 -3 10 0z" fill="#86eee74d" stroke="none"/>
        <path d="M0 -3.1L2.1 2L0 1.15L-2.1 2Z" fill="#80fff3" stroke="#00292c"/>
      </g>
    </svg>
  </div>`;
}

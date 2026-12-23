import type { Plan } from './plan';
import type { Rect } from './interior';
export function drawPlan(target: HTMLElement, p: Plan, obstacles: Rect[], show: boolean, go: (i: number) => void) {
  const { W, A, B, F, Z, X, J, Y, C, U, D, Q, T, s, office: o } = p;
  let code = '';
  const rect = (x: number, y: number, w: number, h: number, c = '#383b37') => {
    code += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  };
  const text = (x: number, y: number, str: string, r = 0) => {
    code += `<text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})">${str}</text>`;
  };
  const dimension = (x: number, y: number, d: number, r = 0) => {
    code += `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0h${d} M0 -.14v.28 M${d} -.14v.28" fill="none" stroke="#908980" stroke-width=".018"/>`;
    text(d / 2, -0.15, (d * s).toFixed(2));
    code += '</g>';
  };
  rect(0, 0, W, T, 'white');
  rect(W, F, 0.41, Z - F, 'white');
  rect(0, 0, D, U, '#eeeee9');
  rect(Q, 0, 0.02, U, '#deded7');
  rect(-0.12, -0.12, W + 0.24, 0.12);
  rect(-0.12, 0, 0.12, T);
  rect(-0.12, T, W + 0.24, 0.12);
  rect(W, 0, 0.12, F);
  rect(W, Z, 0.12, T - Z);
  rect(W, F, 0.51, 0.12);
  rect(W + 0.41, F, 0.12, Z - F);
  rect(W, Z - 0.12, 0.51, 0.12);
  rect(W + 0.41, F + 1.15, 0.12, 0.91, '#c98b66');
  for (const [a, b] of [
    [0, A],
    [A, B],
    [B, W],
  ])
    rect(a + 0.31, -0.12, b - a - 0.62, 0.12, '#9ebdc0');
  rect(-0.12, Z - 1.83, 0.12, 1.62, '#9ebdc0');
  for (const [u, width] of [
    [o.left / 2, 1.59],
    [o.cx, 1.44 * o.sx],
  ])
    rect(u - width / 2, T, width, 0.12, '#9ebdc0');
  for (const u of [A, B]) rect(u - C / 2, F - C / 2, C, C);
  rect(0, F - 0.06, 2.51, 0.12);
  rect(o.left - 0.055, Z, 0.11, T - Z);
  rect(o.left, Z - 0.06, J - o.left, 0.12);
  rect(o.exit, Z - 0.06, Y - o.exit, 0.12);
  rect(Y, Z, 0.12, T - Z);
  rect(o.left + 0.055, Z + 0.063, Y - o.left - 0.055, T - Z - 0.063, '#e5ebf1');
  if (show) for (const [x, z, w, h] of obstacles) rect(x - w / 2, z - h / 2, w, h, '#dcd3c6');
  dimension(0, -0.55, W);
  dimension(W + 0.93, 0, F, 90);
  dimension(W + 0.93, F, Z - F, 90);
  dimension(W + 0.93, Z, T - Z, 90);
  dimension(-0.51, U, U, -90);
  dimension(0, U + 0.42, D);
  for (const [a, b] of [
    [0, A],
    [A, B],
    [B, W],
  ])
    dimension(a, T + 0.8, b - a);
  text(1.06, F - 0.42, '호리존');
  text((B + W) * 0.5, F - 0.6, '배경지');
  text(X * 0.44, F + 0.71, '라운지');
  text(o.cx, T - 0.24, 'AIB 사무실');
  text(o.left * 0.45, Z + 0.93, '메이크업');
  text((J + X) / 2, Z - 0.25, '미팅');
  text(Y + (W - Y) / 2, Z + 1.09, '수납');
  p.stops.forEach(([name, x, z], i) => {
    code += `<g data-shot="${i}" tabindex="0" role="button" aria-label="${name}"><circle cx="${x}" cy="${z}" r=".325" fill="#343632"/><text x="${x}" y="${z + 0.096}" fill="white">${i + 1}</text></g>`;
  });
  target.innerHTML = `<svg viewBox="-1.28 -1.32 ${W + 2.9} ${T + 2.7}" text-anchor="middle" font-size=".29" fill="#5a564d">${code}</svg>`;
  target.querySelectorAll<SVGElement>('[data-shot]').forEach((b) => {
    b.onclick = () => go(Number(b.dataset.shot));
    b.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') go(Number(b.dataset.shot));
    };
  });
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Hand-printed camellias fired into the glaze. Project in the xz plane
// so the drawing follows the drop into the throat without a radial seam.
import { ink, pi, rand, tau, type Ctx } from './kit.ts';
import { circle, dot, lines, type } from './printing.ts';

export function glaze() {
  const rng = rand(3649);
  const dark = '#225b58',
    green = '#507666',
    red = '#cc4430',
    amber = '#d88c35';
  function leaf(c: Ctx, x: number, y: number, angle: number, size: number, shade: string) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    c.fillStyle = shade;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-42, -44, -21, -78, 2, -100);
    c.bezierCurveTo(24, -73, 43, -39, 0, 0);
    c.fill();
    c.beginPath();
    c.strokeStyle = '#ebe1a9';
    c.lineWidth = 2.9;
    c.moveTo(0, 0);
    c.quadraticCurveTo(-5, -49, 2, -78);
    c.stroke();
    for (let j = 0; j < 3; j++) {
      const n = -22 - j * 16;
      lines(c, '#e9ddae9e', 1.35, [-1, n], [-14, n - 14]);
      lines(c, '#e9ddae9e', 1.4, [-1, n], [12, n - 12]);
    }
    c.restore();
  }
  function flower(c: Ctx, x: number, y: number, angle: number, size: number, hue: string) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    for (let i = 0; i < 5; i++) {
      c.rotate(tau / 5);
      c.fillStyle = hue;
      c.beginPath();
      c.moveTo(-5, -3);
      c.bezierCurveTo(-71, -34, -29, -83, 1, -68);
      c.bezierCurveTo(33, -81, 57, -37, 13, -3);
      c.fill();
    }
    for (let j = 0; j < 9; j++) {
      const a = (tau * j) / 9,
        xx = Math.sin(a) * 24,
        yy = Math.cos(a) * 22;
      lines(c, '#fff0b4', 2.6, [0, 0], [xx, yy]);
      dot(c, xx, yy, 3.5, '#fbc759');
    }
    dot(c, 0, 0, 12, '#e59e29');
    dot(c, -3, 2, 6, '#fff5cc');
    c.restore();
  }
  const fired = ink(1536, 1536, (c, w, h) => {
    c.fillStyle = '#fffdf5';
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    c.lineJoin = c.lineCap = 'round';
    const branch = (a: number, x: number, y: number, size: number, shade: string) => {
      c.save();
      c.rotate(a);
      c.translate(x, y);
      c.scale(size, size);
      c.beginPath();
      c.strokeStyle = green;
      c.lineWidth = 7;
      c.moveTo(-222, 83);
      c.bezierCurveTo(-34, -6, 55, -30, 237, 59);
      c.stroke();
      leaf(c, -116, 34, -1.76, 1.1, green);
      leaf(c, -146, 51, -0.46, 0.9, dark);
      leaf(c, -24, 9, -0.8, 1.45, dark);
      leaf(c, 139, 24, 1.68, 1.09, dark);
      leaf(c, 117, 18, 0.45, 1.08, green);
      leaf(c, 40, -4, 2.34, 1.34, green);
      leaf(c, 188, 41, 0.9, 0.81, green);
      flower(c, -7, 10, 0.21, 1.04, shade);
      flower(c, -99, 88, -0.71, 0.58, amber);
      dot(c, 212, 81, 18, red);
      dot(c, 259, 67, 8, amber);
      c.restore();
    };
    branch(-0.86, 0, -421, 0.88, red);
    branch(2.33, -7, -451, 1.06, red);
    for (let i = 0; i < 96; i++) {
      const a = (i * tau) / 96,
        r = 659 + rng() * 0.62;
      dot(c, Math.cos(a) * r, Math.sin(a) * r, i % 4 === 0 ? 6.5 : 2.6, i % 4 === 0 ? amber : green);
    }
    for (const [r, l] of [
      [94, 3],
      [211, 2.9],
      [644, 3.1],
      [675, 7.2],
      [741, 2.6],
    ])
      circle(c, 0, 0, r, dark, l);
    // Small maker's chop just above the spout.
    c.rotate(0.2);
    flower(c, 0, -276, 0, 0.22, red);
    type(c, 'T S U B A K I', 0, -240, 19, dark);
    c.restore();
    // A slight blue cast at the rolled edge, tiny pinholes in the enamel
    // and a faint ghost of machine marks from spinning the sheet.
    for (let i = 0; i < 950; i++) {
      c.globalAlpha = 0.015 + rng() * 0.03;
      circle(c, 768, 768, 128 + rng() * 640, rng() < 0.47 ? '#bc9466' : '#fffaf4', 0.9 + rng() * 0.58);
    }
    for (let i = 0; i < 32000; i++) {
      const a = rng() * tau,
        r = rng() * 768;
      c.globalAlpha = 0.057 + rng() * 0.29;
      c.fillStyle = i % 2 === 0 ? '#775d31' : '#fffdf9';
      const d = 0.43 + 1.9 * rng() ** 9;
      c.fillRect(768 + r * Math.cos(a), 768 + r * Math.sin(a), d, d);
    }
    c.globalAlpha = 1;
    c.strokeStyle = '#547f7777';
    c.lineWidth = 12;
    c.beginPath();
    c.arc(768, 768, 767, -pi, pi);
    c.stroke();
  });
  fired.roughness = 0.26;
  fired.metalness = 0.066;
  return fired;
}

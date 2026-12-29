// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { Version } from './vendor/versions';

// One mirrored pair of wings per insect. Draw once, then let mipmaps
// filter the fine veins and marginal spots as the camera pulls away.
function wingPattern(blue: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ink = '#201b21';
  const pigment = ctx.createRadialGradient(118, 245, 10, 118, 245, 355);
  pigment.addColorStop(0, blue ? '#25305d' : '#7d371e');
  pigment.addColorStop(.36, blue ? '#61e6ee' : '#ffb535');
  pigment.addColorStop(.76, blue ? '#3277e1' : '#e65912');
  pigment.addColorStop(1, ink);

  function lobe(path: string, veins: string, spots: number[][]) {
    const edge = new Path2D(path);
    ctx.save();
    ctx.clip(edge);
    ctx.fillStyle = pigment;
    ctx.fill(edge);
    ctx.strokeStyle = ink;
    ctx.lineWidth = blue ? 55 : 44;
    ctx.stroke(edge);
    ctx.globalAlpha = blue ? .38 : .88;
    ctx.lineWidth = blue ? 4 : 7;
    ctx.stroke(new Path2D(veins));
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff4cc';
    for (const [x, y, radius] of spots) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * .68, -.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  lobe('M8 240 Q230 156 373 272 Q411 330 365 361 Q368 406 315 412 Q295 464 245 448 Q198 493 155 457 C69 454 12 350 8 240Z',
    'M18 259 Q132 302 156 462 M38 270 Q181 315 245 450 M72 277 Q217 304 314 415 M93 269 Q244 267 370 363 M135 297 Q190 374 252 324',
    [[102,423,6],[136,443,6],[190,458,8],[227,447,5],[278,437,7],[301,419,5],[341,390,7],[372,341,6]]);
  lobe('M8 269 C57 114 258 26 457 19 Q509 17 478 96 Q466 155 429 177 Q413 224 373 235 Q342 292 263 293 Q112 292 8 269Z',
    'M20 256 Q194 105 464 27 M32 255 Q203 188 255 109 L263 82 M39 262 Q199 225 312 293 M157 235 Q275 202 396 227 M190 205 Q315 134 465 148 M246 120 L423 62 M319 138 L310 95',
    [[384,42,7],[421,36,7],[456,32,6],[476,57,6],[462,100,7],[445,139,6],[411,187,6],[383,213,6],[344,248,7],[311,269,6],[280,280,5],[354,90,16],[395,110,12],[364,146,9]]);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, alphaTest: .4, side: T.DoubleSide,
    roughness: blue ? .46 : .76, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .12 });
}

export function butterflies(scene: T.Scene) {
  const flock = new T.Group();
  scene.add(flock);
  const wing = new T.PlaneGeometry(1, 1.32, 10, 8).translate(.5, 0, 0);
  const vertices = wing.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    vertices.setZ(i, x * (.17 * vertices.getY(i) - .12 * x));
  }
  wing.computeVertexNormals();
  const shell = new T.MeshStandardMaterial({ color: 0x281e17, roughness: .72 });
  const ball = new T.SphereGeometry(1, 10, 8);
  const antenna = new T.TubeGeometry(new T.QuadraticBezierCurve3(
    new T.Vector3(0,.22,0), new T.Vector3(.04,.4,.05), new T.Vector3(.18,.5,.07)
  ), 7, .007, 4);
  const insects = [-1, 1].map(side => {
    const body = new T.Group();
    flock.add(body);
    body.scale.setScalar(side < 0 ? .189 : .153);
    for (const [y, width, length] of [[-.18,.037,.23],[.055,.061,.14],[.21,.05,.052]]) {
      const segment = new T.Mesh(ball, shell);
      segment.scale.set(width, length, width);
      segment.position.y = y;
      body.add(segment);
    }
    const pattern = wingPattern(side > 0);
    const wings = [-1, 1].map(sign => {
      const feeler = new T.Mesh(antenna, shell);
      const panel = new T.Mesh(wing, pattern);
      panel.scale.x = feeler.scale.x = sign;
      body.add(feeler, panel);
      return panel;
    });
    return { body, wings, side };
  });

  let time = 0;
  return (weather: Version, dt: number, reduced: boolean) => {
    flock.visible = weather !== 'storm' && !reduced;
    if (!flock.visible) return;
    time += dt;
    for (const { body, wings, side } of insects) {
      // Keep a gap in front of the silk. Vary the depth and bank into
      // each turn, with a short glide between bursts of wingbeats.
      const t = time * (side < 0 ? 1 : .84) + (side < 0 ? 0 : 3.4);
      const glide = T.MathUtils.smoothstep(Math.sin(2.3*t), .48, .97);
      const beat = Math.sin(32*t + 1.7*Math.sin(2.7*t)) * (1 - .88*glide);
      const x = 1.33 + .45*Math.sin(.91*t) + .18*Math.sin(2.17*t);
      const y = .8*Math.sin(.68*t + .6) + .21*Math.sin(2.1*t);
      const dx = .41*Math.cos(.91*t) + .39*Math.cos(2.17*t);
      body.position.set(side*x, y + .012*beat, .55 + .25*Math.sin(1.3*t));
      body.rotation.set(.48 + .28*Math.sin(1.3*t), .5*Math.cos(.91*t), -side*dx*1.55, 'ZXY');
      const fold = .38 + .91*beat - .18*glide;
      wings[0].rotation.y = fold;
      wings[1].rotation.y = -fold;
    }
  };
}

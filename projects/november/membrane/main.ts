// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  animate,
  btn,
  canvas,
  clamp,
  controls,
  drag,
  instructions,
  mesh,
  pointerRay,
  random,
  setReadout,
  run,
  tex,
  webgl,
} from '../shared/studio';
import { createCellSound } from './sound';

type Node = { x: number; y: number; vx: number; vy: number; ox: number; oy: number; rest: number };
run(() => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  scene.background = new T.Color('#051019');
  camera.position.z = 12;
  let seed = 1937,
    rng = random(seed),
    nodes: Node[] = [],
    restArea = 0,
    stretch = 0,
    tear = -1,
    held = -1,
    tilting = false,
    paused = false,
    age = 0,
    deadTime = 0,
    driftX = 0,
    driftY = 0,
    zoom = 1;
  let tx = 0,
    ty = 0,
    grabOffsetX = 0,
    grabOffsetY = 0,
    grabStartX = 0,
    grabStartY = 0,
    tiltX = 0.08,
    tiltY = 0.08;
  const N = 88,
    S = 1280,
    half = S / 2;
  const underlay = tex(S, S, (c) => {
    const grad = c.createRadialGradient(half, half, 20, half, half, half);
    grad.addColorStop(0, '#163942');
    grad.addColorStop(1, '#051019');
    c.fillStyle = grad;
    c.fillRect(0, 0, S, S);
    for (let i = 0; i < 43; i++) {
      const x = rng() * S,
        y = rng() * S,
        r = 1.4 + rng() ** 3 * 16;
      c.save();
      c.translate(x, y);
      c.rotate(rng() * 6);
      c.scale(1, 0.32 + rng() * 0.4);
      const haze = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
      haze.addColorStop(0, '#73ece914');
      haze.addColorStop(0.76, '#86dbda25');
      haze.addColorStop(1, '#71e8fa00');
      c.fillStyle = haze;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
    }
    for (let i = 0; i < 1200; i++) {
      const x = rng() * S,
        y = rng() * S,
        r = rng() ** 4 * 3.4 + 0.26;
      c.strokeStyle = 'rgba(117,202,213,' + (0.03 + rng() * 0.10) + ')';
      c.beginPath();
      c.ellipse(x, y, r * (1 + rng()), r, rng() * 6, 0, Math.PI * 2);
      c.stroke();
    }
  });
  const tissue = tex(600, 440, (c) => {
    const r = random(902);
    c.fillStyle = '#155863';
    c.fillRect(0, 0, 600, 440);
    for (let i = 0; i < 40000; i++) {
      const a = r(),
        w = 0.4 + r() ** 4 * 13;
      c.fillStyle = a < 0.55 ? 'rgba(0,27,50,.15)' : 'rgba(111,242,202,.11)';
      c.beginPath();
      c.ellipse(r() * 600, r() * 440, w, w * (0.24 + r() * 0.71), r() * 6, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 90; i++) {
      const x = r() * 600,
        y = r() * 440,
        w = 2 + r() ** 2 * 20;
      c.strokeStyle = 'rgba(99,222,202,.28)';
      c.lineWidth = 0.5 + r();
      c.beginPath();
      c.ellipse(x, y, w, w * 0.6, r() * 6, 0, Math.PI * 2);
      c.stroke();
    }
  });
  const output = document.createElement('canvas');
  output.width = output.height = S;
  const ctx = output.getContext('2d')!;
  const map = new T.CanvasTexture(output);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const slide = mesh(
    scene,
    new T.PlaneGeometry(10, 10),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false }),
  );
  const organelles: { node: number; radius: number; r: number; a: number; kind: number }[] = [];
  function reset() {
    rng = random(seed);
    stretch = 0;
    tear = -1;
    held = -1;
    age = 0;
    deadTime = 0;
    const shift = rng() * 4;
    nodes = Array.from({ length: N }, (_, i) => {
      const a = (Math.PI * 2 * i) / N,
        r = 1 + 0.076 * Math.sin(3 * a + shift) + 0.032 * Math.sin(5 * a - shift);
      const x = Math.cos(a) * 2.38 * r,
        y = Math.sin(a) * 1.16 * r - 0.17 * Math.cos(a) - 0.12 * Math.cos(a * 2 + shift);
      return { x, y, ox: x, oy: y, vx: 0, vy: 0, rest: 0 };
    });
    nodes.forEach((n, i) => {
      const b = nodes[(i + 1) % N]!;
      n.rest = Math.hypot(b.x - n.x, b.y - n.y);
    });
    driftX = 0;
    driftY = 0;
    restArea = area();
    organelles.length = 0;
    for (let i = 0; i < 64; i++) {
      const a = rng() * 6.283,
        r = Math.sqrt(rng()) * 0.9;
      organelles.push({
        node: Math.floor((a / (2 * Math.PI)) * N),
        radius: r,
        r: 0.02 + rng() ** 2 * 0.12,
        a: rng() * 6,
        kind: i % 4,
      });
    }
  }
  function area() {
    return (
      Math.abs(
        nodes.reduce((s, n, i) => {
          const b = nodes[(i + 1) % N]!;
          return s + n.x * b.y - b.x * n.y;
        }, 0),
      ) / 2
    );
  }
  function split(i: number) {
    if (tear >= 0) return;
    demonstrate = false;
    tear = (i + N) % N;
    held = -1;
    deadTime = 0;
  }
  // One short, reversible stretch teaches the interaction without overlay text.
  let demonstrate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function physics(dt: number) {
    if (demonstrate && tear < 0) {
      const u = clamp((age - 0.35) / 2.4, 0, 1);
      held = u > 0 && u < 1 ? 8 : -1;
      stretch = 0.79 * Math.sin(Math.PI * u) ** 2;
      tx = nodes[8]!.ox + stretch * 1.25;
      ty = nodes[8]!.oy + stretch * 0.88;
      if (u === 1) demonstrate = false;
    }
    const h = dt / 3, dragFactor = Math.exp(-3.3 * h);
    for (let step = 0; step < 3; step++) {
      const pressure = tear < 0 ? (restArea - area()) * 1.8 : 0;
      const grip = held >= 0 ? nodes[held] : undefined;
      const entrainment = 1 - Math.exp(-h * (grip ? 4 : 1.8));
      driftX += ((grip ? (tx - grip.ox) * 0.58 : 0) - driftX) * entrainment;
      driftY += ((grip ? (ty - grip.oy) * 0.58 : 0) - driftY) * entrainment;
      nodes.forEach((n, i) => {
        const b = nodes[(i + 1) % N]!,
          dx = b.x - n.x,
          dy = b.y - n.y,
          length = Math.max(0.001, Math.hypot(dx, dy));
        if (i !== tear) {
          const k = ((length - n.rest) * 96) / length;
          n.vx += dx * k * h;
          n.vy += dy * k * h;
          b.vx -= dx * k * h;
          b.vy -= dy * k * h;
        }
        if (tear >= 0 && (i === tear || i === (tear + 1) % N)) {
          const impulse=(i === tear ? -1 : 1)*Math.exp(-deadTime*4)*18;
          n.vx -= n.oy*impulse*h;
          n.vy += n.ox*impulse*h;
        }
        const wobble = 0.033 * Math.sin(age * 1.6 + i * 0.26),
          loss = tear < 0 ? 1 : Math.exp(-deadTime * 0.24);
        n.vx += ((n.ox * (1 + wobble) * loss + driftX - n.x) * 4.2 + pressure * n.ox * 0.24) * h;
        n.vy += ((n.oy * (1 + wobble) * loss + driftY - n.y) * 4.2 + pressure * n.oy * 0.24) * h;
        if (held >= 0) {
          // Viscous contents pull a sector of membrane with the finger. Preserve its local shape at the grip.
          const separation = Math.min(Math.abs(i - held), N - Math.abs(i - held));
          const pull = 92 * Math.exp(-(separation * separation) / 108);
          const grip = nodes[held]!;
          n.vx += (tx + n.ox - grip.ox - n.x) * pull * h;
          n.vy += (ty + n.oy - grip.oy - n.y) * pull * h;
        }
      });
      for (const n of nodes) {
        n.vx *= dragFactor;
        n.vy *= dragFactor;
        n.x += n.vx * h;
        n.y += n.vy * h;
      }
    }
  }
  const at = (val: number) => half + (val * S) / 10;
  function curve(factor: number, close = true) {
    const start = tear < 0 ? 0 : (tear + 1) % N;
    ctx.beginPath();
    for (let j = 0; j < N; j++) {
      const n = nodes[(start + j) % N]!,
        x = at(n.x * factor),
        y = at(-n.y * factor);
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (close) ctx.closePath();
  }
  function draw() {
    ctx.drawImage(underlay.image, 0, 0);
    ctx.save();
    const tint = tear < 0 ? 1 : Math.max(0.23, 1 - deadTime * 0.11);
    ctx.globalAlpha = tint;
    curve(0.981);
    ctx.fillStyle = '#15464d';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const cx = nodes.reduce((sum, n) => sum + n.x, 0) / N,
      cy = nodes.reduce((sum, n) => sum + n.y, 0) / N;
    const right = nodes[0]!,
      left = nodes[N / 2]!,
      top = nodes[N / 4]!,
      bottom = nodes[(3 * N) / 4]!;
    ctx.save();
    ctx.translate(at(cx), at(-cy));
    ctx.transform(
      (right.x - left.x) / 4.76,
      -(right.y - left.y) / 4.76,
      -(top.x - bottom.x) / 2.32,
      (top.y - bottom.y) / 2.32,
      0,
      0,
    );
    ctx.drawImage(tissue.image, -S / 2, -S / 2, S, S);
    ctx.save();
    ctx.scale(1,0.51);
    const body=ctx.createRadialGradient(-80,-88,0,0,0,325);
    body.addColorStop(0,'#9dffe54a');
    body.addColorStop(.7,'#0e30384a');
    body.addColorStop(.92,'#04182792');
    body.addColorStop(1,'#82fbdd80');
    ctx.fillStyle=body;
    ctx.fillRect(-640,-1280,1280,2560);
    ctx.restore();
    ctx.restore();
    const flow = Math.sin(age * 0.8) * 0.09;
    for (const [i, o] of organelles.entries()) {
      const n = nodes[o.node]!, r = o.radius;
      const phase = o.a + age * (0.16 + o.r);
      const x = at(cx * (1 - r) + n.x * r + flow * Math.sin(phase)),
        y = at(-cy * (1 - r) - n.y * r + flow * Math.cos(phase));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(o.a + age * 0.025);
      ctx.lineWidth = 1.3;
      const size = (o.r * S) / 8;
      if (o.kind === 0) {
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.64, 0, 0, 6.283);
        ctx.fillStyle = '#9affda60';
        ctx.fill();
        ctx.strokeStyle = '#81edd995';
        ctx.stroke();
      } else if (o.kind === 1) {
        ctx.strokeStyle = '#0b3545';
        ctx.beginPath();
        for (let j = 0; j < 30; j++) {
          const u = j / 29;
          const xx = (u - 0.5) * size * 4,
            yy = Math.sin(u * 12 + i) * size * 0.27 + Math.sin(u * 5) * size * 0.45;
          if (!j) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#a4ffe6ac';
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.4, size * 0.23, 0, 0, 6.28);
        ctx.fill();
      }
      ctx.restore();
    }
    const nucleus = nodes[N - 7]!,
      lower = nodes[N - 14]!;
    const nx = at(cx * 0.49 + nucleus.x * 0.33 + lower.x * 0.18);
    const ny = at(-(cy * 0.49 + nucleus.y * 0.33 + lower.y * 0.18));
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(0.19);
    ctx.scale(1.38, 1.12);
    ctx.shadowColor='#ff9f56';
    ctx.shadowBlur=24;
    const g = ctx.createRadialGradient(-9, -6, 0, 0, 0, 41);
    g.addColorStop(0, '#ffc679');
    g.addColorStop(0.8, '#da694a');
    g.addColorStop(1, '#71264b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 39, 0, 6.283);
    ctx.fill();
    ctx.shadowBlur=0;
    ctx.strokeStyle='#ffe1a6';
    ctx.lineWidth=1.6;
    ctx.stroke();
    for (const [x, y, r] of [
      [9, 5, 8],
      [-15, -7, 6],
      [-1, -17, 4.8],
    ]) {
      ctx.beginPath();
      ctx.fillStyle = '#672442';
      ctx.ellipse(x!, y!, r!, r! * 0.84, 0.4, 0, 2 * Math.PI);
      ctx.fill();
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 3 ? '#ffcd8699' : '#8f3349ad';
      ctx.beginPath();
      ctx.arc(Math.sin(i * 61) * 26, Math.cos(i * 14) * 19, 0.8 + (i % 3), 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    curve(1, tear < 0);
    ctx.shadowColor='#41f3cf';
    ctx.shadowBlur=16;
    ctx.strokeStyle = '#29ad9caa';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.shadowBlur=0;
    curve(0.992, tear < 0);
    ctx.strokeStyle = '#baffed';
    ctx.lineWidth = 7;
    ctx.stroke();
    for (let i = 0; i < N; i++) {
      const n = nodes[i]!,
        next = nodes[(i + 1) % N]!,
        dx = next.x - n.x,
        dy = next.y - n.y;
      if (i === tear) continue;
      const len = Math.hypot(dx, dy) || 1,
        ax = dy / len,
        ay = -dx / len;
      // Transparent cortical chambers repeat along the perimeter, underneath the long cilia.
      ctx.save();
      ctx.translate(at((n.x + next.x) / 2), at(-(n.y + next.y) / 2));
      ctx.rotate(Math.atan2(-dy, dx));
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(1.7, (len * S) / 21), 3.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#60daca85';
      ctx.fill();
      ctx.strokeStyle = '#074454ad';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
      for (let j = 0; j < 2; j++) {
        const l = 0.1 + 0.2 * (0.5 + 0.5 * Math.sin(i * 42 + j * 11)),
          s = Math.sin(age * 1.3 + i + j) * 0.085;
        ctx.lineWidth = 0.72;
        ctx.strokeStyle = '#95efd8ac';
        ctx.beginPath();
        ctx.moveTo(at(n.x), at(-n.y));
        ctx.quadraticCurveTo(
          at(n.x + ax * l * 0.5 + s),
          at(-n.y - ay * l * 0.5),
          at(n.x + ax * l + s),
          at(-n.y - ay * l + s),
        );
        ctx.stroke();
      }
    }
    if (held >= 0) {
      // Highlight just the loaded arc, keeping the rest of the membrane cool.
      ctx.lineCap='round';
      for(let k=-12;k<=12;k++){
        const n=nodes[(held+k+N)%N]!, b=nodes[(held+k+1+N)%N]!;
        const load=stretch*Math.exp(-k*k/55);
        ctx.beginPath();
        ctx.moveTo(at(n.x),at(-n.y));
        ctx.lineTo(at(b.x),at(-b.y));
        ctx.strokeStyle='rgba(255,165,57,'+Math.min(1,load*1.6)+')';
        ctx.lineWidth=6+load*6;
        ctx.stroke();
      }
    }
    if (tear >= 0) {
      const n = nodes[tear]!,
        a = (2 * Math.PI * tear) / N,
        d = Math.min(2.7, deadTime * 1.25);
      for (let i = 0; i < 125; i++) {
        const f = (i * 0.618) % 1,
          s = Math.sin(i * 792.26);
        ctx.fillStyle = i % 3 ? '#77f7dbbb' : '#ffbc69dd';
        ctx.beginPath();
        ctx.ellipse(
          at(n.x + Math.cos(a) * d * f + s * 0.29 * d),
          at(-n.y - Math.sin(a) * d * f + Math.cos(i * 91) * 0.23 * d),
          1 + (i % 6),
          1 + (i % 4),
          i,
          0,
          6.28,
        );
        ctx.fill();
      }
    }
    ctx.restore();
    map.needsUpdate = true;
    setReadout(tear >= 0 ? 'Membrane ruptured · Cell contents leaking out'
      : held >= 0 ? 'Pull distance · ' + Math.round(stretch*100) + '% of rupture threshold'
      : 'Elastic membrane · Pull the edge and release to see it recover');
  }
  const plane = new T.Plane();
  function local(x: number, y: number) {
    const normal = new T.Vector3(0, 0, 1).applyQuaternion(slide.quaternion);
    plane.setFromNormalAndCoplanarPoint(normal, slide.position);
    const hit = pointerRay(camera, x, y).ray.intersectPlane(plane, new T.Vector3());
    return hit ? slide.worldToLocal(hit) : new T.Vector3();
  }
  function nearest(p: T.Vector3) {
    let best = 0,
      d = Infinity;
    nodes.forEach((n, i) => {
      const s = Math.hypot(n.x - p.x, n.y - p.y);
      if (s < d) {
        best = i;
        d = s;
      }
    });
    return best;
  }
  let fingers = new Map<number, [number, number]>(),
    pinch = 0;
  drag({
    start: (x, y, id) => {
      demonstrate = false;
      fingers.set(id, [x, y]);
      if (fingers.size > 1) {
        held = -1;
        const [a, b] = [...fingers.values()];
        pinch = Math.hypot(a![0] - b![0], a![1] - b![1]);
        return;
      }
      stretch = 0;
      const p = local(x, y);
      tx = p.x;
      ty = p.y;
      const i = nearest(p);
      tilting = Math.hypot(p.x / 2.4, p.y / 1.64) > 1.12;
      held = tilting || tear >= 0 ? -1 : i;
      if (held >= 0) {
        const n = nodes[held]!;
        grabOffsetX = n.x - p.x;
        grabOffsetY = n.y - p.y;
        grabStartX = p.x;
        grabStartY = p.y;
        tx = n.x;
        ty = n.y;
      }
    },
    move: (x, y, dx, dy, id) => {
      fingers.set(id, [x, y]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        const d = Math.hypot(a![0] - b![0], a![1] - b![1]);
        zoom = clamp((zoom * d) / Math.max(1, pinch), 0.62, 2.2);
        pinch = d;
        return;
      }
      if (tilting) {
        tiltX = clamp(tiltX + dy * 0.005, -0.8, 0.8);
        tiltY = clamp(tiltY + dx * 0.005, -0.8, 0.8);
      } else if (held >= 0) {
        const p = local(x, y);
        tx = p.x + grabOffsetX;
        ty = p.y + grabOffsetY;
        stretch = Math.min(1,Math.hypot(p.x - grabStartX, p.y - grabStartY) / 1.55);
        if (stretch >= 1) split(held);
      }
    },
    end: (_x, _y, id) => {
      fingers.delete(id);
      held = -1;
    },
  });
  canvas.addEventListener('dblclick', (e) => split(nearest(local(e.clientX, e.clientY))));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0015), 0.62, 2.2);
    },
    { passive: false },
  );
  const newCell = () => {
    demonstrate = false;
    seed = 1 + ((seed * 37) % 98999);
    reset();
    draw();
  };
  const pause = btn('Pause', () => {
    paused = !paused;
    pause.textContent = paused ? 'Play' : 'Pause';
  });
  btn('Rupture', () => split(18));
  btn('New cell', newCell);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR') newCell();
    if (e.code === 'KeyK') split(18);
    if (e.code === 'Space' && e.target !== document.activeElement?.closest('button')) {
      e.preventDefault();
      pause.click();
    }
    if (e.key === '+' || e.key === '=') zoom = clamp(zoom * 1.12, 0.62, 2.2);
    if (e.key === '-') zoom = clamp(zoom / 1.12, 0.62, 2.2);
    if (e.key === '0') zoom = 1;
  });
  const speaker = btn('Sound', () => {});
  speaker.id = 'sound';
  const sound = createCellSound(speaker);
  instructions('Stretch and release to test elasticity · Pull farther to rupture · Drag outside to tilt');
  reset();
  draw();
  let budget = 0;
  const invalidate = animate(
    renderer,
    scene,
    camera,
    (dt) => {
      if (!paused) {
        age += dt;
        if (tear >= 0) deadTime += dt;
        physics(dt);
        if (deadTime > 5) newCell();
      }
      budget += dt;
      if (paused || budget >= 1 / 30) {
        draw();
        budget = paused ? 0 : budget % (1 / 30);
      }
      slide.rotation.set(tiltX, tiltY, 0);
      const nextZoom = zoom * Math.min(1, (camera.right / camera.top) * 0.84);
      if (camera.zoom !== nextZoom) {
        camera.zoom = nextZoom;
        camera.updateProjectionMatrix();
      }
      const loud = nodes[tear >= 0 ? tear : held];
      sound.update(!paused, () => ({
        time: performance.now() / 1000,
        pull: held >= 0 ? stretch : 0,
        torn: tear >= 0,
        spilled: deadTime,
        pan: loud ? clamp(loud.x / 3.2, -0.8, 0.8) : 0,
        cell: seed,
      }));
    },
    2.5,
    () => !paused,
  );
  controls.addEventListener('click', invalidate);
  window.addEventListener('keydown', invalidate);
  canvas.addEventListener('wheel', invalidate);
  canvas.addEventListener('dblclick', invalidate);
  canvas.addEventListener('pointermove', (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) invalidate();
  });
});

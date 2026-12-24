// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { createCaseFraming } from './framing';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  animate,
  box,
  btn,
  canvas,
  clamp,
  controls,
  drag,
  instructions,
  material,
  mesh,
  pointerRay,
  readout,
  run,
  webgl,
} from '../shared/studio';

import { albumAt, albums, citation, numberOf, poolSize, wrap } from './catalog';
import { print } from './artwork';
import { setupIndex } from './index-panel';
import { createShelfSound } from './sound';
import './collection.css';

run(() => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 0.1, 80);
  scene.background = new T.Color(0x050505);
  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.65;
  room.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xffffff, 0xbcbfd2, 0.72));
  const key = new T.DirectionalLight(0xffffff, 1.48);
  key.position.set(-2, 3, 6);
  scene.add(key);
  camera.position.set(0, 0, 9);
  const plastic = new T.MeshPhysicalMaterial({
    color: 0xcfd6dc,
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.064,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
  });
  const edge = new T.MeshPhysicalMaterial({
    color: 0x9b9ea0,
    metalness: 0.28,
    roughness: 0.22,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
  });
  const dark = material('#101213', 0.75, 0.06),
    hub = material('#82868a', 0.27, 0.65);
  const rib = new T.BoxGeometry(0.079, 0.004, 0.006);
  const transform = new T.Matrix4();
  // Recycle offscreen cases. Only the visible neighbourhood needs a texture.
  const tab = new T.BoxGeometry(0.029, 0.017, 0.019);
  // Shared machined parts, with only the printed face unique to each album.
  const groove = new T.TorusGeometry(0.616, 0.016, 6, 96);
  const pin = new T.CylinderGeometry(.014,.014,.112,16);
  const collar = new T.CylinderGeometry(.028,.028,.065,20);
  const rail = material('#272a2d',.38,.18);
  const rings = [0.102, 0.131, 0.601].map((r) => new T.TorusGeometry(r, 0.006, 5, 72));
  const disc = new T.RingGeometry(0.096, 0.605, 112);
  const uv = disc.attributes.uv!,
    pos = disc.attributes.position!;
  for (let j = 0; j < pos.count; j++) uv.setXY(j, 0.5 + pos.getX(j) / 1.21, 0.5 + pos.getY(j) / 1.21);
  const cases = Array.from({ length: poolSize }, (_, i) => {
    const group = new T.Group();
    scene.add(group);
    box(group, dark, 0, 0, 0, 1.47, 1.32, 0.08);
    box(group, edge, -0.744, 0, 0.055, 0.042, 1.35, 0.17);
    for (const s of [-1, 1]) box(group, edge, 0, s * 0.665, 0.055, 1.51, 0.029, 0.17);
    box(group, edge, 0.744, 0, 0.055, 0.028, 1.35, 0.17);
    const well = mesh(group, groove, dark, 0.058, 0, 0.071);
    well.scale.z = 0.6;
    for (const s of [-1, 1]) {
      mesh(group, pin, hub, -.73, s*.601, .155);

      box(group, rail, -.704, s*.65, .109, .084, .032, .098);
    }
    const ink = new T.MeshPhysicalMaterial({
      map: print(wrap(albumAt(i, 0))),
      roughness: 0.3,
      metalness: 0.29,
      iridescence: 0.46,
      iridescenceThicknessRange: [140, 380],
      iridescenceIOR: 1.43,
      clearcoat: 0.5,
    });
    mesh(group, disc, ink, 0.058, 0, 0.1);
    for (const ring of rings) mesh(group, ring, hub, 0.058, 0, 0.11);
    const tabs = new T.InstancedMesh(tab, hub, 12);
    for (let j = 0; j < tabs.count; j++) {
      const a = (j * Math.PI) / 6;
      tabs.setMatrixAt(
        j,
        transform.makeRotationZ(a).setPosition(0.058 + Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0.111),
      );
    }
    group.add(tabs);
    box(group,rail,-.658,0,.078,.115,1.26,.074);
    const lid = new T.Group();
    group.add(lid);
    lid.position.set(-0.73, 0, 0.155);
    box(lid, plastic, 0.735, 0, 0, 1.47, 1.32, 0.026);
    for (const s of [-1, 1]) {
      mesh(lid,collar,edge,0,s*.595,0);
      box(lid, edge, 0.735, s * 0.653, -0.017, 1.47, 0.021, 0.06);
      box(lid, edge, 0.735 + s * 0.727, 0, -0.017, 0.025, 1.31, 0.06);
      box(lid, edge, 1.428, s * 0.43, -0.026, 0.052, 0.08, 0.058);
    }
    const ribs = new T.InstancedMesh(rib, edge, 27);
    for (let j = 0; j < ribs.count; j++)
      ribs.setMatrixAt(j, transform.makeTranslation(0.061, -0.546 + j * 0.042, 0.015));
    lid.add(ribs);
    group.userData.album = albumAt(i, 0);
    return { group, lid, ink };
  });
  const sleeve = new T.Mesh(new T.PlaneGeometry(1.43, 1.28), new T.MeshStandardMaterial({ roughness: 0.6 }));
  sleeve.rotation.y = Math.PI;
  sleeve.position.z = -0.042;
  const byline = document.querySelector<HTMLElement>('#byline')!;
  const modes = ['Skewed', 'Wave', 'Shelf', 'Arc'];
  let layout = 0,
    selected: number | null = null,
    open = false,
    angleX = 0,
    angleY = 0,
    scroll = 0,
    travel = 0;
  const layers = modes.map((name, i) =>
    btn(name, () => {
      layout = i;
      selected = null;
      refresh();
    }),
  );
  const back = btn('Collection', () => {
      selected = null;
      refresh();
    }),
    hinge = btn('Open lid', () => {
      open = !open;
      refresh();
    });
  const previous = btn('Previous', () => {
      choose(Math.round(scroll) - 1);
    }),
    next = btn('Next', () => {
      choose(Math.round(scroll) + 1);
    });
  const speaker = btn('Sound', () => {});
  speaker.id = 'sound';
  const sound = createShelfSound(speaker);
  function choose(i: number) {
    selected = scroll = i;
    sleeve.material.map?.dispose();
    sleeve.material.map = print(wrap(i), true);
    cases[wrap(i, poolSize)]!.group.add(sleeve);
    open = false;
    angleX = -0.12;
    angleY = -0.29;
    refresh();
  }
  function refresh() {
    layers.forEach((b, i) => {
      b.hidden = selected !== null;
      b.setAttribute('aria-pressed', String(i === layout));
    });
    [back, hinge, previous, next].forEach((b) => (b.hidden = selected === null));
    hinge.textContent = open ? 'Close lid' : 'Open lid';
    if (selected === null) sleeve.removeFromParent();
    describe();
    instructions(
      selected === null ? 'Select a case · Drag or scroll to browse' : 'Drag to turn the case 360°',
    );
  }
  function describe() {
    const index = wrap(Math.round(scroll));
    const album = albums[index]!;
    readout.textContent = album.title;
    byline.textContent = album.artist + ' · ' + album.year + ' · ' + album.genre;
    const number = document.querySelector<HTMLElement>('#number')!;
    number.textContent = numberOf(index) + ' / ' + albums.length;
    if (selected !== null) {
      const link = document.createElement('a'),
        source = citation(album);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = source.label + '  #' + album.rank + ' ↗';
      byline.append(link);
    }
  }
  let snapTimer = 0;
  function browse(d: number) {
    const previous = Math.round(scroll);
    scroll += d;
    if (previous !== Math.round(scroll)) describe();
    clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      scroll = Math.round(scroll);
      invalidate();
    }, 145);
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (selected === null) {
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        browse(clamp(delta * (e.deltaMode ? 0.2 : 0.007), -3, 3));
      }
    },
    { passive: false },
  );
  drag({
    start: () => {
      travel = 0;
    },
    move: (_x, _y, dx, dy) => {
      travel += Math.hypot(dx, dy);
      if (selected === null) browse(-(Math.abs(dy) > Math.abs(dx) ? dy : dx) * 0.014);
      else {
        angleY += dx * 0.012;
        angleX += dy * 0.009;
      }
    },
    end: (x, y) => {
      if (travel > 6 || selected !== null) return;
      const hits = pointerRay(camera, x, y).intersectObjects(
        cases.map((c) => c.group),
        true,
      );
      if (hits.length) {
        let obj: T.Object3D | null = hits[0]!.object;
        while (obj && obj.userData.album === undefined) obj = obj.parent;
        if (obj) choose(Number(obj.userData.album));
      }
    },
  });
  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      selected = null;
      refresh();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const step = e.key === 'ArrowRight' ? 1 : -1;
      if (selected === null) browse(Math.round(scroll) - scroll + step);
      else choose(selected + step);
    } else if (
      e.key === 'Enter' &&
      !(e.target instanceof HTMLElement && e.target.closest('button,a')) &&
      selected === null
    )
      choose(Math.round(scroll));
  });
  const dest = new T.Vector3(),
    rotation = new T.Quaternion(),
    euler = new T.Euler();
  const frameSelection = createCaseFraming(camera);
  let moving = false;
  const frame = (dt: number, instant = false) => {
    moving = false;
    const f = instant ? 1 : 1 - Math.exp(-8 * dt);
    cases.forEach(({ group, lid, ink }, slot) => {
      const i = albumAt(slot, scroll);
      const recycled = group.userData.album !== i;
      if (recycled && (selected === null || selected === i)) {
        group.userData.album = i;
        ink.map?.dispose();
        ink.map = print(wrap(i));
      }
      const k = i - scroll;
      // Do not fly a recycled case across the visible shelf.
      const blend = recycled ? 1 : f;
      lid.rotation.y = T.MathUtils.lerp(lid.rotation.y, i === selected && open ? -Math.PI : 0, f);
      if (selected !== null) {
        euler.set(angleX, angleY, 0.055);
        if (i === selected) frameSelection(lid, rotation.setFromEuler(euler), dest);
        else dest.set(Math.sign(i - selected) * 17, 0, -5);
      } else if (layout === 0) {
        // Leave the centre of the indicated disc exposed above the previous case.
        const offset = k - 0.26;
        dest.set(offset * 0.69, offset * 0.46, 4.62 - offset * 0.31);
        euler.set(-0.11, -0.46, -0.075);
      } else if (layout === 1) {
        dest.set(k * 1.54, Math.sin(k * 0.89) * 0.84, 3.35 - Math.cos(k * 0.89));
        euler.set(0.12, 0.72 * Math.sin(k * 0.7), 0.2 * Math.cos(k));
      } else if (layout === 2) {
        dest.set(k * 0.64, 0.08, k * 0.05);
        euler.set(0.03, -0.97, 0);
      } else {
        dest.set(
          Math.sin(k * 0.41) * 2.45,
          k * 0.28 + Math.cos(k * 0.41) * 0.18,
          Math.cos(k * 0.41) * 1.9 + 2.15,
        );
        euler.set(0.06, -k * 0.18, k * 0.09);
      }
      group.position.lerp(dest, blend);
      rotation.setFromEuler(euler);
      group.quaternion.slerp(rotation, blend);
      const hingeTarget = i === selected && open ? -Math.PI : 0;
      if (
        Math.abs(lid.rotation.y - hingeTarget) > 0.0001 ||
        group.position.distanceToSquared(dest) > 1e-8 ||
        1 - Math.abs(group.quaternion.dot(rotation)) > 1e-9
      )
        moving = true;
    });
  };
  refresh();
  frame(0, true);
  const invalidate = animate(
    renderer,
    scene,
    camera,
    (dt) => {
      frame(dt);
      sound.update(true, () => ({ place: Math.round(scroll), selected, open, layout }));
    },
    6,
    () => moving,
  );
  setupIndex(
    () => wrap(Math.round(scroll)),
    (index) => {
      // Keep the logical position close even after crossing the 100 → 1 seam.
      choose(index + albums.length * Math.round((scroll - index) / albums.length));
      invalidate();
    },
  );
  controls.addEventListener('click', invalidate);
  window.addEventListener('keydown', invalidate);
  canvas.addEventListener('wheel', invalidate);
  canvas.addEventListener('pointerup', invalidate);
  canvas.addEventListener('pointermove', (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) invalidate();
  });
  controls.setAttribute('aria-label', 'Collection and jewel case controls');
});

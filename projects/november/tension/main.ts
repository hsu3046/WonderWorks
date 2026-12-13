// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {
  animate,
  btn,
  canvas,
  clamp,
  daylight,
  drag,
  instructions,
  material,
  oval,
  point,
  pointerRay,
  random,
  setReadout,
  rod,
  run,
  smooth,
  tex,
  webgl,
} from '../shared/studio';
import { Web } from './vendor/web';
import { grow } from './vendor/garden';
import { LOOKS, VERSIONS } from './vendor/versions';
import type { Version } from './vendor/versions';
import barkUrl from './vendor/bark_brown_02_diff_512.jpg';
import barkNormalUrl from './vendor/bark_brown_02_nor_gl_512.jpg';

run(async () => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.03, 35);
  const sun = daylight(scene, 0xffe9cf, 0x483927, 1.45);
  const silk = new T.LineBasicMaterial({ color: 0xf6e8c7, transparent: true, opacity: 0.34 });
  const lines = new T.LineSegments(new T.BufferGeometry(), silk);
  lines.frustumCulled = false;
  scene.add(lines);
  // Droplets only translate and scale uniformly. Pack each pose into
  // four floats so no rotation matrix has to cross the bus per bead.
  const bead = new T.SphereGeometry(1, 8, 6);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(bead.index);
  geometry.setAttribute('position', bead.attributes.position!);
  geometry.setAttribute('normal', bead.attributes.normal!);
  const poses = new T.InstancedBufferAttribute(new Float32Array(2100 * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('beadPose', poses);
  const drops = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        garden: { value: null },
        sunlight: { value: new T.Vector3() },
        tint: { value: new T.Color() },
      },
      vertexShader: `attribute vec4 beadPose;
        varying vec3 n, eye; void main(){vec4 w=modelMatrix*vec4(beadPose.xyz+beadPose.w*position,1.);
        n=normalize(mat3(modelMatrix)*normal); eye=w.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform sampler2D garden;uniform vec3 sunlight,tint;varying vec3 n,eye;
        vec2 sampleSky(vec3 p){return vec2(atan(p.x,p.z)/6.283+.5,clamp(p.y*.5+.5,0.,1.));}
        void main(){vec3 N=normalize(n),I=normalize(eye),b=refract(I,N,.751),r=reflect(I,N);
          float facing=max(dot(-I,N),0.); vec3 c=mix(texture2D(garden,sampleSky(b)).rgb,texture2D(garden,sampleSky(r)).rgb,.05+.72*pow(1.-facing,4.));
          c*=.15+.85*smoothstep(.07,.5,facing); c+=tint*(pow(max(dot(b,sunlight),0.),90.)*6.+pow(max(dot(r,sunlight),0.),140.)*9.);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  drops.frustumCulled = false;
  scene.add(drops);
  const bark = material('#4d4330', 0.91),
    leaf = material('#707b43', 0.77),
    twigs = new T.Group();
  scene.add(twigs);
  const loader = new T.TextureLoader();
  const [grain, normals] = await Promise.all([loader.loadAsync(barkUrl), loader.loadAsync(barkNormalUrl)]);
  grain.colorSpace = T.SRGBColorSpace;
  for (const map of [grain, normals]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(1, 1);
  }
  bark.map = grain;
  bark.normalMap = normals;
  bark.normalScale.set(0.7, 0.7);
  const garden = grow(innerWidth < 620 ? 0.48 : 0.72);
  twigs.add(new T.Mesh(garden.merged, bark));
  leaf.side = T.DoubleSide;
  leaf.alphaMap = tex(128, 64, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 128, 64);
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(0, 32);
    c.quadraticCurveTo(49, -16, 126, 32);
    c.quadraticCurveTo(56, 78, 0, 32);
    c.fill();
  });
  leaf.alphaTest = 0.45;
  function instances(geo: T.BufferGeometry, mat: T.Material, placements: T.Matrix4[]) {
    const growth = new T.InstancedMesh(geo, mat, placements.length);
    placements.forEach((matrix, i) => growth.setMatrixAt(i, matrix));
    twigs.add(growth);
  }
  instances(garden.leafGeo, leaf, garden.leafAt);
  instances(garden.budGeo, bark, garden.buds);
  const spiders = [0, 1].map((i) => {
    const group = new T.Group();
    scene.add(group);
    const chitin = material(i ? '#61412a' : '#493325', 0.33, 0.22);
    oval(group, chitin, 0, -0.028, 0.019, 0.025, 0.038, 0.022);
    oval(group, chitin, 0, 0.02, 0.019, 0.018, 0.017, 0.015);
    for (let j = 0; j < 6; j++)
      oval(group, material('#bc8b52'), 0.013 * Math.sin(j), -0.051 + j * 0.009, 0.038, 0.007, 0.003, 0.002);
    const legs: T.Group[] = [];
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const leg = new T.Group();
        group.add(leg);
        const a = point(s * 0.012, 0.016 - j * 0.008, 0.019),
          b = point(s * (0.04 + j * 0.003), 0.051 - j * 0.027, 0.046),
          c = point(s * (0.077 + j * 0.005), 0.083 - j * 0.052, 0);
        rod(leg, chitin, a, b, 0.004, 0.003);
        rod(leg, chitin, b, c, 0.003, 0.0011);
        legs.push(leg);
      }
    return { group, legs, node: 0, path: [] as number[], wait: 0 };
  });
  let version: Version = 'dawn',
    seed = 32,
    web: Web,
    buffer: T.BufferAttribute,
    yaw = 0,
    pitch = 0,
    distance = 3.08,
    reveal = !matchMedia('(prefers-reduced-motion: reduce)').matches,
    orbitTime = 0,
    focusX = 0,
    focusZ = 0,
    elapsed = 0,
    damage = 0,
    home = 0;
  let beads: { index: number; size: number; part: number }[] = [],
    backdrop: T.CanvasTexture | undefined;
  function weave() {
    const look = LOOKS[version];
    web = new Web(look, seed, 1);
    const randomDrop = random(seed);
    beads = [];
    const length = web.spiral.reduce((sum, i) => {
      const { a, b } = web.segments[i]!,
        p = web.position;
      return sum + Math.hypot(p[a * 3]! - p[b * 3]!, p[a * 3 + 1]! - p[b * 3 + 1]!);
    }, 0);
    const count = Math.min(poses.count, Math.round(length * look.dew));
    for (let i = 0; i < count; i++) {
      const index = web.spiral[Math.floor(randomDrop() * web.spiral.length)]!;
      const size = look.dropSize[0] + (look.dropSize[1] - look.dropSize[0]) * randomDrop() ** 3;
      const part = 0.1 + randomDrop() * 0.8,
        seg = web.segments[index]!;
      beads.push({ index, size, part });
      web.load[seg.a]! += size ** 3 * (1 - part);
      web.load[seg.b]! += size ** 3 * part;
    }
    web.weigh();
    web.settle();
    damage = 0;
    home = web.hub;
    geometry.instanceCount = beads.length;
    lines.geometry.dispose();
    lines.geometry = new T.BufferGeometry();
    buffer = new T.BufferAttribute(new Float32Array(web.segments.length * 6), 3).setUsage(T.DynamicDrawUsage);
    lines.geometry.setAttribute('position', buffer);
    silk.color.set(look.silk);
    sun.color.set(look.light);
    sun.intensity = look.lightPower;
    leaf.color.set(look.leaf);
    bark.color.set(look.bark).lerp(new T.Color(0xffe8c9), 0.67);
    backdrop?.dispose();
    backdrop = tex(800, 600, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 600);
      g.addColorStop(0, look.zenith);
      g.addColorStop(1, look.horizon);
      c.fillStyle = g;
      c.fillRect(0, 0, 800, 600);
      for (let i = 0; i < 330; i++) {
        const x = randomDrop() * 800,
          y = randomDrop() * 600,
          r = 9 + randomDrop() ** 2 * 99;
        const grad = c.createRadialGradient(x, y, 0, x, y, r);
        const color = i % 9 === 0 ? look.bokeh[i % look.bokeh.length]! : look.blots[i % look.blots.length]!;
        grad.addColorStop(0, color + '81');
        grad.addColorStop(0.65, color + '50');
        grad.addColorStop(1, color + '00');
        c.fillStyle = grad;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    });
    scene.background = backdrop;
    drops.material.uniforms.garden!.value = backdrop;
    drops.material.uniforms.sunlight!.value.fromArray(look.toLight).normalize();
    drops.material.uniforms.tint!.value.set(look.light);
    sun.position.fromArray(look.toLight).multiplyScalar(8);
    spiders.forEach((s, i) => {
      s.node = i ? web.segments[web.spiral[Math.floor(web.spiral.length * 0.6)]!]!.a : home;
      s.group.position.fromArray(web.position, s.node * 3);
      s.path = [];
      s.group.visible = !!look.spider;
    });
  }
  const choices = VERSIONS.map((v) =>
    btn(v.label, () => {
      reveal = false;
      focusX = 0;
      focusZ = 0;
      yaw = 0;
      pitch = 0;
      version = v.value;
      weave();
      mark();
    }),
  );
  function mark() {
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(VERSIONS[i]!.value === version)));
  }
  btn('New web', () => {
    seed++;
    weave();
  });
  instructions('Pluck the silk to call the spiders · Pull harder to snap a thread');
  weave();
  mark();
  const plane = new T.Plane(point(0, 0, 1), 0),
    target = new T.Vector3();
  drag({
    start: (x, y) => {
      reveal = false;
      const r = pointerRay(camera, x, y).ray,
        hit = web.pick(r.origin.x, r.origin.y, r.origin.z, r.direction.x, r.direction.y, r.direction.z, 0.02);
      if (!hit) return;
      web.grabbed = hit.node;
      for (const s of spiders) {
        s.path = web.path(s.node, hit.node);
        s.wait = 0;
      }
      target.fromArray(web.position, hit.node * 3);
      plane.constant = -target.z;
      web.target.set([target.x, target.y, target.z + 0.095]);
    },
    move: (x, y, dx, dy) => {
      if (web.grabbed < 0) {
        yaw = clamp(yaw - dx * 0.004, -1.45, 1.45);
        pitch = clamp(pitch + dy * 0.003, -0.55, 0.55);
        return;
      }
      if (pointerRay(camera, x, y).ray.intersectPlane(plane, target))
        web.target.set([target.x, target.y, target.z + 0.15]);
    },
    end: () => {
      web.grabbed = -1;
    },
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      reveal = false;
      distance = clamp(distance * Math.exp(e.deltaY * 0.001), 2.5, 5.9);
    },
    { passive: false },
  );
  const dst = new T.Vector3(),
    beadPosition = new T.Vector3(),
    delta = new T.Vector3();
  animate(renderer, scene, camera, (dt, seconds) => {
    elapsed += dt;
    web.wind = LOOKS[version].wind * (0.8 + 0.3 * Math.sin(elapsed * 0.78));
    web.step(dt, 7);
    damage += web.snapped.length;
    web.snapped.length = 0;
    let k = 0;
    for (const seg of web.segments) {
      if (!seg.alive) continue;
      const a = seg.a * 3, b = seg.b * 3;
      buffer.setXYZ(k++, web.position[a]!, web.position[a + 1]!, web.position[a + 2]!);
      buffer.setXYZ(k++, web.position[b]!, web.position[b + 1]!, web.position[b + 2]!);
    }
    buffer.needsUpdate = true;
    lines.geometry.setDrawRange(0, k);
    beads.forEach((d, i) => {
      const s = web.segments[d.index]!;
      beadPosition.fromArray(web.position, s.a * 3).lerp(dst.fromArray(web.position, s.b * 3), d.part);
      poses.setXYZW(i, beadPosition.x, beadPosition.y - d.size * 0.57, beadPosition.z, s.alive ? d.size : 0);
    });
    if (geometry.instanceCount) {
      poses.clearUpdateRanges();
      poses.addUpdateRange(0, geometry.instanceCount * 4);
      poses.needsUpdate = true;
    }
    for (const s of spiders) {
      const next = s.path[0] ?? s.node;
      dst.fromArray(web.position, next * 3);
      dst.z += 0.008;
      delta.copy(dst).sub(s.group.position);
      if (s.path.length) {
        const length = delta.length();
        if (length < 0.009) {
          s.node = next;
          s.path.shift();
        } else {
          s.group.position.addScaledVector(delta, Math.min(1, (dt * 0.46) / length));
          s.group.rotation.z = Math.atan2(-delta.x, delta.y);
        }
      } else s.group.position.copy(dst);
      s.legs.forEach(
        (l, i) => (l.rotation.z = s.path.length ? 0.11 * Math.sin(elapsed * 35 + (i * Math.PI) / 2) : 0),
      );
    }
    if (reveal) {
      orbitTime += seconds;
      const turn = smooth(0, 12, orbitTime);
      yaw = -1.32 * (1 - turn) - 0.12 * turn;
      focusX = -1.19 * (1 - turn);
      focusZ = 0.36 * (1 - turn);
      pitch = 0.07 * (1 - turn);
    }
    camera.position.set(focusX + Math.sin(yaw) * distance, pitch * distance, Math.cos(yaw) * distance);
    camera.lookAt(focusX, 0, focusZ);
    const zoom = Math.min(1, camera.aspect / 0.85);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    setReadout(damage ? damage + ' threads broken' : '');
  });
});

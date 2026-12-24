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
  run,
  smooth,
  tex,
  webgl,
} from '../shared/studio';
import { createLegs } from './legs';
import { createWebSound } from './sound';
import { walker, approach, repair, advance } from './travel';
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
  const fill=new T.DirectionalLight(0xfff3df,1.25);
  fill.position.set(3,4,4);
  scene.add(fill);
  const silk = new T.LineBasicMaterial({ color: 0xf6e8c7, transparent: true, opacity: 0.34 });
  const lines = new T.LineSegments(new T.BufferGeometry(), silk);
  lines.frustumCulled = false;
  scene.add(lines);
  // Droplets only translate and scale uniformly. Pack each pose into
  // four floats so no rotation matrix has to cross the bus per bead.
  const bead = new T.SphereGeometry(1, 12, 9);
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
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 beadPose;
        varying vec3 n,eye;
        varying vec2 center;
        varying float weight;
        void main(){
          vec4 origin=modelViewMatrix*vec4(beadPose.xyz,1.);
          vec4 clip=projectionMatrix*origin;
          center=clip.xy/clip.w*.5+.5;
          weight=smoothstep(.003,.013,beadPose.w);
          // Gravity elongates larger drops below the point where silk holds them.
          float stretch=1.+.26*weight;
          float taper=.98-.18*weight*position.y;
          vec3 shape=position*vec3(taper,stretch,taper);
          vec3 grad=normal/vec3(taper,stretch,taper);
          grad.y+=.18*weight*dot(normal.xz,normal.xz)/(taper*stretch);
          n=normalMatrix*grad;
          vec4 w=origin+modelViewMatrix*vec4(shape*beadPose.w,0.);
          eye=w.xyz;
          gl_Position=projectionMatrix*w;
        }`,
      fragmentShader: `uniform sampler2D garden;
        uniform vec3 sunlight,tint;
        varying vec3 n,eye;
        varying vec2 center;
        varying float weight;
        void main(){
          vec3 N=normalize(n),I=normalize(eye);
          vec3 L=normalize(mat3(viewMatrix)*sunlight);
          float facing=clamp(dot(-I,N),0.,1.);
          float fresnel=.02+.98*pow(1.-facing,5.);
          // The garden is a screen backdrop. Sample through both water interfaces
          // instead of reflecting a spherical map with a seam at grazing angles.
          vec3 inside=refract(I,N,1./1.333);
          vec3 exitNormal=normalize(N-2.*dot(N,inside)*inside);
          vec3 through=refract(inside,exitNormal,1.333);
          vec3 reflected=reflect(I,N);
          vec3 gardenLight=texture2D(garden,center+(through.xy-I.xy)*.19).rgb;
          vec3 sky=texture2D(garden,center+reflected.xy*.29).rgb;
          float glint=pow(max(0.,dot(reflected,L)),180.);
          float highlight=pow(max(0.,dot(reflected,normalize(vec3(.38,.75,.53)))),44.);
          float glimmer=pow(max(0.,dot(through,L)),110.);
          float crescent=smoothstep(.4,.91,-N.y)*(1.-smoothstep(.92,1.,-N.y));
          vec3 c=mix(gardenLight,sky+tint*.29,fresnel);
          c+=tint*(highlight*1.5+glint*2.6+glimmer*.65+crescent*.15);
          float alpha=clamp(.27+.22*weight+.34*fresnel+.48*highlight+.72*glint+.4*glimmer+.19*crescent,0.,.98);
          gl_FragColor=vec4(c,alpha);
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
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  bark.map = grain;
  bark.normalMap = normals;
  bark.normalScale.set(.76, .76);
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
    return { ...walker(group), poseLegs: createLegs(group,chitin,i===1) };
  });
  // Each preset has a different web topology. Dissolve the last composite over
  // the live scene, so even a second click mid-transition starts at the visible frame.
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = .9;
  let fadeTime = 0;
  const frame = { value: null as T.FramebufferTexture | null };
  const opacity = { value: 0 };
  const dissolve = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { frame, opacity },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Framebuffer pixels already include tone mapping and display encoding.
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D frame;
      uniform float opacity;
      varying vec2 vUv;
      void main(){gl_FragColor=vec4(texture2D(frame,vUv).rgb,opacity);}`,
  }));
  dissolve.visible = dissolve.frustumCulled = false;
  dissolve.renderOrder = 100;
  scene.add(dissolve);

  function finishFade() {
    dissolve.visible = false;
    frame.value?.dispose();
    frame.value = null;
  }
  function beginFade() {
    if (reducedMotion.matches) return finishFade();
    renderer.render(scene, camera);
    const snapshot = new T.FramebufferTexture(canvas.width, canvas.height);
    renderer.copyFramebufferToTexture(snapshot);
    frame.value?.dispose();
    frame.value = snapshot;
    fadeTime = 0;
    opacity.value = 1;
    dissolve.visible = true;
  }

  const seed = 32;
  let version: Version = 'dawn',
    web: Web,
    buffer: T.BufferAttribute,
    yaw = 0,
    pitch = 0,
    distance = 3.08,
    reveal = !reducedMotion.matches,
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
    // Distribute dew by available silk length. Short segments near the hub
    // cannot hold the same number of drops as the long outer turns.
    const [small,large]=look.dropSize;
    const spacing=1/look.dew;
    let gap=randomDrop()*spacing;
    for (const index of web.spiral) {
      const seg=web.segments[index]!;
      if(!seg.alive)continue;
      const length=seg.rest;
      while(gap<length && beads.length<poses.count){
        const size=(small+(large-small)*randomDrop()**3)*.75;
        if(gap>size && length-gap>size){
          const part=gap/length;
          beads.push({index,size,part});
          web.load[seg.a]!+=size**3*(1-part);
          web.load[seg.b]!+=size**3*part;
        }
        gap+=spacing*(.66+randomDrop()*.94);
      }
      if(beads.length===poses.count)break;
      gap-=length;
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
    fill.color.set(look.light);
    fill.intensity=.63*look.lightPower;
    leaf.color.set(look.leaf);
    bark.color.set(look.bark).lerp(new T.Color(0xeac39d), 0.51);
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
      s.part = 0;
      s.speed = 0;
      s.group.rotation.z = 0;
      s.poseLegs(web,0,0,true);
      s.group.visible = !!look.spider;
    });
  }
  const choices = VERSIONS.map((v) =>
    btn(v.label, () => {
      if (version === v.value) return;
      beginFade();
      version = v.value;
      weave();
      mark();
    }),
  );
  const speaker = btn('Sound', () => {});
  speaker.id = 'sound';
  const sound = createWebSound(speaker);
  // Where on the screen a point is heard.
  const heard = new T.Vector3();
  const side = (at: T.Vector3) => clamp(heard.copy(at).project(camera).x * 0.8, -0.9, 0.9);
  const taken = new T.Vector3();
  function mark() {
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(VERSIONS[i]!.value === version)));
  }
  instructions('Pluck the silk to call the spiders · Pull harder to snap a thread');
  weave();
  mark();
  const plane = new T.Plane(point(0, 0, 1), 0),
    target = new T.Vector3();
  drag({
    start: (x, y) => {
      finishFade();
      reveal = false;
      const r = pointerRay(camera, x, y).ray,
        hit = web.pick(r.origin.x, r.origin.y, r.origin.z, r.direction.x, r.direction.y, r.direction.z, 0.02);
      if (!hit) return;
      web.grabbed = hit.node;
      approach(web,spiders,hit.node);
      target.fromArray(web.position, hit.node * 3);
      taken.copy(target);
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
      finishFade();
      reveal = false;
      distance = clamp(distance * Math.exp(e.deltaY * 0.001), 2.5, 5.9);
    },
    { passive: false },
  );
  const dst = new T.Vector3(),
    beadPosition = new T.Vector3();
  animate(renderer, scene, camera, (dt, seconds) => {
    elapsed += dt;
    web.wind = LOOKS[version].wind * (0.8 + 0.3 * Math.sin(elapsed * 0.78));
    web.step(dt, 7);
    if (web.snapped.length) {
      const goal=web.grabbed>=0 ? web.grabbed : spiders.find(s=>s.path.length)?.path.at(-1);
      repair(web,spiders);
      if(goal!==undefined)approach(web,spiders,goal);
    }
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
      poses.setXYZW(i, beadPosition.x, beadPosition.y - d.size * .68, beadPosition.z, s.alive ? d.size : 0);
    });
    if (geometry.instanceCount) {
      poses.clearUpdateRanges();
      poses.addUpdateRange(0, geometry.instanceCount * 4);
      poses.needsUpdate = true;
    }
    spiders.forEach((s,i)=>{
      const travel=advance(web,s,spiders[1-i]!,dt);
      s.poseLegs(web,dt,travel);
    });
    // Keep the view registered while the two webs overlap. Release the
    // snapshot on a camera gesture or resize so it never stretches or trails.
    if (frame.value) {
      // Don't count time spent settling the new web against the visible fade.
      fadeTime += dt;
      opacity.value = 1 - smooth(0, duration, fadeTime);
      if (fadeTime >= duration || reducedMotion.matches ||
          canvas.width !== frame.value.image.width || canvas.height !== frame.value.image.height) finishFade();
    }
    if (reveal && !dissolve.visible) {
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
    sound.update(true, () => {
      const held = web.grabbed >= 0;
      if (held) dst.fromArray(web.position, web.grabbed * 3);
      return {
        time: elapsed,
        air: LOOKS[version].air,
        wind: LOOKS[version].wind,
        held,
        pull: held ? dst.distanceTo(taken) : 0,
        pan: held ? side(dst) : 0,
        broken: damage,
        steps: spiders.map((s) => ({ speed: s.speed, pan: side(s.group.position) })),
      };
    });
    setReadout(damage ? damage + ' threads broken' : '');
  });
});

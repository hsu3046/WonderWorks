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
  run,
  setReadout,
  smooth,
  webgl,
  tex,
} from '../shared/studio';
import { buildSilk, silkMaterials } from './silk';
import { near } from '../../shared/runtime/sound';
import { createSilkSound } from './sound';
import { period, phaseAt, stressAt, suspend } from './suspension';
import { createWeb } from './web';
import './style.css';

// The original macro lens leaves a narrow slice of silk in focus. Color and
// camera depth are captured together so the fibres only need one scene draw.
function macroLens(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const uniforms = {
    colorMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    texel: { value: new T.Vector2(1, 1) },
    focus: { value: 4.5 },
  };
  const lens = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      #include <packing>
      varying vec2 uv0;
      uniform sampler2D colorMap, depthMap;
      uniform vec2 texel;
      uniform float focus;
      void main(){
        float depth=texture2D(depthMap,uv0).x;
        float distanceToLens=-perspectiveDepthToViewZ(depth,0.1,40.0);
        float radius=clamp(abs(1.0-focus/distanceToLens)*27.0-.44,0.0,10.5);
        vec3 color=texture2D(colorMap,uv0).rgb;
        // A small circle of confusion fits inside a four-sample cross.
        // Reserve the full spiral for broad, out-of-focus highlights.
        if(radius>2.0) {
          for(int i=0;i<16;i++){
            float n=float(i)+0.5;
            vec2 offset=vec2(cos(n*2.39996),sin(n*2.39996))*sqrt(n/16.0)*radius*texel;
            color+=texture2D(colorMap,uv0+offset).rgb;
          }
          color/=17.;
        } else if(radius>.6) {
          vec2 stepUV=texel*radius*.79;
          color+=texture2D(colorMap,uv0+vec2(stepUV.x,0.)).rgb+texture2D(colorMap,uv0-vec2(stepUV.x,0.)).rgb;
          color+=texture2D(colorMap,uv0+vec2(0.,stepUV.y)).rgb+texture2D(colorMap,uv0-vec2(0.,stepUV.y)).rgb;
          color/=5.;
        }
        color*=1.-.65*dot(uv0-.5,uv0-.5);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const screen = new T.Scene();
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), lens));
  const screenCamera = new T.Camera(),
    buffer = new T.Vector2();
  return {
    focus: uniforms.focus,
    setDrawingBufferSize: (w: number, h: number, ratio: number) => {
      renderer.setDrawingBufferSize(w, h, ratio);
      renderer.getDrawingBufferSize(buffer);
      target.setSize(buffer.x, buffer.y);
      uniforms.texel.value.set(1 / buffer.x, 1 / buffer.y);
    },
    render: (scene: T.Scene) => {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, screenCamera);
    },
  };
}

run(() => {
  const renderer = webgl(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.1, 40);
  scene.background = new T.Color('#090807');
  const view = macroLens(renderer, camera),
    silk = buildSilk();
  const halo = tex(128, 128, (c) => {
    const glow = c.createRadialGradient(64, 64, 5, 64, 64, 64);
    glow.addColorStop(0, '#ffb34e96');
    glow.addColorStop(0.34, '#ff8a2646');
    glow.addColorStop(1, '#f7781800');
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 128);
  });
  // A staggered cluster in depth. The portrait composition keeps the action
  // between the header and controls as the outer cocoons leave the frame.
  const anchors = [
    [-0.29, 0.03, 0.2, 1, 0, 0.08],
    [1.14, -0.57, -0.42, 0.92, 0.79, -1.08],
    [-1.6, 0.92, -1.13, 0.89, -0.95, 1.36],
    [2.34, 0.85, -1.66, 0.97, 1.15, 1.5],
    [-2.32, -0.8, 0.88, 1.03, -1.17, -1.49],
    [0.36, 1.44, -2.1, 0.86, 0.12, 1.82],
    [-0.7, -1.44, -1.68, 0.93, -0.07, -1.83],
    [1.83, 0.34, 0.95, 0.8, 1.32, 0.12],
    [-1.43, -0.59, -0.45, 0.83, -0.95, -0.6],
  ] as const;
  const cocoons = anchors.map(([x, y, z, size, px, py], i) => {
    const support = new T.Group(),
      body = new T.Group();
    const mat = silkMaterials(silk.weave);
    const shell = mesh(body, silk.shell, mat.shell);
    const hairs = new T.LineSegments(silk.fibres, mat.strands);
    const bloom = new T.Sprite(
      new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false }),
    );
    bloom.scale.set(2.18, 3.32, 1);
    body.add(hairs, bloom);
    const motion = suspend(i * 1.71),
      web = createWeb(motion.tears);
    support.add(body, web.web);
    support.scale.setScalar(size);
    scene.add(support);
    return {
      x,
      y,
      z,
      px,
      py,
      body,
      support,
      mat,
      shell,
      hairs,
      bloom,
      motion,
      web,
      phase: (15.72 - (i * period) / 9 + period) % period,
      tappedAt: 0,
      age: 0,
      heat: 0,
      started: -Infinity,
      previousHeat: 0,
    };
  });
  const surfaces = cocoons.map((c) => c.shell);
  let time = 0,
    paused = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let offsetX = 0,
    offsetY = 0,
    magnification = 0,
    travel = 0,
    selected = cocoons[0]!;
  const target = new T.Vector3();
  let cut = true;
  const play = btn(paused ? 'Play' : 'Pause', () => pause(!paused));
  function pause(value: boolean) {
    paused = value;
    play.textContent = paused ? 'Play' : 'Pause';
    invalidate();
  }
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    magnification = clamp(magnification - event.deltaY * unit / 650, -0.35, 1);
    invalidate();
  }, { passive: false });
  function seek(value: number) {
    time = value;
    cut = true;
    for (const c of cocoons) {
      c.started = -Infinity;
    }
    invalidate();
  }
  btn('Replay', () => {
    offsetX = offsetY = magnification = 0;
    selected = cocoons[0]!;
    seek(0);
    pause(false);
  });
  const speaker = btn('Sound', () => {});
  speaker.id = 'sound';
  const sound = createSilkSound(speaker);
  const timeline = document.createElement('input');
  timeline.type = 'range';
  timeline.min = '0';
  timeline.max = String(period);
  timeline.step = '.01';
  timeline.setAttribute('aria-label', 'Cocoon animation (seconds)');
  let lastTick = -1;
  const clock = document.createElement('output');
  clock.setAttribute('aria-live', 'off');
  controls.append(timeline, clock);
  timeline.oninput = () => {
    pause(true);
    seek(timeline.valueAsNumber);
  };
  instructions('Tap to light a cocoon and release it · Drag to look around');
  function ignite(c: typeof selected) {
    if (!c.body.visible || c.age < 2.6 || c.age >= stressAt + c.motion.release || time - c.started < 8)
      return;
    selected = c;
    c.previousHeat = c.heat;
    c.started = time;
    c.tappedAt = c.age;
    pause(false);
  }
  drag({
    start: () => {
      travel = 0;
    },
    move: (_x, _y, dx, dy) => {
      travel += Math.hypot(dx, dy);
      if (travel < 5) return;
      offsetX = clamp(offsetX - dx * 0.004, -1, 1);
      offsetY = clamp(offsetY + dy * 0.004, -1, 1);
      invalidate();
    },
    end: (x, y) => {
      if (travel >= 5) return;
      const hits = pointerRay(camera, x, y).intersectObjects(surfaces, false);
      for (const hit of hits) {
        const c = cocoons.find((item) => item.shell === hit.object)!;
        if (c.body.visible) {
          ignite(c);
          break;
        }
      }
    },
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === ' ') {
      e.preventDefault();
      pause(!paused);
    }
    if (e.key === 'Enter') {
      const c = cocoons.find((item) => item.age > 2.6 && item.age < stressAt);
      if (c) ignite(c);
    }
  });
  const invalidate = animate(
    view,
    scene,
    camera,
    (frameTime, seconds) => {
      if (!paused) time += seconds;
      const portrait = 1 - smooth(0.52, 1.32, camera.aspect);
      const cycle = time % period;
      const turns = (cycle * 2 * Math.PI) / period;
      let brightest = cocoons[0]!,
        priority = -1;
      for (const c of cocoons) {
        const age = phaseAt((time + c.phase) % period, time - c.started, c.tappedAt);
        c.age = age;
        const dt = age - stressAt;
        const motion = c.motion.pose(dt);
        const arrival = 1 - smooth(0, 2.6, age);
        const x = T.MathUtils.lerp(c.x, c.px, portrait);
        const y = T.MathUtils.lerp(c.y, c.py, portrait);
        const sway = 0.07 * Math.sin(turns * 3 + c.phase) + 0.12 * arrival * Math.sin(age * 4);
        c.support.position.set(x + sway, y + 6 * arrival, c.z);
        c.support.rotation.z = 0.058 * Math.cos(turns * 3 + c.phase) + 0.042 * Math.sin(c.phase);
        c.body.position.set(motion.x, motion.y, 0);
        c.body.rotation.z = motion.angle;
        c.shell.rotation.y = c.hairs.rotation.y = 0.26 * Math.sin(turns * 2 + c.phase);
        c.body.visible = motion.y > -5 && age > 0.35;
        c.web.web.visible = dt < c.motion.release + 1.3 && age > 0.35;
        if (!c.body.visible && !c.web.web.visible) {
          c.heat = 0;
          continue;
        }
        const since = time - c.started;
        const fire = (smooth(12.7, 16.95, age) + 0.8 * Math.exp(-1.6 * since)) * (1 - smooth(1.25, 2.05, dt));
        c.heat = T.MathUtils.lerp(c.previousHeat, fire, smooth(0, 0.42, time - c.started));
        c.bloom.material.opacity = c.heat * 0.29;
        c.bloom.visible = c.heat > 0.015;
        const weight =
          (c === selected && since < 2.9 ? 3 : smooth(12.2, 16.1, age)) *
          (1 - smooth(c.motion.release + 0.08, c.motion.release + 0.65, dt));
        if (c.body.visible && weight > priority) {
          priority = weight;
          brightest = c;
        }
        c.mat.uniforms.heat.value = c.web.uniforms.heat.value = c.heat;
        c.web.uniforms.age.value = dt;
        c.web.uniforms.pose.value.set(motion.x, motion.y, motion.angle);
        c.web.leader.material.opacity = 0.6 * (1 - smooth(c.motion.release, c.motion.release + 1.2, dt));
      }
      // Diffuse spill between neighbours, strongest at the nearest threads.
      for (const c of cocoons) {
        if (!c.body.visible) continue;
        let ambient = 0;
        for (const other of cocoons)
          if (other !== c && other.heat > 0 && other.body.visible)
            ambient += other.heat / (1 + 0.48 * c.support.position.distanceToSquared(other.support.position));
        c.mat.uniforms.ambient.value = ambient;
      }
      // Rack focus smoothly onto the next lit shell. An explicit seek is an
      // immediate cut, so pausing never schedules extra frames to catch up.
      const focus = brightest;
      const ease = cut ? 1 : paused ? 0 : 1 - Math.exp(-3.8 * frameTime);
      cut = false;
      target.lerp(focus.support.position, ease);
      const mix = (wide: number, close: number) => T.MathUtils.lerp(wide, close, magnification);
      const zoom = mix(0.11 + 0.63 * portrait, 1);
      const z = mix(5.18 + portrait * 1.8, target.z + 3.18 + portrait * 1.26);
      const panX = offsetX * mix(1.4, 0.48),
        panY = offsetY * mix(1.16, 0.46);
      const aimX = target.x * zoom,
        aimY = target.y * zoom;
      camera.position.set(aimX + panX + 0.27 * Math.sin(turns), aimY + panY + 0.12 * Math.cos(turns), z);
      camera.lookAt(aimX + panX * 0.73, aimY + panY * 0.7, target.z);
      view.focus.value = z - target.z - 0.38;
      for (const c of cocoons) c.hairs.geometry = Math.abs(c.z - focus.z) < 0.75 ? silk.fibres : silk.far;
      const active = focus.age - stressAt;
      setReadout(
        active >= focus.motion.release
          ? 'Falling'
          : active >= focus.motion.first
            ? 'Silk breaking'
            : active >= 0
              ? 'Threads under tension'
              : 'Light inside the silk',
      );
      const at = paused && time === period ? period : cycle;
      const tick = Math.floor(at * 100);
      if (tick !== lastTick) {
        timeline.value = String(tick / 100);
        if (Math.floor(lastTick / 100) !== Math.floor(at))
          clock.textContent = '0:' + String(Math.floor(at)).padStart(2, '0') + ' / 0:26';
        lastTick = tick;
      }
      sound.update(!paused, () => ({
        time,
        husks: cocoons.map((c) => ({
          age: c.age,
          heat: c.heat,
          started: c.started,
          visible: c.body.visible,
          pan: clamp((c.support.position.x - camera.position.x) / 3, -0.8, 0.8),
          near: near(Math.max(0, camera.position.distanceTo(c.support.position) - 4), 2.2),
          tears: c.motion.tears,
        })),
      }));
    },
    6,
    () => !paused,
  );
});

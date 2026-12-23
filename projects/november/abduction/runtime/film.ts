// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { smoothEdges, warm } from '../../../shared/runtime/quality';
import { studyHidden } from './reference';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  animate,
  btn,
  canvas,
  clamp,
  controls,
  dimensions,
  instructions,
  point,
  random,
  setReadout,
  webgl,
} from './studio';

export type Shot = readonly [number, number, number, number, number, number, number];
export function track(camera: T.PerspectiveCamera, shots: readonly Shot[]) {
  const path = new T.CatmullRomCurve3(
    shots.map((s) => point(s[1], s[2], s[3])),
    false,
    'catmullrom',
    0.34,
  );
  const aim = new T.CatmullRomCurve3(
    shots.map((s) => point(s[4], s[5], s[6])),
    false,
    'catmullrom',
    0.34,
  );
  const target = new T.Vector3();
  return (time: number) => {
    let i = 1;
    while (i < shots.length - 1 && shots[i]![0] < time) i++;
    const prev = shots[i - 1]![0],
      next = shots[i]![0];
    const t = (i - 1 + clamp((time - prev) / (next - prev), 0, 1)) / (shots.length - 1);
    path.getPoint(t, camera.position);
    aim.getPoint(t, target);
    camera.position.y += 0.028 * Math.sin(time * 4.2) + 0.012 * Math.sin(time * 9.7);
    target.x += 0.036 * Math.sin(time * 1.22);
    camera.lookAt(target);
    camera.rotateZ(0.004 * Math.sin(time * 2.21));
  };
}
import { createScore } from '../../shared/score';

function ambience() {
  const score = createScore(new URL('../score.mp3', import.meta.url).href);
  let context: AudioContext | undefined,
    gain: GainNode | undefined,
    bass: OscillatorNode | undefined,
    hiss: GainNode | undefined;
  return {
    async enable(on: boolean) {
      if (!context && on) {
        context = new AudioContext();
        gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(context.destination);
        bass = context.createOscillator();
        bass.type = 'sine';
        bass.connect(gain);
        bass.start();
        const buf = context.createBuffer(1, context.sampleRate * 2, context.sampleRate),
          data = buf.getChannelData(0),
          rng = random(2);
        for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
        const noise = context.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        hiss = context.createGain();
        noise.connect(filter).connect(hiss).connect(gain);
        noise.start();
      }
      if (context) {
        if (on) await context.resume();
        else await context.suspend();
      }
    },
    update(time: number, playing: boolean) {
      if (!context || !bass || !gain || !hiss) return;
      score(context, time, playing);
      const now = context.currentTime,
        pressure = Math.max(0, 1 - Math.abs(time - 57) / 9);
      gain.gain.setTargetAtTime(playing ? 0.065 : 0, now, 0.12);
      bass.frequency.setTargetAtTime(47 + pressure * 53 + 2 * Math.sin(time * 0.43), now, 0.08);
      hiss.gain.setTargetAtTime(0.52 + pressure * 0.8, now, 0.15);
    },
  };
}

// EffectComposer otherwise resizes even the half-resolution halo pass
// to the drawing buffer. Keep the actual scene and lens at full resolution.
class SoftBloom extends UnrealBloomPass {
  override setSize(width: number, height: number) {
    super.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }
}

export function film(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  duration: number,
  paint: (time: number) => void,
  blackout: (time: number) => number,
  sceneTime: (time: number) => number,
) {
  // Reflectors draw the same scene again from a second camera. Update the
  // hierarchy once per sampled pose, including the incoming dissolve frame.
  scene.matrixWorldAutoUpdate = false;
  // Apply the viewer's offset after the authored pose, including both loop frames.
  const look = new T.Vector2();
  canvas.addEventListener('ww-look', (event) => {
    const { yaw, pitch } = (event as CustomEvent<{yaw: number; pitch: number}>).detail;
    look.set(yaw, pitch);
    renderedTime = undefined;
    invalidate();
  });
  const renderPose = (t: number) => {
    paint(t);
    const sensitivity = Math.min(1, camera.fov / 54);
    camera.rotateY(look.x * sensitivity);
    camera.rotateX(look.y * sensitivity);
    scene.updateMatrixWorld();
  };
  const renderer = webgl();
  renderer.toneMappingExposure = 0.92;
  const { w, h } = dimensions(),
    composer = new EffectComposer(renderer);
  smoothEdges(composer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new SoftBloom(new T.Vector2(w / 2, h / 2), 0.12, 0.28, 1.05));
  composer.addPass(new OutputPass());
  const lens = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      darkness: { value: 0 },
      time: { value: 0 },
      amount: { value: 0.032 },
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time,amount,darkness; varying vec2 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 p=v-.5;float r=dot(p,p);vec2 q=.5+p*(.988+.04*r);
      vec3 c=texture2D(tDiffuse,q).rgb;c.r=texture2D(tDiffuse,q+p*r*.0045).r;
      float n=hash(floor(v*vec2(1100.,720.))+floor(time*24.));
      c*=1.-.69*r;c+=(n-.5)*amount;c-=.008*(1.+sin(v.y*2100.));
      // Close the upper lid farther than the lower one. Screen space keeps
      // the soft edges aligned with the viewer as the camera rolls sideways.
      if(darkness>0.){
        float curve=p.x*p.x;
        float centre=darkness*(-.108+.09*curve);
        float gap=(1.-darkness)*(.62-.6*curve*darkness);
        float edge=gap-abs(p.y-centre);
        float lids=smoothstep(-.063,.063,edge);
        c*=lids*(1.-.24*darkness)*(1.-smoothstep(.93,1.,darkness));
      }
      gl_FragColor=vec4(c,1.);}`,
  });
  // The lens draws to the screen and leaves the tone-mapped buffer available for held frames.
  lens.needsSwap = false;
  let renderedTime: number | undefined;
  composer.addPass(lens);
  const overlay = document.getElementById('chrome');
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  let time = 0,
    playing = !document.body.dataset.wwWork && !reducedMotion.matches,
    soundOn = false;
  const sound = ambience();
  const toggle = () => {
    if (time >= duration) time = 0;
    playing = !playing;
    invalidate();
  };
  const play = btn('Pause', toggle);
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = '0';
  seek.max = String(duration);
  seek.step = '.05';
  seek.value = '0';
  seek.setAttribute('aria-label', 'Film time');
  controls.append(seek);
  seek.addEventListener('input', () => {
    time = Number(seek.value);
    invalidate();
  });
  const soundButton = btn('Sound off', async () => {
    const next = !soundOn;
    try {
      await sound.enable(next);
      soundOn = next;
      invalidate();
      soundButton.textContent = soundOn ? 'Sound on' : 'Sound off';
    } catch {
      instructions('Audio playback is unavailable in this browser.');
    }
  });
  const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const runtime = clock(duration);
  instructions('Space to pause · Scrub to explore the shot');
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && (e.target === canvas || e.target === document.body)) {
      e.preventDefault();
      toggle();
    }
  });
  const visibility = () => {
    if (soundOn)
      void sound.enable(!studyHidden()).catch(() => {
        soundOn = false;
        soundButton.textContent = 'Sound off';
      });
  };
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('study-visibility', visibility);
  const invalidate = animate(
    {
      prepare: () => {
        renderPose(sceneTime(time));
        return warm(renderer, scene, camera, composer.renderTarget2);
      },
      setDrawingBufferSize: (w, h, ratio) => {
        renderer.setDrawingBufferSize(w, h, ratio);
        // Composer uses physical pixels at its initial scale of one.
        composer.setSize(canvas.width, canvas.height);
        renderedTime = undefined;
      },
      render: () => {
        if (lens.uniforms.darkness!.value === 1) {
          renderer.clear();
          return;
        }
        const sampleTime = sceneTime(time);
        if (sampleTime === renderedTime) {
          lens.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
          return;
        }
        renderPose(sampleTime);
        composer.render();
        renderedTime = sampleTime;
      },
    },
    scene,
    camera,
    (_dt, wallSeconds) => {
      if (playing) {
        time = (time + wallSeconds) % duration;
      }
      if (Math.abs(seek.valueAsNumber - time) >= 0.025) seek.value = String(time);
      const label = time >= duration ? 'Replay' : playing ? 'Pause' : 'Play';
      if (play.textContent !== label) play.textContent = label;
      setReadout(clock(time) + ' / ' + runtime);
      lens.uniforms.time!.value = time % duration;
      const darkness = blackout(time);
      lens.uniforms.darkness!.value = darkness;
      // Pausing in the dark must leave the transport controls accessible.
      if (overlay) overlay.style.opacity = playing && darkness > 0 ? String(1 - darkness) : '';
      sound.update(time, playing && darkness < 1);
    },
    6,
    () => playing,
  );
}

export function downlight(
  parent: T.Object3D,
  color: number,
  power: number,
  x: number,
  y: number,
  z: number,
  spread = 1.21,
) {
  const light = new T.SpotLight(color, power, 17, spread, 0.64, 1.75);
  light.position.set(x, y, z);
  light.target.position.set(x, y - 5, z + 0.34);
  parent.add(light, light.target);
  return light;
}

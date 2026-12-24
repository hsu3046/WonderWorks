// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One projector for every film: transport, sound, the viewer's look and the lens.
// A film's own tricks, such as a blink or a tape loop, live in its folder as an Effect.
import * as T from 'three';
import { smoothEdges, warm } from '../../shared/runtime/quality';
import { studyHidden } from './reference';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createScore } from './score';
import { animate, btn, canvas, clamp, controls, dimensions, instructions, point, random, setReadout, webgl } from './studio';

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

export interface Sound {
  /** Address of the score, which follows the film clock. */
  score: string;
  /** Where the air noise is cut off, in hertz. */
  cutoff: number;
  /** Moments that ring once while the film plays: [seconds, hertz]. */
  cues?: readonly (readonly [number, number])[];
  /** The hum in hertz and the level of the air. A muted moment also stops the score. */
  at(time: number): { hum: number; air: number; ease?: number; muted?: boolean };
}
function ambience({ score: address, cutoff, cues = [], at }: Sound) {
  const score = createScore(address);
  let context: AudioContext | undefined,
    gain: GainNode | undefined,
    bass: OscillatorNode | undefined,
    hiss: GainNode | undefined;
  let previous = 0;
  function trigger(freq: number, level: number, length: number) {
    if (!context || !gain) return;
    const now = context.currentTime,
      osc = context.createOscillator(),
      env = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(level, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(env).connect(gain);
    osc.start();
    osc.stop(now + length + 0.05);
  }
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
        filter.frequency.value = cutoff;
        hiss = context.createGain();
        noise.connect(filter).connect(hiss).connect(gain);
        noise.start();
      }
      if (context) {
        if (on) await context.resume();
        else await context.suspend();
      }
    },
    update(time: number, running: boolean) {
      if (!context || !bass || !gain || !hiss) return;
      const { hum, air, ease = 0.15, muted = false } = at(time);
      const playing = running && !muted;
      score(context, time, playing);
      const now = context.currentTime;
      gain.gain.setTargetAtTime(playing ? 0.065 : 0, now, 0.12);
      bass.frequency.setTargetAtTime(hum, now, 0.08);
      hiss.gain.setTargetAtTime(air, now, ease);
      if (playing && time >= previous && time - previous < 0.4)
        for (const [at, freq] of cues) if (previous < at && time >= at) trigger(freq, 0.9, 1.35);
      previous = time;
    },
  };
}
// Composer resizes every pass to the full drawing buffer, even the half-resolution
// halo. Keep the actual scene and lens at full resolution.
class SoftBloom extends UnrealBloomPass {
  override setSize(width: number, height: number) {
    super.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }
}

export interface Projector {
  renderer: T.WebGLRenderer;
  /** Scene, halo and colour are in place. The lens follows whatever an effect adds. */
  composer: EffectComposer;
  /** Pose the scene at a moment of the film, with the viewer's look applied. */
  pose(time: number): void;
  reducedMotion: MediaQueryList;
}
export interface Effect {
  uniforms?: Record<string, T.IUniform>;
  /**
   * GLSL for the lens. `declare` sits before main. `warp` moves q, the sampled
   * point, `mix` changes the sampled colour c and `finish` runs over the grain.
   */
  glsl?: { declare?: string; warp?: string; mix?: string; finish?: string };
  /** Pose for the first frame. The current time by default. */
  first?(time: number): void;
  /** Before each frame, to set uniforms and page elements. */
  update?(time: number, playing: boolean): void;
  /** Draw a frame. The whole composer by default. */
  render?(time: number, lens: ShaderPass): void;
  /** The viewer looked around or the canvas changed size, so kept frames are stale. */
  refresh?(): void;
}
export interface Film {
  duration: number;
  paint(time: number): void;
  exposure: number;
  bloom: number;
  grain: number;
  sound: Sound;
  /** The set stands still: draw its shadows once and keep them for the whole film. */
  shadows?: boolean;
  effect?(projector: Projector): Effect;
}

export function film(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  { duration, paint, exposure, bloom, grain, sound: score, shadows = false, effect: create }: Film,
) {
  // Reflectors draw the same scene again from a second camera. Update the
  // hierarchy once per sampled pose, including the incoming dissolve frame.
  scene.matrixWorldAutoUpdate = false;
  // Apply the viewer's offset after the authored pose, including both loop frames.
  const look = new T.Vector2();
  canvas.addEventListener('ww-look', (event) => {
    const { yaw, pitch } = (event as CustomEvent<{ yaw: number; pitch: number }>).detail;
    look.set(yaw, pitch);
    effect.refresh?.();
    invalidate();
  });
  const pose = (t: number) => {
    paint(t);
    const sensitivity = Math.min(1, camera.fov / 54);
    camera.rotateY(look.x * sensitivity);
    camera.rotateX(look.y * sensitivity);
    scene.updateMatrixWorld();
  };
  const renderer = webgl();
  renderer.toneMappingExposure = exposure;
  if (shadows) Object.assign(renderer.shadowMap, { enabled: true, autoUpdate: false, needsUpdate: true });
  const { w, h } = dimensions(),
    composer = new EffectComposer(renderer);
  smoothEdges(composer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new SoftBloom(new T.Vector2(w / 2, h / 2), bloom, 0.28, 1.05));
  composer.addPass(new OutputPass());
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  const effect = create?.({ renderer, composer, pose, reducedMotion }) ?? {};
  const { declare = '', warp = '', mix = '', finish = '' } = effect.glsl ?? {};
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: grain } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time,amount; varying vec2 v;
      ${declare}
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 p=v-.5;float r=dot(p,p);vec2 q=.5+p*(.988+.04*r);
      ${warp}
      vec3 c=texture2D(tDiffuse,q).rgb;c.r=texture2D(tDiffuse,q+p*r*.0045).r;
      ${mix}
      float n=hash(floor(v*vec2(1100.,720.))+floor(time*24.));
      c*=1.-.69*r;c+=(n-.5)*amount;c-=.008*(1.+sin(v.y*2100.));
      ${finish}
      gl_FragColor=vec4(c,1.);}`,
  });
  // ShaderPass copies its uniforms, but an effect keeps hold of its own.
  Object.assign(lens.uniforms, effect.uniforms);
  composer.addPass(lens);
  let time = 0,
    playing = !document.body.dataset.wwWork && !reducedMotion.matches,
    soundOn = false;
  const sound = ambience(score);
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
  const runtime = clock(duration) + (Number.isInteger(duration) ? '' : String(duration % 1).slice(1));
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
        if (effect.first) effect.first(time);
        else pose(time);
        return warm(renderer, scene, camera, composer.renderTarget2);
      },
      setDrawingBufferSize: (w, h, ratio) => {
        renderer.setDrawingBufferSize(w, h, ratio);
        // Composer uses physical pixels at its initial scale of one.
        composer.setSize(canvas.width, canvas.height);
        effect.refresh?.();
      },
      render: () => {
        if (effect.render) return effect.render(time, lens);
        pose(time);
        composer.render();
      },
    },
    scene,
    camera,
    (_dt, wallSeconds) => {
      if (playing) time = (time + wallSeconds) % duration;
      if (Math.abs(seek.valueAsNumber - time) >= 0.025) seek.value = String(time);
      const label = time >= duration ? 'Replay' : playing ? 'Pause' : 'Play';
      if (play.textContent !== label) play.textContent = label;
      setReadout(clock(time) + ' / ' + runtime);
      lens.uniforms.time!.value = time % duration;
      effect.update?.(time, playing);
      sound.update(time, playing);
    },
    6,
    () => playing,
  );
}

// Integrate density inside a tapered volume. The edge dissolves into the surrounding air.
export function shaft(parent: T.Object3D, radius: number, height: number, color: number, strength: number) {
  const m = new T.ShaderMaterial({
    uniforms: {
      inverseWorld: { value: new T.Matrix4() },
      tint: { value: new T.Color(color) },
      strength: { value: strength },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      'varying vec3 local;void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 local;uniform mat4 inverseWorld;uniform vec3 tint;uniform float strength;
    void main(){vec3 eye=(inverseWorld*vec4(cameraPosition,1.)).xyz;vec3 d=normalize(local-eye);
      vec3 inv=1./(d+vec3(.000001));vec3 a=(-.5-eye)*inv,b=(.5-eye)*inv;
      vec3 lo=min(a,b),hi=max(a,b);float near=max(0.,max(lo.x,max(lo.y,lo.z))),far=min(hi.x,min(hi.y,hi.z));
      const int steps=14;
      float stepSize=max(0.,far-near)/float(steps),sum=0.;
      for(int i=0;i<steps;i++){vec3 p=eye+(near+(float(i)+.5)*stepSize)*d;float h=clamp(p.y+.5,0.,1.);
        float w=mix(.45,.19,h);float r=length(p.xz)/w;
        if(r>=1.) continue;
        float density=exp(-r*r*3.6)*(1.-smoothstep(.77,1.,r));
        float striae=.78+.22*sin(atan(p.z,p.x)*15.+sin(h*12.));
        sum+=density*striae*smoothstep(0.,.07,h)*(1.-smoothstep(.96,1.,h))*stepSize;}
      gl_FragColor=vec4(tint,clamp(sum*strength,0.,.83));}`,
  });
  const volume = new T.Mesh(new T.BoxGeometry(1, 1, 1), m);
  volume.scale.set(radius * 2, height, radius * 2);
  volume.onBeforeRender = () => {
    m.uniforms.inverseWorld!.value.copy(volume.matrixWorld).invert();
  };
  parent.add(volume);
  return volume;
}

// A lamp mounted under a ceiling sends its light into the room below the fixture.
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
/** Let a downlight cast the shadows of the set. */
export function shadows(light: T.SpotLight, size = 1024) {
  light.castShadow = true;
  light.shadow.mapSize.setScalar(size);
  light.shadow.camera.near = 0.06;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.018;
  light.shadow.radius = 2.4;
}
/** Opaque lit parts of a set that stands still. Lamps, glass and glows pass the light. */
export function solid(set: T.Object3D) {
  set.traverse((part) => {
    if (!(part instanceof T.Mesh) || !(part.material instanceof T.MeshStandardMaterial) || part.material.transparent) return;
    part.castShadow = part.receiveShadow = true;
  });
}

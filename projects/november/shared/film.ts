// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { studyHidden } from './reference';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SavePass } from 'three/addons/postprocessing/SavePass.js';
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
  material,
  point,
  random,
  setReadout,
  tex,
  webgl,
} from './studio';

export function surface(color: string, grit: number, seed: number, lines = false) {
  const rng = random(seed);
  const texture = tex(512, 512, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 35000; i++) {
      ctx.fillStyle =
        rng() < 0.55 ? 'rgba(0,0,0,' + rng() * 0.25 + ')' : 'rgba(230,221,201,' + rng() * 0.18 + ')';
      ctx.fillRect(rng() * 512, rng() * 512, 1 + rng() * grit, 1 + rng() * grit);
    }
    if (lines)
      for (let i = 0; i < 12; i++) {
        const x = rng() * 512;
        ctx.fillStyle = 'rgba(18,15,12,.13)';
        ctx.fillRect(x, 0, 0.4 + rng(), 512);
      }
  });
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  const m = material(0xffffff, 0.72, 0.18);
  m.map = texture;
  m.bumpMap = texture;
  m.bumpScale = 0.08;
  return m;
}
export function sign(text: string, bg: string, ink: string, w = 640, h = 160) {
  const map = tex(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + Math.round(h * 0.65) + 'px Helvetica Neue, Arial, sans-serif';
    c.fillText(text, w / 2, h * 0.53, w * 0.92);
  });
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}
export function wetFloor(
  scene: T.Scene,
  width: number,
  depth: number,
  x: number,
  z: number,
  y: number,
  tint: string,
  kind: 'asphalt' | 'flood' | 'puddles' = 'asphalt',
) {
  const flooded = kind === 'flood';
  const mirror = new Reflector(new T.PlaneGeometry(width, depth), {
    color: tint,
    textureWidth: 640,
    textureHeight: 448,
    clipBias: 0.005,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(x, y, z);
  // Perturb the projected scene at fixed world positions so puddles stay on the floor as the camera moves.
  const reflection = mirror.material as T.ShaderMaterial;
  const clock = { value: 0 };
  reflection.uniforms.rippleClock = clock;
  reflection.uniforms.waveSize = { value: flooded ? 0.008 : 0.0036 };
  reflection.vertexShader = reflection.vertexShader
    .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 floorPoint;')
    .replace('vUv = textureMatrix', 'floorPoint = position.xy; vUv = textureMatrix');
  reflection.fragmentShader = reflection.fragmentShader
    .replace(
      'varying vec4 vUv;',
      `varying vec4 vUv; varying vec2 floorPoint;
      uniform float rippleClock, waveSize;
      float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grain(a),grain(a+vec2(1,0)),f.x),mix(grain(a+vec2(0,1)),grain(a+1.),f.x),f.y);}`,
    )
    .replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',
      `vec2 p=floorPoint;
      float crest=sin(p.y*10. + 4.*noise(p*.8) + rippleClock);
      vec2 slope=vec2(noise(p*vec2(3.,13.))-.5, crest*.55 + noise(p*21.)-.5);
      vec2 uv=vUv.xy/vUv.w+slope*waveSize;
      vec4 base=texture2D(tDiffuse,uv)*.50 + texture2D(tDiffuse,uv+slope*waveSize*.8)*.25
        + texture2D(tDiffuse,uv-slope*waveSize*.8)*.25;`,
    );
  const update = (seconds: number) => {
    clock.value = flooded ? seconds * 1.4 : 0;
  };
  scene.add(mirror);
  if (kind === 'puddles') {
    reflection.transparent = true;
    reflection.depthWrite = false;
    reflection.fragmentShader = reflection.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `
      float wetness = noise(floorPoint*vec2(1.2,.54))*.58 + noise(floorPoint*3.6)*.26 + noise(floorPoint*14.)*.16;
      if(wetness<.44) discard;
      gl_FragColor.a = smoothstep(.44,.63,wetness)*.88;
      #include <tonemapping_fragment>`,
    );
    return update;
  }
  const rng = random(17);
  const film = tex(512, 512, (c) => {
    c.fillStyle = '#4c4c4c';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      const v = Math.floor(rng() * 120);
      c.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.3)';
      c.beginPath();
      c.ellipse(rng() * 512, rng() * 512, 1 + rng() * 20, 1 + rng() * 6, rng() * 0.6, 0, 2 * Math.PI);
      c.fill();
    }
  });
  film.wrapS = film.wrapT = T.RepeatWrapping;
  film.repeat.set(width / 5, depth / 5);
  const m = new T.MeshStandardMaterial({
    color: tint,
    map: film,
    transparent: true,
    opacity: flooded ? 0.28 : 0.6,
    roughness: 0.33,
    metalness: 0.45,
    depthWrite: false,
  });
  const skin = new T.Mesh(mirror.geometry, m);
  skin.rotation.copy(mirror.rotation);
  skin.position.copy(mirror.position);
  skin.position.y += 0.009;
  scene.add(skin);
  return update;
}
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
function ambience(train: boolean, fadeStart: number) {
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
        filter.frequency.value = train ? 850 : 1500;
        hiss = context.createGain();
        noise.connect(filter).connect(hiss).connect(gain);
        noise.start();
      }
      if (context) {
        if (on) await context.resume();
        else await context.suspend();
      }
    },
    update(time: number, playing: boolean, dissolve: number, burst: number) {
      if (!context || !bass || !gain || !hiss) return;
      const now = context.currentTime,
        pressure = train
          ? Math.max(0, 1 - Math.abs(time - 35) / 15, T.MathUtils.smoothstep(time, fadeStart - 2.9, fadeStart + 0.5))
          : Math.max(0, 1 - Math.abs(time - 57) / 9);
      gain.gain.setTargetAtTime(playing ? 0.065 : 0, now, 0.12);
      bass.frequency.setTargetAtTime(
        (train ? 41 : 47) + (pressure * (train ? 19 : 53) + 2 * Math.sin(time * 0.43)) * (1 - dissolve),
        now,
        0.08,
      );
      hiss.gain.setTargetAtTime(0.52 + pressure * 0.8 * (1 - dissolve) + burst * 1.1, now, burst ? 0.012 : 0.15);
      if (playing && time >= previous && time - previous < 0.4 && train) {
        for (const [at, freq] of [
          [23.8, 784],
          [24.2, 622],
          [27.7, 131],
          [35, 98],
        ])
          if (previous < at! && time >= at!) trigger(freq!, 0.9, 1.35);
      }
      previous = time;
    },
  };
}
// Keep the first three impacts on the crash zoom, then let tracking drift and
// briefly catch again. The last 0.4 seconds settle into the clean opening shot.
function tapeBurst(elapsed: number) {
  const hit = (at: number, width = 0.083) =>
    1 - T.MathUtils.smoothstep(Math.abs(elapsed - at), 0.018, elapsed < at ? 0.044 : width);
  const drift = T.MathUtils.smoothstep(elapsed, 0.53, 0.75) * (1 - T.MathUtils.smoothstep(elapsed, 1.91, 2.18));
  return Math.max(
    0.75 * hit(0.15), hit(0.4), 0.86 * hit(0.6),
    drift * (0.4 + 0.1 * Math.sin(17 * elapsed)),
    0.82 * hit(1.04, 0.23), hit(1.62, 0.16), 0.86 * hit(2.1),
  );
}

// Composer resizes every pass to the full drawing buffer, overriding its initial size.
class SoftBloom extends UnrealBloomPass {
  override setSize(width: number, height: number) {
    super.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }
}

export function film(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  duration: number,
  train: boolean,
  paint: (time: number) => void,
  loop: number | 'seamless' = 0,
  blackout?: (time: number) => number,
  sceneTime?: (time: number) => number,
) {
  const renderer = webgl();
  renderer.toneMappingExposure = train ? 1.04 : 0.92;
  const { w, h } = dimensions(),
    composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const Bloom = train ? SoftBloom : UnrealBloomPass;
  composer.addPass(new Bloom(new T.Vector2(w / 2, h / 2), train ? 0.16 : 0.12, 0.28, 1.05));
  composer.addPass(new OutputPass());
  // Direct loops need no second render or dissolve.
  const loopOverlap = typeof loop === 'number' ? loop : 0;
  const fadeStart = duration - loopOverlap;
  const fadeEnd = train && loopOverlap > 0.4 ? duration - 0.4 : duration;
  const repeat = loop === 'seamless' || loopOverlap > 0;
  const incoming = loopOverlap > 0 ? new SavePass(new T.WebGLRenderTarget(1, 1, { depthBuffer: false })) : null;
  if (incoming) {
    incoming.enabled = false;
    composer.addPass(incoming);
  }
  const lens = new ShaderPass({
    defines: train ? { TRAIN_LOOP: 1 } : {},
    uniforms: {
      tDiffuse: { value: null },
      opening: { value: null },
      dissolve: { value: 0 },
      burst: { value: 0 },
      darkness: { value: 0 },
      time: { value: 0 },
      amount: { value: train ? 0.043 : 0.032 },
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse,opening; uniform float time,amount,dissolve,burst,darkness; varying vec2 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 p=v-.5;float r=dot(p,p);vec2 q=.5+p*(.988+.04*r);
      float tear=0.;
      #ifdef TRAIN_LOOP
        if(burst>0.){
          float field=floor(time*48.);
          float band=hash(vec2(floor(v.y*23.),field));
          float line=hash(vec2(floor(v.y*480.),field));
          tear=smoothstep(.63,.96,band);
          q.x+=burst*((line-.5)*.009+tear*(band-.83)*.69);
        }
      #endif
      vec3 c=texture2D(tDiffuse,q).rgb;c.r=texture2D(tDiffuse,q+p*r*.0045).r;
      if(dissolve>0.){
        vec3 start=texture2D(opening,q).rgb;
        start.r=texture2D(opening,q+p*r*.0045).r;
        // Let the aisle emerge through the centre doors before the frame edges disappear.
        float blend=${train ? 'smoothstep(0.,1.,dissolve*1.4-.4*smoothstep(.01,.38,r))' : 'dissolve'};
        #ifdef TRAIN_LOOP
          if(burst>0.){
            // The aisle breaks through the doors, then the last pulse recalls the carriage.
            float echo=1.-step(.44,dissolve);
            blend=mix(blend,echo,burst*(.48+.48*tear));
            vec2 slip=vec2(.008+.018*tear,0.)*burst;
            c.b=texture2D(tDiffuse,q-slip).b;
            start.r=texture2D(opening,q+slip).r;
          }
        #endif
        c=mix(c,start,blend);
      }
      float n=hash(floor(v*vec2(1100.,720.))+floor(time*24.));
      #ifdef TRAIN_LOOP
        if(burst>0.){
          vec3 seed=fract(floor(vec3(v*vec2(390.,480.),time*48.))*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          float snow=fract((seed.x+seed.y)*seed.z);
          c+=burst*((snow-.5)*(.23+.58*tear)+.08*tear);
        }
      #endif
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
  if (incoming) lens.uniforms.opening!.value = incoming.renderTarget.texture;
  // A screen-only lens can reuse the last tone-mapped frame on a held shot.
  // No extra texture is needed. Dissolves own both buffers and cannot reuse it.
  const hold = !incoming && sceneTime;
  if (hold) lens.needsSwap = false;
  let renderedTime: number | undefined;
  composer.addPass(lens);
  const overlay = blackout ? document.getElementById('chrome') : null;
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  let time = 0,
    playing = !reducedMotion.matches,
    soundOn = false;
  const sound = ambience(train, fadeStart);
  let savedFrame = -1;
  let savedReducedMotion = false;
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
      setDrawingBufferSize: (w, h, ratio) => {
        renderer.setDrawingBufferSize(w, h, ratio);
        // Composer uses physical pixels at its initial scale of one.
        composer.setSize(canvas.width, canvas.height);
        renderedTime = undefined;
        savedFrame = -1;
      },
      render: () => {
        if (lens.uniforms.darkness!.value === 1) {
          renderer.clear();
          return;
        }
        if (incoming && time > fadeStart) {
          const speed = train ? 1.1 / loopOverlap : 1;
          if (time >= fadeEnd) {
            // Once the tape clears, render just the live cabin up to the wrap.
            paint((time - duration) * speed);
            composer.render();
            return;
          }
          // Reuse each 24 fps cabin frame while rain and tape distortion run at display rate.
          const frame = Math.floor((time - fadeStart) * 24);
          if (!train || frame !== savedFrame || savedReducedMotion !== reducedMotion.matches) {
            const sample = train ? fadeStart + frame / 24 : time;
            paint((sample - duration) * speed);
            incoming.enabled = true;
            lens.enabled = false;
            composer.renderToScreen = false;
            composer.render();
            composer.renderToScreen = true;
            lens.enabled = true;
            incoming.enabled = false;
            savedFrame = frame;
            savedReducedMotion = reducedMotion.matches;
          }
        }
        const sampleTime = hold ? hold(time) : time;
        if (hold && sampleTime === renderedTime) {
          lens.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
          return;
        }
        paint(sampleTime);
        composer.render();
        renderedTime = sampleTime;
      },
    },
    scene,
    camera,
    (_dt, wallSeconds) => {
      if (playing) {
        time = repeat ? (time + wallSeconds) % duration : Math.min(duration, time + wallSeconds);
        if (!repeat && time >= duration) playing = false;
      }
      if (Math.abs(seek.valueAsNumber - time) >= 0.025) seek.value = String(time);
      const label = time >= duration ? 'Replay' : playing ? 'Pause' : 'Play';
      if (play.textContent !== label) play.textContent = label;
      setReadout(clock(time) + ' / ' + runtime);
      const dissolve = incoming ? T.MathUtils.smoothstep(time, fadeStart, fadeEnd) : 0;
      const burst = train && dissolve > 0 && !reducedMotion.matches ? tapeBurst(time - fadeStart) : 0;
      lens.uniforms.burst!.value = burst;
      lens.uniforms.dissolve!.value = dissolve === 1 ? 0 : dissolve;
      lens.uniforms.time!.value = repeat ? time % duration : time;
      const darkness = blackout?.(time) ?? 0;
      lens.uniforms.darkness!.value = darkness;
      // Pausing in the dark must leave the transport controls accessible.
      if (overlay) overlay.style.opacity = playing && darkness > 0 ? String(1 - darkness) : '';
      sound.update(time, playing && darkness < 1, dissolve, burst);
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

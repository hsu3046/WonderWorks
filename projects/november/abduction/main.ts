// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { daylight, mesh, run, smooth } from '../shared/studio';
import { film, track } from '../shared/film';
import { paving } from './finish';
import { encounter } from './encounter';
import { blackout, duration, escape, opening } from './escape';
import { blink } from './blink';
import { station } from './station';
import { roadside } from './roadside';
import pasture from './pasture.webp';

run(async () => {
  const horizon = await new T.TextureLoader().loadAsync(pasture);
  horizon.colorSpace = T.SRGBColorSpace;
  horizon.wrapS = T.RepeatWrapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.08, 190);
  scene.fog = new T.FogExp2(0x605961, 0.022);
  const sky = mesh(
    scene,
    new T.SphereGeometry(155, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, land: { value: horizon } },
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform float clock;
    uniform sampler2D land;
    void main(){
      vec3 d=normalize(v);
      // The treeline sits on a distant cylinder. Only the high cloud layer
      // drifts, so the horizon stays registered during the camera move.
      vec2 ground = d.xz + cameraPosition.xz * (1.-smoothstep(.12,.48,d.y)) / 125.;
      float bearing=atan(dot(ground,vec2(.588,.809)),dot(ground,vec2(.809,-.588)));
      float high=smoothstep(.27,.64,d.y);
      vec2 uv=vec2(.5+bearing/3.141593+high*.00051*clock,.096+asin(d.y)*.89);
      // The dash exposes the back of the panorama. Hide its join in a
      // patch of open valley instead of mirroring the silhouettes.
      vec3 c=texture2D(land,uv).rgb;
      float seam=fract(uv.x+.5)-.5;
      if(abs(seam)<.062){
        vec3 valley=texture2D(land,vec2(.5+seam,uv.y)).rgb;
        c=mix(valley,c,smoothstep(.015,.062,abs(seam)));
      }
      c*=vec3(.52,.55,.67);
      c+=vec3(.009,.008,.014);
      c=mix(c,vec3(.017,.015,.026),smoothstep(.70,.94,d.y));
      vec3 mist=mix(vec3(.087,.078,.08),vec3(.109,.095,.109),smoothstep(.13,.6,d.x));
      c=mix(mist,c,smoothstep(-.018,.067,d.y));
      gl_FragColor=vec4(c,1.);}`,
    }),
  );
  const moon = daylight(scene, 0xb6bdd0, 0x3c332b, 0.72);
  moon.color.set(0xa5a9be);
  moon.intensity = 0.67;
  paving(scene);
  station(scene);
  roadside(scene);
  const playEncounter = encounter(scene);
  const move = track(camera, [
    opening,
    [8, -13.26, 1.65, 10.95, -0.77, 2.54, -0.51],
    [15, -8.67, 1.61, 7.59, 0.41, 2.03, 0.32],
    [23, 2.44, 1.66, 8.73, 4.32, 1.39, 2.13],
    [30, -6.16, 1.58, 1.69, -2.75, 1.53, -2.19],
    [38, 2.88, 1.61, 7.37, 3.92, 1.76, 0.68],
    [45, 8.5, 1.63, 3.89, 26, 2.54, 3.24],
    [52, 8.81, 1.73, 6.37, 26, 8.83, 4.28],
    [58, 9.14, 1.68, 7.77, 26, 8.69, 4.08],
    [65, 9.61, 1.63, 6.45, 27, 4.75, 4],
    [70, 10.32, 1.68, 10.32, 8.86, 2.91, -1.6],
  ]);
  film(scene, camera, {
    duration,
    exposure: 0.92,
    bloom: 0.12,
    grain: 0.032,
    shadows: true,
    effect: blink,
    sound: {
      score: new URL('./score.mp3', import.meta.url).href,
      cutoff: 1500,
      at(t) {
        const pressure = Math.max(0, 1 - Math.abs(t - 57) / 9);
        return { hum: 47 + pressure * 53 + 2 * Math.sin(t * 0.43), air: 0.52 + pressure * 0.8, muted: blackout(t) >= 1 };
      },
    },
    paint(t) {
      const focus = smooth(57.85, 60.32, t) * (1 - smooth(62.24, 64.32, t));
      move(t < 1 ? t * t * (2 - t) : Math.min(t, 65));
      camera.rotateX(0.192 * focus + 0.084 * smooth(62.23, 63.36, t) * (1 - smooth(63.36, 65.47, t)));
      const widening = escape(camera, t);
      const portrait = 1 - smooth(0.42, 0.96, camera.aspect);
      const fov =
        54 -
        focus * 16 +
        widening +
        6 * smooth(32, 37, t) * (1 - smooth(38, 42, t)) +
        7 * smooth(45, 51, t) * (1 - smooth(61, 67, t)) +
        29 * portrait;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      sky.position.copy(camera.position);
      // Keep the empty spot in the herd until the cut to black.
      const phase = (t % duration) * ((Math.PI * 2) / duration);
      sky.material.uniforms.clock!.value = (Math.sin(phase) * duration) / (2 * Math.PI);
      playEncounter(t);
    },
  });
});

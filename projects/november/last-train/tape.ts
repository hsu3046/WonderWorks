// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The platform tears like an old tape and the next loop's carriage breaks through.
import * as T from 'three';
import { SavePass } from 'three/addons/postprocessing/SavePass.js';
import type { Effect, Projector } from '../shared/film';
import { duration, fadeEnd, fadeStart, loopOverlap, tapeBurst } from './timing';

export const dissolveAt = (time: number) => T.MathUtils.smoothstep(time, fadeStart, fadeEnd);
export const burstAt = (time: number, reducedMotion: boolean) =>
  dissolveAt(time) > 0 && !reducedMotion ? tapeBurst(time - fadeStart) : 0;

export function tape({ composer, pose, reducedMotion }: Projector): Effect {
  const incoming = new SavePass(new T.WebGLRenderTarget(1, 1, { depthBuffer: false }));
  incoming.enabled = false;
  composer.addPass(incoming);
  const dissolve = { value: 0 }, burst = { value: 0 };
  let savedFrame = -1, savedReducedMotion = false;
  return {
    uniforms: { opening: { value: incoming.renderTarget.texture }, dissolve, burst },
    glsl: {
      declare: 'uniform sampler2D opening; uniform float dissolve,burst;',
      warp: `
      float tear=0.;
      if(burst>0.){
        float field=floor(time*48.);
        float band=hash(vec2(floor(v.y*23.),field));
        float line=hash(vec2(floor(v.y*480.),field));
        tear=smoothstep(.63,.96,band);
        q.x+=burst*((line-.5)*.009+tear*(band-.83)*.69);
      }`,
      mix: `
      if(dissolve>0.){
        vec3 start=texture2D(opening,q).rgb;
        start.r=texture2D(opening,q+p*r*.0045).r;
        // Let the aisle emerge through the centre doors before the frame edges disappear.
        float blend=smoothstep(0.,1.,dissolve*1.4-.4*smoothstep(.01,.38,r));
        if(burst>0.){
          // The aisle breaks through the doors, then the last pulse recalls the carriage.
          float echo=1.-step(.44,dissolve);
          blend=mix(blend,echo,burst*(.48+.48*tear));
          vec2 slip=vec2(.008+.018*tear,0.)*burst;
          c.b=texture2D(tDiffuse,q-slip).b;
          start.r=texture2D(opening,q+slip).r;
        }
        c=mix(c,start,blend);
      }
      if(burst>0.){
        vec3 seed=fract(floor(vec3(v*vec2(390.,480.),time*48.))*vec3(.1031,.103,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        float snow=fract((seed.x+seed.y)*seed.z);
        c+=burst*((snow-.5)*(.23+.58*tear)+.08*tear);
      }`,
    },
    update(time) {
      const amount = dissolveAt(time);
      burst.value = burstAt(time, reducedMotion.matches);
      dissolve.value = amount === 1 ? 0 : amount;
    },
    render(time, lens) {
      if (time > fadeStart) {
        const speed = 1.1 / loopOverlap;
        if (time >= fadeEnd) {
          // Once the tape clears, render just the live cabin up to the wrap.
          pose((time - duration) * speed);
          composer.render();
          return;
        }
        // Reuse each 24 fps cabin frame while rain and tape distortion run at display rate.
        const frame = Math.floor((time - fadeStart) * 24);
        if (frame !== savedFrame || savedReducedMotion !== reducedMotion.matches) {
          const sample = fadeStart + frame / 24;
          pose((sample - duration) * speed);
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
      pose(time);
      composer.render();
    },
    refresh() {
      savedFrame = -1;
    },
  };
}

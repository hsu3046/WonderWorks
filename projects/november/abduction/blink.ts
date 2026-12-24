// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The film ends on closing eyelids, and holds one pose while they shut.
import type { Effect, Projector } from '../shared/film';
import { blackout, sceneTime } from './escape';

export function blink({ renderer, composer, pose }: Projector): Effect {
  const darkness = { value: 0 };
  const overlay = document.getElementById('chrome');
  let rendered: number | undefined;
  return {
    uniforms: { darkness },
    glsl: {
      declare: 'uniform float darkness;',
      finish: `
      // Close the upper lid farther than the lower one. Screen space keeps
      // the soft edges aligned with the viewer as the camera rolls sideways.
      if(darkness>0.){
        float curve=p.x*p.x;
        float centre=darkness*(-.108+.09*curve);
        float gap=(1.-darkness)*(.62-.6*curve*darkness);
        float edge=gap-abs(p.y-centre);
        float lids=smoothstep(-.063,.063,edge);
        c*=lids*(1.-.24*darkness)*(1.-smoothstep(.93,1.,darkness));
      }`,
    },
    first: (time) => pose(sceneTime(time)),
    update(time, playing) {
      darkness.value = blackout(time);
      // Pausing in the dark must leave the transport controls accessible.
      if (overlay) overlay.style.opacity = playing && darkness.value > 0 ? String(1 - darkness.value) : '';
    },
    render(time, lens) {
      if (darkness.value === 1) {
        renderer.clear();
        return;
      }
      // The lens draws to the screen and leaves the tone-mapped buffer available for held frames.
      lens.needsSwap = false;
      const sample = sceneTime(time);
      if (sample === rendered) {
        lens.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
        return;
      }
      pose(sample);
      composer.render();
      rendered = sample;
    },
    refresh() {
      rendered = undefined;
    },
  };
}

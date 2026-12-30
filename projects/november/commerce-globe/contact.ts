// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RenderPipeline, type Node, type WebGPURenderer } from 'three/webgpu';
import {
  Fn,
  cross,
  float,
  floor,
  getViewPosition,
  max,
  mix,
  normalize,
  pass,
  rtt,
  screenCoordinate,
  screenSize,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec4,
} from 'three/tsl';

const reach = 0.7, // metres
  taps = 10,
  tile = 5;

/**
 * Draws the scene and darkens the places where two things meet: the feet of the rails,
 * folds of cloth, piles at the waterline. The shade comes from the depth of the finished
 * picture (after McGuire and others, "Scalable Ambient Obscurance"), so nothing is drawn twice.
 */
export function contactShade(renderer: WebGPURenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const view = pass(scene, camera, { samples: renderer.samples });
  const color = view.getTextureNode(),
    depth = view.getTextureNode('depth');
  const inverse = uniform(camera.projectionMatrixInverse),
    lens = uniform(new T.Vector2()),
    amount = uniform(1);
  // Half the width and height will do. Reading the full depth, with its several samples
  // in each pixel, would take twice as long as this small copy.
  const half = { resolutionScale: 0.5, depthBuffer: false };
  // The full picture rarely divides evenly by two. Name the very pixel that each small one copies,
  // and measure from there, or a slanting floor shades itself in stripes.
  const pixels = uniform(new T.Vector2(1, 1));
  const middle = (at: Node<'vec2'>) => floor(at.mul(screenSize)).add(0.5);
  const origin = (at: Node<'vec2'>) =>
    floor(middle(at).sub(0.25).div(screenSize).mul(pixels)).add(0.5).div(pixels);
  const relief = rtt(vec4(depth.sample(origin(uv())).r, 0, 0, 1), null, null, {
    ...half,
    type: T.FloatType,
    format: T.RedFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  const place = (at: Node<'vec2'>) =>
    getViewPosition(origin(at), relief.sample(middle(at).div(screenSize)).r, inverse);
  // The second channel keeps the distance for the blur.
  const grain = rtt(
    Fn(() => {
      const here = uv();
      const p = place(here).toVar();
      const away = p.z.negate().toVar();
      // Of the two neighbours on each axis, the nearer in depth lies on the same surface.
      const pixel = vec2(1).div(screenSize);
      const slant = (step: Node<'vec2'>) => {
        const a = place(here.add(step)).sub(p).toVar(),
          b = p.sub(place(here.sub(step))).toVar();
        return a.z.abs().lessThan(b.z.abs()).select(a, b);
      };
      const right = slant(vec2(pixel.x, 0)),
        down = slant(vec2(0, pixel.y));
      const normal = normalize(cross(down, right)).toVar();
      // Each pixel of a small tile turns the spiral by another angle. The blur averages one tile.
      const cell = floor(screenCoordinate.xy).mod(tile);
      const turn = cell.x.mul(7).add(cell.y.mul(5)).mod(tile * tile).div(tile * tile);
      // Close to the lens the spiral covers less of the scene instead of more of the picture.
      const radius = away.mul(0.3).div(lens.y).min(reach).toVar();
      const scale = lens.mul(radius).div(away).div(2);
      const sum = float(0).toVar();
      for (let i = 0; i < taps; i++) {
        const angle = turn.mul(2 * Math.PI).add(i * 2.39996);
        const offset = vec2(angle.cos(), angle.sin()).mul(scale).mul(turn.add(i).div(taps));
        const v = place(here.add(offset)).sub(p).toVar();
        const far = v.dot(v).toVar();
        const near = far.div(radius.mul(radius)).oneMinus().max(0);
        const lean = v.dot(normal).sub(away.mul(0.0025).add(0.008));
        sum.addAssign(near.mul(near).mul(near).mul(lean.div(far.add(0.01)).max(0)));
      }
      // Sunlight still reaches a corner, so even the narrowest keeps a third of its colour.
      // Small and far away the shade would only flicker.
      const open = sum.mul(radius).mul(-5 / taps).exp();
      return vec4(mix(open.max(0.34), 1, smoothstep(16, 34, away)), away, 0, 1);
    })(),
    null,
    null,
    half,
  );
  const smooth = rtt(
    Fn(() => {
      const here = uv(),
        pixel = vec2(1).div(screenSize);
      const away = grain.sample(here).g.toVar();
      const sum = float(0).toVar(),
        weight = float(0).toVar();
      const edge = (tile - 1) / 2;
      for (let x = -edge; x <= edge; x++)
        for (let y = -edge; y <= edge; y++) {
          const near = grain.sample(here.add(pixel.mul(vec2(x, y)))).toVar();
          const same = max(near.g.sub(away).abs().div(away.mul(0.03).add(0.03)).oneMinus(), 0.001).toVar();
          sum.addAssign(near.r.mul(same));
          weight.addAssign(same);
        }
      return vec4(sum.div(weight), 0, 0, 1);
    })(),
    null,
    null,
    half,
  );
  const pipeline = new RenderPipeline(renderer);
  pipeline.outputNode = vec4(color.rgb.mul(mix(1, smooth.r, amount)), 1);
  return {
    compile: () => view.compileAsync(renderer),
    render() {
      const { elements } = camera.projectionMatrix;
      lens.value.set(elements[0]!, elements[5]!);
      renderer.getDrawingBufferSize(pixels.value);
      pipeline.render();
    },
    /** Go on without the shade. */
    drop() {
      amount.value = 0;
      relief.autoUpdate = grain.autoUpdate = smooth.autoUpdate = false;
    },
  };
}

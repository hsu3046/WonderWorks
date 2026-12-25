// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Picture quality that every Three.js work needs: smooth edges behind post-processing
// and a first frame that does not freeze the page.
import type {Camera, Object3D, WebGLRenderer, WebGLRenderTarget} from 'three';
import type {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';

/** The samples, up to four, that this device can give a buffer of one format. None of them is certain for half floats. */
export function samplesFor(renderer: WebGLRenderer, format: 'RGBA16F' | 'RGBA8'): number {
  const gl = renderer.getContext();
  if (!('getInternalformatParameter' in gl)) return 0;
  const counts = gl.getInternalformatParameter(gl.RENDERBUFFER, gl[format], gl.SAMPLES) as Int32Array | null;
  return counts?.find(count => count <= 4) ?? 0;
}

/**
 * How many samples an off-screen scene buffer should use. The canvas's own `antialias`
 * never reaches such a buffer. Phones keep their frame rate: their pixels are finer.
 */
export function edgeSamples(renderer: WebGLRenderer, width = innerWidth): number {
  if (width <= 650) return 0;
  // Some devices render to half-float buffers but cannot multisample them.
  return samplesFor(renderer, renderer.extensions.has('EXT_color_buffer_float') ? 'RGBA16F' : 'RGBA8');
}

/**
 * Smooth the edges of a composed scene. A composer swaps two buffers, and an odd number of
 * swaps would put the scene in the other one on alternate frames. Starting every frame from
 * the same buffer lets one of them carry the samples, which halves the memory.
 */
export function smoothEdges(composer: EffectComposer, samples = edgeSamples(composer.renderer)): void {
  if (!samples) return;
  const {renderTarget1: plain, renderTarget2: scene} = composer, render = composer.render.bind(composer);
  scene.samples = samples;
  composer.render = delta => {
    composer.readBuffer = scene;
    composer.writeBuffer = plain;
    render(delta);
  };
}

/** Wait for the GPU without blocking the page. */
export async function settled(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  while (!gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED)
    await new Promise(resolve => setTimeout(resolve, 10));
  gl.deleteSync(fence);
}

function within<R>(renderer: WebGLRenderer, target: WebGLRenderTarget | null, draw: () => R): R {
  const current = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  try { return draw(); }
  finally { renderer.setRenderTarget(current); }
}

/**
 * Compile a scene's shaders without blocking the page. Pass the buffer the scene is drawn
 * into: Three.js builds different programs for a buffer and for the canvas, so preparing
 * for the wrong one compiles everything twice.
 */
export async function compile(renderer: WebGLRenderer, scene: Object3D, camera: Camera, target: WebGLRenderTarget | null = null): Promise<void> {
  await within(renderer, target, () => renderer.compileAsync(scene, camera));
  // Three.js questions each program on first use. Between draws every question waits for the
  // GPU to finish the previous one, so ask them all while it is idle.
  for (const program of renderer.info.programs ?? []) {
    program.getUniforms();
    program.getAttributes();
  }
}

/**
 * Compile a finished scene and draw it once, still without blocking the page, so that its
 * first real frame arrives on time. Set the camera and visibility for that frame first.
 */
export async function warm(renderer: WebGLRenderer, scene: Object3D, camera: Camera, target: WebGLRenderTarget | null = null): Promise<void> {
  await compile(renderer, scene, camera, target);
  // Some drivers finish compiling only when a program first draws. Shadows have programs of
  // their own, and works that update them by hand may not have asked for them yet.
  const {needsUpdate} = renderer.shadowMap;
  renderer.shadowMap.needsUpdate = true;
  try { within(renderer, target, () => renderer.render(scene, camera)); }
  finally { renderer.shadowMap.needsUpdate = needsUpdate; }
  await settled(renderer.getContext() as WebGL2RenderingContext);
}

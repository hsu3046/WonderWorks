// SPDX-License-Identifier: GPL-3.0-only
import { Scene } from 'three';
import { flightShadows } from './shadows.ts';

// Concurrent visitors share the in-flight result. Only a failure allows a new attempt.
export function cachedLoad<T>(build: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  function load() {
    return (pending ??= build().catch((error) => {
      pending = undefined;
      throw error;
    }));
  }
  return {
    load,
    get current() {
      return pending;
    },
  };
}

export function worldLoader<T>(build: (scene: Scene, wings: ReturnType<typeof flightShadows>) => Promise<T>) {
  return cachedLoad(async () => {
    // Promise.all may reject while other assets are still arriving. Late jobs
    // can only populate their own unrendered scene and shadow pass.
    const scene = new Scene();
    const wings = flightShadows();
    const contents = await build(scene, wings);
    return { scene, wings, contents };
  });
}

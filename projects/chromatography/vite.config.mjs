// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {defineConfig} from 'vite';

// runtime/ is a symlink in Wonderworks. Always resolve Three.js from this
// work so a standalone source build and a linked checkout use one renderer.
export default defineConfig({
  resolve:{dedupe:['three']},
  // The offline edition embeds one ES module. Three.js stays local.
  build:{modulePreload:false,target:'es2022'},
  cacheDir:'node_modules/.vite-chromatography',
});

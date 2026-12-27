// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { defineConfig } from 'vite';
export default defineConfig({
  cacheDir: 'node_modules/.vite-plush-parlor',
  build: { target:'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 3200 },
});

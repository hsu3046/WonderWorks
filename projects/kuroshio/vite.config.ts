// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { defineConfig } from 'vite';

// Local drafts may share one dependency directory. Keep the optimizer metadata
// specific to this module graph when another artwork starts on a different port.
export default defineConfig({
  cacheDir: 'node_modules/.vite-kuroshio',
});

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { defineConfig } from 'vite';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const entries = readdirSync('.', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !['node_modules', 'dist', 'public'].includes(entry.name))
  .map((entry) => resolve(entry.name, 'index.html'))
  .filter((path) => existsSync(path));

// The same config works in a single-work source download and in the collection.
export default defineConfig({ base: './', build: { rollupOptions: { input: entries } } });

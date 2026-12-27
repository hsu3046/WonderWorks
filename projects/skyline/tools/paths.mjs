// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// In a source archive, keep derived files inside the extracted project.
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const collection=existsSync(resolve(root,'../../docs/COLLECTION.md')) &&
  existsSync(resolve(root,'../../projects/shared/runtime/quality.ts'))
export const base=resolve(root,collection?'../../local-assets/skyline':'output')
export const delivery=resolve(base,'delivery')
export const rawModels=resolve(process.env.SKYLINE_MODELS || resolve(base,'models'))

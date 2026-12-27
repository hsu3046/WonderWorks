// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'

// Keep the large text inputs compressed in Git. The source ZIP and the
// upstream MPFB directory use plain OBJ/JSON and compressed target files.
export function modelInput(directory,name) {
  const file=resolve(directory,name)
  if(name.endsWith('.gz')||existsSync(file))return readFileSync(file)
  return gunzipSync(readFileSync(file+'.gz'))
}

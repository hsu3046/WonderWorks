// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A standalone export stores the same files as data URLs beside the module.
const packed = globalThis.document?.querySelector('#assets')?.textContent
const files: Record<string,string> = packed ? JSON.parse(packed) : {}
export const asset = (path:string) => files[path] ?? './'+path

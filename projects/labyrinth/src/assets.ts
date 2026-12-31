// SPDX-License-Identifier: GPL-3.0-only
// The portable export embeds exactly the assets used by the server edition.
export function asset(path:string) {
  const site = globalThis as typeof globalThis & { minosFiles?:Record<string,string> }
  return site.minosFiles?.[path] ?? './'+path
}

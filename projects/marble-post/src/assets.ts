// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The ordinary build is relative to the gallery subdirectory. In the
// portable HTML, the packer supplies local object URLs for these same files.
declare global {
  interface Window {
    marblePostFiles?: Record<string, string>;
  }
}
export const asset = (name: string) => window.marblePostFiles?.[name] ?? import.meta.env.BASE_URL + name;

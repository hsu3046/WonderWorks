// SPDX-License-Identifier: GPL-3.0-only
// On the web all assets are local relative URLs. The portable export supplies
// the same bytes as blob URLs so the gallery can also open from file://.
declare global {
  interface Window {
    museumCompact?: boolean;
    museumFiles?: Record<string, string>;
  }
}
export const file = (path: string) => window.museumFiles?.[path] ?? './' + path;

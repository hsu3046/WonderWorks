// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Vite gives every picture, data file and song a hashed address, so browsers can keep them.
const files = import.meta.glob('./assets/*', { eager: true, query: '?url', import: 'default' });
export const asset = name => {
  const url = files['./assets/' + name];
  if (!url) throw new Error('Missing asset ' + name);
  return url;
};

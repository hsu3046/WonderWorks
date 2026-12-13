// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export function studyHidden() {
  return document.hidden || (document.body.dataset.wwWork !== 'tension' && !!document.querySelector('#ww-guide[open]'));
}

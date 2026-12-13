// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {buildValleyRows} from './gen.js';

self.onmessage = ({data: {start, end}}) => {
  const rows = buildValleyRows(start, end);
  self.postMessage(rows, Object.values(rows).map(row => row.buffer));
};

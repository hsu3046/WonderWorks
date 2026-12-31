// SPDX-License-Identifier: GPL-3.0-only
import {existsSync} from 'node:fs';

// A standalone work can be explored before its optional film is supplied.
const filmed=existsSync(new URL('./public/karst/tour.mp4',import.meta.url));
export default {
  define:{'import.meta.env.VITE_KARST_REEL':JSON.stringify(filmed?'yes':'no')},
};

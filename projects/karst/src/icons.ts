// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// All controls use the same 24-unit grid, round terminals and one stroke weight.
const shapes = {
  play:'<path d="M6.5 4.6a.8.8 0 0 1 1.2-.7l12 7.4a.84.84 0 0 1 0 1.4l-12 7.4a.8.8 0 0 1-1.2-.7z" fill="currentColor" stroke="none"/>',
  pause:'<rect x="6.25" y="4.5" width="3.75" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="3.75" height="15" rx="1" fill="currentColor" stroke="none"/>',
  muted:'<path d="M3 9h4l5-4.5v15L7 15H3zM16 9.5l5 5m0-5-5 5"/>',
  volume:'<path d="M3 9h4l5-4.5v15L7 15H3zM15.6 8.1c2.1 2 2.1 5.8 0 7.8M18.6 5.1c3.8 3.6 3.8 10.2 0 13.8"/>',
  camera:'<path d="M4 7.5h3.1l1.6-3h6.6l1.6 3H20a1.8 1.8 0 0 1 1.8 1.8v9a1.8 1.8 0 0 1-1.8 1.8H4a1.8 1.8 0 0 1-1.8-1.8v-9A1.8 1.8 0 0 1 4 7.5Z"/><circle cx="12" cy="13.2" r="4"/>',
  gear:'<path d="m10 2-.6 2.15-1.75.77-2.06-.97-2.73 2.82.95 2.02-.72 1.7-2.07.65v3.66l2.17.67.72 1.68-.94 2.02 2.73 2.73 2.02-.99 1.75.73.65 2.21h3.8l.63-2.14 1.65-.71 2.15.94 2.73-2.76-.95-2.04.73-1.69 2.12-.61v-3.89l-2.12-.62-.73-1.71.95-2.01-2.73-2.76-2.12.92-1.72-.7L13.8 2Z" transform="translate(1 .1) scale(.92)"/><circle cx="12" cy="12" r="3.55"/>',
  lamp:'<g transform="rotate(42 12 12)"><path d="M7 5.7h10v4L14.8 12v8c0 1.1-.65 1.5-1.6 1.5h-2.4c-.95 0-1.6-.4-1.6-1.5v-8L7 9.7zM7.2 9.3h9.6M12 13v2"/><path class="rays" d="M12 1.1v1.85M6.7 1.55l1.1 1.6m9.5-1.6-1.1 1.6"/></g>',
  close:'<path d="m5.5 5.5 13 13m0-13-13 13"/>',
  expand:'<path d="M3.5 9V3.5H9m6 0h5.5V9M3.5 15v5.5H9m6 0h5.5V15"/>',
  shrink:'<path d="M9 3.5V9H3.5m17 0H15V3.5M9 20.5V15H3.5m17 0H15v5.5"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  up:'<path d="m5 11 7-7 7 7m-7-7v16"/>',
  down:'<path d="m5 13 7 7 7-7m-7 7V4"/>',
  repeat:'<path d="M3 10a9 9 0 1 1 1.3 7M3 4v6h6"/>',
  compass:'<path d="m4 19 6-10 10-5-5 10zM10 9l5 5"/>',
  book:'<path d="M2.5 4.5C6 4 9.3 4.5 12 6.8c2.8-2.3 6.1-2.8 9.5-2.3V18C18 17.3 15 18 12 20.1c-3-2.1-6-2.8-9.5-2.1zM12 6.8v13.3"/>',
  eye:'<path d="M1.7 12q10.3-15.7 20.6 0-10.3 15.7-20.6 0z"/><circle cx="12" cy="12" r="3.5"/>',
  drop:'<path d="M5 14C5 10 12 2 12 2s7 8 7 12a7 7 0 0 1-14 0Z"/><path d="M9 14a3.5 3.5 0 0 0 3 3.5"/>',
  route:'<path d="M2 12q2.5-4 5 0t5 0 5 0 5 0M2 17q2.5-4 5 0t5 0 5 0 5 0"/>',
  hide:'<path d="M2 12q10-14 20 0-10 14-20 0zM4 3l16 18"/><circle cx="12" cy="12" r="3.2"/>',
  forward:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  cursor:'<path d="M4.3 3.2 20 12l-7 1-4 7z"/>',
  manual:'<path d="M5 10V7l3-1 1 2v4-8a1.5 1.5 0 0 1 3 0v7-9a1.5 1.5 0 0 1 3 0v9-6a1.5 1.5 0 0 1 3 0v7-3a1.5 1.5 0 0 1 3 0v6c0 5-3.2 7.1-7.5 7.1-4.2 0-6.5-2.1-8.6-5.2l-2.5-4a1.7 1.7 0 0 1 2.8-1.8L9 15"/>',
};
export type Icon = keyof typeof shapes;
export const icon=(key:Icon) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+shapes[key]+'</svg>';

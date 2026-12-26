// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const shapes:Record<string,string>={
  walk:'<circle cx="13.7" cy="4" r="1.95"/><path d="m4.5 13 2.1-4.1 5.1-1.7 3 4.4 4.5 1.7m-7.5-6.1-1.6 7.2 4.2 2.7 1.8 5M10.1 14.4 8.5 19l-4.2 2.5"/>',
  gaze:'<path d="M4 21h16M8 18l1-9 3-6 3 6 1 9m-4-6v6M2 9l3-3 2 2m10 0 2-2 3 3"/>',
  down:'<path d="M12 3v18m-6-6 6 6 6-6M6 9l6 6 6-6"/>',
  zoomIn:'<circle cx="10.5" cy="10.5" r="6.9"/><path d="m16 16 5 5M7.5 10.5h6m-3 3v-6"/>',
  zoomOut:'<circle cx="10.5" cy="10.5" r="6.9"/><path d="m16 16 5 5M7.5 10.5h6"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  horizon:'<path d="M2 16h20M6 20h12M7 16a5 5 0 1 1 10 0M12 3v3M4 7l2 2m12 0 2-2"/>',

  moon:'<path d="M19.8 15.3A8.7 8.7 0 0 1 8.7 4.2 8.7 8.7 0 1 0 19.8 15.3Z"/><path d="M17 2.5v5M14.5 5h5M21 9v1"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M11 11h1v5.5M11 16.5h2.2M12 7.5v.45"/>',
  expand:'<path d="M3.5 9V4h5m7 0h5v5M3.5 15v5h5m7 0h5v-5"/>',
  shrink:'<path d="M8.5 4v5h-5m12-5v5h5m-12 11v-5h-5m12 5v-5h5"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  reset:'<path d="M3 11a9 9 0 1 1 2.46 7M3 5v6h6"/>',
  prev:'<path d="m14.5 5-7 7 7 7"/>',next:'<path d="m9.5 5 7 7-7 7"/>',
  back:'<path d="M4 12h16M11 5l-7 7 7 7"/>',
  blocks:'<path d="M2 21h20M4 21V10h5v11m0 0V5l6-2v18m0 0V8l5 3v10M12 8v2m0 3v2"/>',
  rule:'<rect x="7" y="2" width="10" height="20" rx="1.8"/><path d="M7 6h5M7 10h3M7 14h5M7 18h3"/>',
  label:'<path d="M3 5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z"/><circle cx="8.3" cy="8.3" r="1.36"/>',
  orbit:'<path d="M15.5 6c3.8.64 6.5 2.4 6.5 4.5s-4.48 5-10 5S2 13.26 2 10.5C2 8.36 4.7 6.6 8.5 6M13 12.1l-3.8 3.2 3.3 3.8"/><path d="m10 4 4 3.5-4 2.3Z" fill="currentColor" stroke-width="1.1"/>',
  pause:'<path d="M8 6v12M16 6v12" stroke-width="3"/>',
  camera:'<path d="M3 6.8h4.4L9 4h6l1.6 2.8H21l1 1.5v10.4L20.7 20H3.3L2 18.7V8.3Z"/><circle cx="12" cy="13" r="4"/>',
  hide:'<path d="M3 3l18 18M9 5.7a10 10 0 0 1 3-.45c6 0 10 6.75 10 6.75a21 21 0 0 1-3 3.6M6 7.4C3.46 9.38 2 12 2 12s4 6.75 10 6.75c1.56 0 3-.5 4.37-1.15M10 10a3 3 0 0 0 4 4"/>',
  show:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="M5 12.5 10 17l9-10"/>',
  external:'<path d="M6 18 18 6M8 6h10v10"/>',
  up:'<path d="M12 21V3M6 9l6-6 6 6M6 15l6 6 6-6"/>',
  site:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5.2 4.9-5.2 13.1 0 18 5.2-4.9 5.2-13.1 0-18Z"/>'
}
export const icon=(name:string)=>'<svg viewBox="0 0 24 24" class="icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>'
export const paint=(root:ParentNode=document)=>root.querySelectorAll<HTMLElement>('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon!)})
export const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const pad=(i:number)=>String(i).padStart(2,'0')


// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One pen width for all the controls, including the five lens positions.
const outlines={
  more:'M5 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2M12 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2M19 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2',
  sun:'M7.6 12a4.4 4.4 0 1 0 8.8 0 4.4 4.4 0 1 0-8.8 0M12 1.5v2.4M4.6 4.6l1.7 1.7M1.5 12h2.4m.7 7.4 1.7-1.7M12 20.1v2.4m5.7-4.8 1.7 1.7m.7-7.4h2.4m-3.1-7.4-1.7 1.7',
  ruler:'M6 3h12v18H6zM6 7h6M6 10h3M6 13h6M6 16h3',
  path:'M7 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM21 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 5h2.5m3.5 0h.5a3.5 3.5 0 0 1 2.4 1m1 3.5a3.5 3.5 0 0 1-2.6 2.4M13.5 12h-3m-3.5 0a3.5 3.5 0 0 0-2.5 1.7M4.6 17a3.5 3.5 0 0 0 2.6 1.9M11 19h2.5',
  vacuum:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12',
  air:'M2 8h10a3 3 0 1 0-3-3M2 12h17a2.6 2.6 0 1 0-2.6-2.6M4 16h10a2.7 2.7 0 1 1-2.7 2.7',
  chevron:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6',
  edit:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4M13 20h8',
  clock:'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM10 2h4m-2 0v4m6 2 2-2m-8 4v4l2.5 1.5',
  graph:'M3 3v17h18M6 6c8 0 8 3 14 11M6 6q8 0 14 4',
  play:'M7 4.7a.8.8 0 0 1 1.22-.68l11.56 7.3a.8.8 0 0 1 0 1.36l-11.56 7.3A.8.8 0 0 1 7 19.3z',
  pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  reset:'M3.5 4v5h5M4 9a8.5 8.5 0 1 1 .3 7',
  camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM16.2 13a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 0 1 8.4 0Z',
  info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM12 11v5m0-9v.35',
  sound:'M3 9h4l5-5v16l-5-5H3zm12-.5a5 5 0 0 1 0 7m3-10a9.2 9.2 0 0 1 0 13',
  muted:'M3 9h4l5-5v16l-5-5H3zm13 .5 5 5m0-5-5 5',
  x:'M6 6l12 12M6 18 18 6',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  collapse:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
  square:'M4 21h16M8 21 6 5l9-1 2 17M5 9l11-1M6 13l11-1M6 17l11-1M8 5V2.8l5-.6.2 2',
  top:'M3 17h8M4 17 3 7l7-.8L11 17M3.5 10l7-.8M4 13.5l7-.8M4.5 7 4 4h4.6L9 6.4M18 4v16m-4-4 4 4 4-4',
  follow:'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  ground:'M1 20h12M7 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M3 20v-5a4 4 0 1 1 8 0v5M18 20V4m-4 4 4-4 4 4',
  sky:'m2 9 10-6 10 6-10 6zM2 13l10 6 10-6M5 18l7 4 7-4',
  save:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  music:'M9 17.5V5l11-2v12.5M9 9l11-2M9 17.5a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0ZM20 15.5a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0Z',
  tick:'M4 12.5 10 18 20 6'
}
export type Icon=keyof typeof outlines
export function icon(key:Icon){
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="${key==='pause'||key==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${outlines[key]}"/></svg>`
}
export function glyphs(){
  for(const element of document.querySelectorAll<HTMLElement>('[data-glyph]')){
    element.innerHTML=icon(element.dataset.glyph as Icon)
  }
}

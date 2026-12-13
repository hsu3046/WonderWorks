// SPDX-License-Identifier: GPL-3.0-only
const paths={
  fish:'M16 12c-4-6-10-6-14 0 4 6 10 6 14 0l6-5-1 5 1 5-6-5ZM8 8q3 4 0 8M5.8 11.6h.3',
  rock:'M2 18l3-8 5-3 4 4-3 7H2Zm11-9 3-5 4 2 2 12H11m-6-8 4 2 2 6',
  leaf:'M12 21V9c0-3 4-6 9-6 0 6-3 10-9 10M12 18C5 18 3 15 3 9c6 0 9 4 9 9Z',
  sand:'m2 13 10-5 10 5-10 5-10-5Zm0 4 10 5 10-5M6 6h.2M14 3h.2M18 6h.2M11 12h.2',
  light:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  look:'M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8Z',hide:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',shrink:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  close:'m6 6 12 12M6 18 18 6',previous:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
}
export function icon(key:keyof typeof paths){
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='pause'?2.8:1.65}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
}

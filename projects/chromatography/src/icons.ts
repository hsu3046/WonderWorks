// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import type {Tool} from './brush.ts';

const paths={
  letter:'M3 18c7-2 12-15 9-15S3 20 8 20c2 0 6-7 7-7s-2 6 0 6 3-3 4-3 0 3 3 2',
  undo:'M8 4 3 9l5 5M4 9h10a6 6 0 1 1 0 12H9',
  redo:'m16 4 5 5-5 5m4-5H10a6 6 0 1 0 0 12h5',
  down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
  close:'M5 5l14 14M19 5 5 19', plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  check:'m4 12 5 5L20 6',
  save:'M12 2v13m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  sheet:'M5 3h14v12l-6 6H5zM13 21v-6h6M9 9h6m-3-3v6',
  paper:'M4 6 15 3l5 2v13l-11 3-5-2zM4 6l5 2 11-3M9 8v13',
  proofs:'M3 4h18v16H3zM3 15l5-5 5 5 3-3 5 5M15 8.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0',
  play:'M7 4l13 8-13 8z',
  guide:'M12 6c-3-2-6-2-10-2v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
  info:'M12 2a10 10 0 1 1-.001 20A10 10 0 0 1 12 2zm0 9v6m0-10v.3',
  link:'M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M14 3h7v7m0-7L10 14',
  focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  shrink:'M9 3v6H3M21 9h-6V3m0 18v-6h6M3 15h6v6',
  flip:'M3 6h6v12H3V6m12 0h6v12h-6V6M12 2v3m0 2v3m0 2v3m0 2v5',
  dot:'M12 2C9 6 5 10 5 14a7 7 0 0 0 14 0C19 10 15 6 12 2Zm-4 12c0 2 1 3.4 3 4',
  spark:'m10 4 2.4 7.5L20 14l-7.6 2.4L10 23l-2.4-6.6L1 14l6.6-2.5L10 4Zm9-3v7m-3.5-3.5h7',
  shake:'M6 9 9 6l2 2 4-1 6 6-8 8-6-6 1-4-2-2ZM9 3l-6 6M3 14q0 5 5 7m7-18q5 1 6 5m-10 7 6-2',
  search:'M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM15.5 15.5 22 22',
  blend:'M3 14a6 6 0 1 0 12 0 6 6 0 1 0-12 0ZM9 10a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z',
  plates:'m3 7 9-4 9 4-9 4-9-4ZM3 12l9 4 9-4M3 17l9 4 9-4',
  swatches:'M3 4h6v14a3 3 0 0 1-6 0V4ZM9 12l7-7 4 4L9 20m6-5h6v6H6M3 10h6M6 18v.1',
  breeze:'M3 10h12a3.5 3.5 0 1 0-3.5-3.5M5 15h7a3 3 0 1 1-3 3',
  wind:'M4 7h6a2.5 2.5 0 1 0-2.5-2.5M2 12h17a3 3 0 1 0-3-3M5 17h9a2.5 2.5 0 1 1-2.5 2.5',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3 20 4',
  fit:'m5 5 14 14M5 12V5h7m7 7v7h-7'
};
export type Icon=keyof typeof paths;
export const icon=(id:Icon,size=18)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;

export const symbol=`<svg class="seal" width="38" height="38" viewBox="0 0 42 42" aria-hidden="true">
 <path fill="#156363" d="M18 1C13 13 1 16 2 26S16 43 26 36c9-6 8-17 1-24L18 1Z"/>
 <path fill="#a14b30" d="M30 11C27 19 17 22 18 30s9 12 16 8c8-5 6-12 3-17l-7-10Z"/>
 <path fill="#172f31" d="M30 15c-2 3-12 9-12 15q0 5 5 8C33 34 35 22 30 15Z"/>
 <path stroke="#fcf9ef" stroke-width="1.5" stroke-linecap="round" fill="none" d="M15 15C5 25 7 30 13 33"/>
</svg>`;

const designs:Record<Tool,string>={
  nib:`<path fill="#143c3d" d="M19 1h10l1 19H18z"/><path fill="#c19a58" d="M14.3 28 18 18h12l3.7 10-9.7 17z"/>
       <path fill="#f3d999" d="M14.3 28 18 18h6v27z"/><path fill="#1e3634" d="M21.9 28a2.1 2.1 0 1 1 4.2 0 2.1 2.1 0 1 1-4.2 0"/>
       <path d="M24 30v14M18 26l2-5h8l2 5M19 13h10M22 2v8"/>`,
  brush:`<path fill="#a8663e" d="m22 1 5 .3 1 20-8-.2z"/><path fill="#d4c4a6" d="M20 21h8v9h-8z"/>
       <path fill="#72513c" d="M20 30h8c6 13-5 9-9 16 2-6-5-6 1-16z"/><path fill="#133939" d="m18 37 6 2 4-3c1 6-6 5-9 10 1-5-.5-6-1-9Z"/>
       <path d="M20 24h8M20 27h8M23 32l-1 6M24 4l-1 14"/>`,
  drop:`<path fill="#233b3b" d="M20 16c0-3-2-4-2-9a6 6 0 1 1 12 0c0 5-2 6-2 9z"/>
        <path fill="#ca955d" d="M17 15h14v4H17z"/><path fill="#e0ebe4" d="M20 19h8v15l-3 4h-2l-3-4z"/>
        <path fill="var(--ink)" d="M21 25h6v8l-3 4-3-4zM24 40c-3 4-2.2 6 0 6s3-2 0-6Z"/><path stroke="#eee" d="M21 8q0-3 2-4m0 20v8"/>`,
  water:`<path fill="#b8d8d9" d="M24 7c-3 9-13 16-13 25a13 13 0 0 0 26 0c0-9-10-16-13-25Z"/>
        <path fill="#719ba4" d="M11 31q5-4 13 0t13-1c1 9-5 15-13 15s-13-6-13-14Z"/>
        <path stroke="#fff" stroke-width="2" d="M17 28q1-3 4-6M16 33q0 4 5 6"/>`
};
export function toolIcon(tool:Tool){
  return `<svg width="37" height="37" viewBox="0 0 48 48" fill="none" stroke="#233836" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.4" aria-hidden="true"><g transform="rotate(${tool==='water'?0:32} 24 24)">${designs[tool]}</g></svg>`;
}

// The tip sits at the middle of the lower edge.
export const pipette=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 84" fill="none">
  <defs>
    <linearGradient id="bulb">
      <stop stop-color="#112722"/><stop offset=".32" stop-color="#50605c"/>
      <stop offset=".74" stop-color="#1f3430"/><stop offset="1" stop-color="#10231f"/>
    </linearGradient>
    <linearGradient id="glass">
      <stop stop-color="#688182" stop-opacity=".55"/><stop offset=".28" stop-color="white" stop-opacity=".8"/>
      <stop offset=".55" stop-color="#e2f1f3" stop-opacity=".12"/><stop offset="1" stop-color="#536d70" stop-opacity=".6"/>
    </linearGradient>
  </defs>
  <path d="M3.2 28C4 22 1 15 1 10Q1 1 10 1T19 10C19 15 16 22 16.8 28Z" fill="url(#bulb)"/>
  <path d="M4.6 28V66C4.6 72 8 73 8 82Q10 84 12 82C12 73 15.4 72 15.4 66V28Z" fill="#fafdfc" fill-opacity=".72" stroke="#8b9a96"/>
  <path d="M6 44Q10 46 14 44V65C14 71 11 73 11 82H9C9 73 6 71 6 65Z" fill="var(--ink)"/>
  <path d="M5 30V67Q5 69 8 75L9 82H11L12 75Q15 69 15 67V30Z" fill="url(#glass)"/>
  <path d="M11 37H15M12 41H15M12 45H15M11 49H15M12 53H15M12 57H15" stroke="#485e57" stroke-width=".8"/>
  <rect x="1" y="25" width="18" height="7" rx="2.8" fill="url(#bulb)"/>
  <path d="M3 30H17" stroke="#dcc599" stroke-width="1.2"/>
</svg>`;

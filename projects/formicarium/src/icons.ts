// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const shapes: Record<string, string> = {
  emblem:
    '<g transform="rotate(32,12,12)" stroke-width=".94"><ellipse cx="12" cy="5.45" rx="2.41" ry="2.21"/><path d="M10.84 3.6 9.5 1.9 6.3 1.2M13.16 3.6l1.34-1.7 3.2-.7M10.86 9.61 6.7 7.58 5.5 4.71l-1.73-.92M13.14 9.61l4.16-2.03 1.2-2.87 1.73-.92M10.6 10.7 5.34 10l-1.82 3.3L1.6 14M13.4 10.7l5.26-.7 1.82 3.3 1.92.7M11.3 12.5l-4.46 1.8-1.72 4.88-1.8 1.3M12.7 12.5l4.46 1.8 1.72 4.88 1.8 1.3M12 7.7v.45M12 13.1v1.95"/><ellipse cx="12" cy="10.65" rx="1.65" ry="2.52"/><ellipse cx="12" cy="19" rx="3.15" ry="4.24"/><path d="M9.16 17.1Q12 18 14.84 17.1M8.86 19.34Q12 20.24 15.14 19.34M9.57 21.75Q12 22.25 14.43 21.75"/></g>',
  eye: '<path d="M1.75 12S5.45 5.3 12 5.3 22.25 12 22.25 12 18.5 18.7 12 18.7 1.75 12 1.75 12Z"/><circle cx="12" cy="12" r="3.25"/>',
  'eye-off':
    '<path d="m3 3 18 18M9.54 5.65 12 5.3q6 0 10.25 6.7l-3.26 4.07M6.41 7.08 1.75 12q4.3 6.7 10.25 6.7l3.89-.94M9.7 9.7a3.2 3.2 0 0 0 4.6 4.6"/>',
  ant: '<ellipse cx="12" cy="5.5" rx="2.48" ry="2.12"/><ellipse cx="12" cy="10.72" rx="1.93" ry="2.94"/><ellipse cx="12" cy="18.32" rx="3" ry="3.8"/><path d="m10.65 3.7-2-2.05m4.7 2.05 2-2.05M10.64 9.24 6.78 7.9 5 4.58M13.36 9.24l3.86-1.34L19 4.58M10 10.95H5.34l-2.34 3M14 10.95h4.66l2.34 3M10.82 13l-4.65 2.87L5 20m8.18-7 4.65 2.87L19 20M12 14.52V13.2"/>',
  pause: '<path d="M8.25 5v14m7.5-14v14" stroke-width="2.7"/>',
  play: '<path d="m7 4.75 12.25 7.26L7 19.25z" fill="currentColor"/>',
  muted: '<path d="M11 4 5.75 9H2v6h3.75L11 20zM16 9.5l5.5 5.5m0-5.5L16 15"/>',
  sound: '<path d="M11 4 5.75 9H2v6h3.75L11 20zM15 8.6a5 5 0 0 1 0 6.8M18 5.3a9 9 0 0 1 0 13.4"/>',
  camera:
    '<path d="M8 6.7 9.5 4h5L16 6.7h3.3a2.2 2.2 0 0 1 2.2 2.2V18a2.2 2.2 0 0 1-2.2 2.2H4.7A2.2 2.2 0 0 1 2.5 18V8.9a2.2 2.2 0 0 1 2.2-2.2Z"/><circle cx="12" cy="13" r="4.05"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5"/>',
  collapse: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5M4 15h5v5"/>',
  help: '<path d="M8 8a4 4 0 1 1 6.14 3.39C12 12.81 12 13.43 12 14.7"/><circle cx="12" cy="19.1" r=".57" fill="currentColor"/>',
  granary:
    '<path d="M5 20 18.5 5M7 17q-4-1.5-3-7 3.5 2 3 7Zm4-4q-4-1.5-3-7 3.5 2 3 7Zm4-4q-4-2-2-6 2.8 2 2 6Zm1.4-1.8q0-4 5-5.2-.7 4-5 5.2ZM7 17q2 4.5 7 2-3-3-7-2Zm4-4q2 4.5 7 2-3-3-7-2Zm4-4q2 4.5 7 2-3-3-7-2Z"/>',
  brood:
    '<ellipse cx="8.05" cy="14.85" rx="4.8" ry="6.25" transform="rotate(-29 8 15)"/><path d="M10 9.5C11.37 5.25 13.16 2 15.72 3.3c3.8 1.8 6.24 8.65 4.33 11.34-1.7 2.36-4.77 2.03-6.8.7"/><path d="M6.1 14.8q.12 2.35 2.26 3.09"/>',
  queen:
    '<path d="m3 7 4.7 4.4L12 5l4.3 6.4L21 7l-2.25 10H5.25L3 7Zm3 13h12"/><circle cx="12" cy="4" r=".75" fill="currentColor"/>',
  pantry:
    '<path d="M8 8a4 4 0 0 1 8 0M10 5 7 2.4M14 5l3-2.6M6.3 10q-3.1 0-3.9-4m3.9 7.5H2m4.3 3.5q-2.9 1.4-3.5 4m14.9-11q3.1 0 3.9-4m-3.9 7.5H22M17.7 17q2.9 1.4 3.5 4M12 9v11"/><rect x="6" y="8" width="12" height="13" rx="5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14m-7-7h14"/>',
  fit: '<path d="M3 9V6h4m10 0h4v3m0 6v3h-4M7 18H3v-3"/><rect x="7.5" y="9.5" width="9" height="5" rx=".9"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  target: '<circle cx="12" cy="12" r="7.7"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  map: '<path d="m2.6 5 6-2.3 6.8 3.4 6-2.3v15.1l-6 2.3L8.6 18l-6 2.3zm6-2.3V18m6.8-11.9v15.1"/>',
  climb: '<path d="M3 20h12a5 5 0 0 0 5-5V3M3 15h7a5 5 0 0 0 5-5V4m-4 4 4-4 4 4"/>',
  floor: '<path d="M4 20h16M12 3v12M6 10l6 6 6-6"/>',
  route:
    '<circle cx="5" cy="18" r="2.6"/><circle cx="19" cy="6" r="2.6"/><path d="M16.4 6H7a3 3 0 0 0 0 6h10a3 3 0 0 1 0 6H8"/>',
  book: '<path d="M12 6q-5-4-10-2v14q5-1 10 2 5-3 10-2V4q-5-2-10 2zm0 0v14"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
}
export function icon(key: string) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    shapes[key] +
    '</svg>'
  )
}
export function fillIcons() {
  for (const i of document.querySelectorAll<HTMLElement>('[data-icon]')) i.innerHTML = icon(i.dataset.icon!)
}

// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The programme. Each film's code is in motion-samples/, in the folder with the same number.
export interface Film {
  number: string;
  title: string;
  /** What kind of film it is. */
  kind: string;
  /** How it was made. */
  how: string;
  /** Width over height. */
  ratio: number;
  seconds: number;
  /** Something the viewer should know about what the film claims. */
  note?: { text: string; url?: string };
}

const wide = 16 / 9, tall = 9 / 16;

export const films: readonly Film[] = [
  { number: '01', title: 'Same question. Different answers.', kind: 'Genre shift', ratio: wide, seconds: 16.2,
    how: 'One question crosses five genres. The 3D shots are Blender renders, the lettering is drawn with Skia.' },
  { number: '02', title: 'Choose', kind: 'Materials', ratio: wide, seconds: 10,
    how: 'Ice, neon, chrome, felt, gold and marble, lit by a ray-traced shader.' },
  { number: '03', title: 'aib.', kind: 'Logo animation', ratio: 1, seconds: 10,
    how: 'Ten entrances of one second each, played on the same three notes.' },
  { number: '04', title: 'It depends where you stand.', kind: 'Optical illusion', ratio: wide, seconds: 10,
    how: 'One sculpture reads as an A from one side and a B from the other. Its shadow does too.' },
  { number: '05', title: 'Hide the names. Pick one. Now look.', kind: 'Explainer', ratio: wide, seconds: 14,
    how: 'Printed like a risograph, with three inks that overlap.' },
  { number: '06', title: 'Time saved', kind: 'Data story', ratio: wide, seconds: 12,
    how: 'Survey figures drawn to their true proportions.',
    note: { text: 'Figures: Bank of Korea, BOK Issue Note 2026-29. The 3.7 hours apply its 9.2% to a 40-hour week.',
      url: 'https://www.bok.or.kr/portal/bbs/P0002353/view.do?nttId=11066699&menuNo=200433' } },
  { number: '07', title: 'One document. Every view.', kind: 'Interface motion', ratio: wide, seconds: 12,
    how: 'Ten objects rearrange themselves into five views. Nothing is swapped.' },
  { number: '08', title: 'New leader', kind: 'Sports broadcast', ratio: wide, seconds: 10,
    how: 'Flat graphics in perspective, moved like a stadium camera.',
    note: { text: 'All names and scores are demo data.' } },
  { number: '09', title: 'Look closer.', kind: 'Endless zoom', ratio: wide, seconds: 14,
    how: 'Six vector drawings, each inside the last. The end is the beginning.' },
  { number: '10', title: 'Keep what holds.', kind: 'Destruction', ratio: wide, seconds: 8,
    how: 'A glass word breaks into 330 pieces with rigid-body physics. Every landing makes its own sound.' },
  { number: '11', title: 'Imagine a moment that doesn’t exist yet.', kind: 'Live-action look', ratio: wide, seconds: 10,
    how: 'A darkroom, its trays of water and a whale, all ray traced. Nothing was filmed.' },
  { number: '12', title: 'Boing!', kind: 'Character type', ratio: tall, seconds: 8,
    how: 'Toy letters on springs keep their eyes on a ball.' },
  { number: '13', title: 'How do you feel?', kind: 'Fluid', ratio: tall, seconds: 10,
    how: 'Paint solved as a fluid on the graphics card. It answers with three faces.' },
  { number: '14', title: 'Breathe in. Breathe out.', kind: 'Fractal space', ratio: wide, seconds: 12,
    how: 'A formula opens and closes at the pace of a breath, in a seamless loop.' },
  { number: '15', title: 'Listen', kind: 'Music made visible', ratio: wide, seconds: 16,
    how: 'One score plays the synthesizer and draws the picture.' },
  { number: '16', title: 'One line', kind: 'Embroidery', ratio: wide, seconds: 14,
    how: 'A single thread stitches three pictures and three words without a break.' },
  { number: '17', title: 'Paper', kind: 'Stop motion', ratio: wide, seconds: 10,
    how: 'Cut paper under one lamp, twelve drawings a second.' },
  { number: '18', title: 'Two dots', kind: 'Wordless short', ratio: wide, seconds: 14,
    how: 'A story told by the weight and spring of two dots, without faces or words.' },
  { number: '19', title: 'The AI Divide', kind: 'Title sequence', ratio: 1920 / 804, seconds: 18,
    how: 'Fog, light and silhouettes from a ray-traced shader.',
    note: { text: 'The series does not exist.' } },
  { number: '20', title: 'Round one', kind: 'Fighting game', ratio: 4 / 3, seconds: 10,
    how: 'Drawn at 288 × 216 pixels, then shown on a simulated tube TV.' },
];

export const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

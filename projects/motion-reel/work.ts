// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'motion-reel', number: '43', title: 'Twenty Ways to Move', state: 'published', standalone: true,
  aliases: ['motion graphics', 'film', 'video', 'reel', 'animation', 'logo', 'stop motion', '모션 그래픽', '영상', '단편', '애니메이션', 'モーショングラフィックス', '映像', '短編'],
  year: '2026', color: '#ffb27a', subtitle: 'Twenty short films. No two alike.',
  description: 'A glass word shatters, one thread stitches a picture, two dots find each other. Watch twenty short films, each in a different genre of motion graphics. Code computes every picture and every sound.',
  tags: {
    theme: ['Motion', 'Story', 'Print'],
    experience: ['Watch', 'Browse'],
    technology: ['GLSL', 'Skia', 'Blender', 'Python'], environment: ['HTML Video'],
  },
  specs: [
    ['Films', '20 films · 8 to 18 seconds each · 4 minutes in all'],
    ['Genres', 'Logo animation · Data story · Stop motion · Title sequence · 16 more'],
    ['Controls', 'Choose a film · Space to play or pause · ← → to change films · M for sound · F for fullscreen'],
    ['Sound', 'An original synthesized soundtrack for every film'],
  ],
  attribution: {label: 'Inspired by', name: 'Leonxlnx (cinetic)', url: 'https://github.com/Leonxlnx/cinetic'},
  license: 'Original code and films © 2026 AIB Inc. · GNU GPL v3',
} as const;

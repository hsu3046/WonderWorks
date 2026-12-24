// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'quarks-to-cosmos', number: '38', title: 'From Quarks to the Cosmos', state: 'published', standalone: true,
  year: '2026', color: '#8fb4ff', subtitle: 'How far can you zoom before nobody knows?',
  description: 'Start at Earth and pick a direction. Shrink past a chip plant, a transistor and a silicon atom to the quark, or pull back past the Moon, the Milky Way and the cosmic web to the oldest light there is. The stars, galaxies and satellite images are real data.',
  aliases: ['powers of ten', 'scale of the universe', 'zoom', 'atom', 'galaxy', 'semiconductor', 'Voyager', '우주', '쿼크', '원자', '은하', '반도체'],
  tags: {
    theme: ['Space', 'Materials', 'Nature'],
    experience: ['Explore', 'Watch', 'Observe'],
    technology: ['GLSL', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Journey', '27 stops across 64 powers of ten'],
    ['Controls', 'Scroll or pinch to zoom · Drag to turn · Space to play'],
    ['Data', 'Star and galaxy catalogs · Satellite images · Models built to published dimensions'],
  ],
  attribution: {label: 'Original code by', name: 'AIB Inc.', url: 'https://www.aib.vote/'},
  license: 'Original code © 2026 AIB Inc. · GNU GPL v3 · Maps, star data and images keep their own licenses',
} as const;

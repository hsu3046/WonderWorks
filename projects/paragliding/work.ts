// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'paragliding',
  title: 'Highline',
  state: 'published',
  number: '59',
  aliases: ['하이라인', 'ハイライン', '패러글라이딩', 'パラグライダー', 'Alps', '알프스', 'アルプス'],
  subtitle: 'Paragliding above the Bernese Alps',
  description: 'Follow circling eagles into a thermal above Lake Brienz. Watch the mountains turn to gold in the water, then line up a landing on the Interlaken meadow.',
  year: '2026',
  color: '#f7ae3a',
  tags: {
    theme: ['Nature', 'Water', 'Light', 'Motion', 'Living things'],
    experience: ['Flight', 'Explore', 'Play', 'Physics', 'Interact'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Web Audio', 'Inverse kinematics'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Fly', 'Space to start or pause · A / D to turn · W / S to accelerate or brake · X for playback speed'],
    ['View', 'C to switch cameras · Drag to look · Wheel or pinch to zoom'],
    ['Explore', 'G for the chart and six starts · L for daylight · M for sound'],
    ['Capture', 'H to hide instruments · P to save a photograph'],
  ],
  attribution: {label: 'Geodata', name: '©swisstopo', url: 'https://www.swisstopo.admin.ch/'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;

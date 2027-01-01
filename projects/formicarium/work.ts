// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'formicarium',
  title: 'Formicarium',
  aliases: ['아크릴 너머의 개미굴', '개미굴', '포미카리움', 'Under Glass', 'Ant colony', 'アリの巣', 'フォルミカリウム'],
  state: 'published',
  number: '62',
  subtitle: 'Three workers, one sunflower seed',
  description:
    'Look through the acrylic wall of a harvester ant nest. Follow a worker, inspect the brood, or step down into the tunnels and watch the colony pass at antenna height. The ants and larvae draw their forms from real X-ray scans.',
  year: '2026',
  color: '#e5b575',
  tags: {
    theme: ['Living things', 'Nature', 'Materials'],
    experience: ['Observe', 'Explore', 'Inspect', 'Interact'],
    technology: ['Three.js', 'Blender', 'glTF', 'GLSL', 'Inverse kinematics', 'Rapier', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Colony', '1 queen · 100 workers · 23 chambers · 52 passages'],
    [
      'Glass',
      'Drag to pan · Wheel or pinch to zoom · Shift and drag to tilt · Tap an ant to follow it · T to find a carrier · B for a team carrying a seed',
    ],
    ['Tunnel', 'V to change view · WASD or thumbstick to walk · Drag to turn · E to climb a wall or return to the floor'],
    ['Observation', '1–4 to visit chambers · Select a specimen or use [ and ] to browse all 11'],
    ['Controls', 'Sound from your first press · M for sound · C for a photograph · H to hide controls · ? for help'],
  ],
  attribution: { label: 'Selected models via', name: 'Antscan', url: 'https://www.antscan.info/' },
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const

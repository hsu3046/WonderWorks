// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'studio-8277', number: '37', title: 'Studio 8277', state: 'published', standalone: true,
  year: '2026', color: '#e5b48d', subtitle: 'Where does the heat go in a photo studio?',
  description: 'Walk past the meeting table and through the curtain into the AIB office. Compare how fan placement affects warmth in the studio and at the desks, then watch the air circulate as your browser solves it.',
  aliases: ['photography', 'heating', 'airflow', 'office', '사무실', '난방', '스튜디오', '서큘레이터'],
  tags: {
    theme: ['Architecture', 'Light', 'Airflow'],
    experience: ['Explore', 'Inspect', 'Simulate'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Explore', 'Nine views · Adjustable dimensions · GLB export'],
    ['Controls', 'WASD to walk · Arrow keys or drag to look · Shift for fast walk on or off · Space to pause the live airflow'],
    ['Heating', 'Choose 난방 for 40 precomputed layouts at three heights · Estimated temperatures · Korean interface'],
    ['Live airflow', 'Press 실시간 대류 보기 to solve the chosen layout in the browser · Temperature sections and drifting currents'],
  ],
  attribution: {label: 'Web simulation by', name: 'AIB Inc.', url: 'https://www.aib.vote/'},
  license: 'Studio reconstruction and heating model © 2026 AIB Inc. · GNU GPL v3',
} as const;

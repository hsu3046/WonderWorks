// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'marble-post',
  title: 'Pythagora Switch',
  state: 'published', standalone: true,
  subtitle: 'A New Year card carried by four marbles',
  description:
    'Two pencils start a relay around a sunlit writing desk. A tin of tea, a balance, four pendulums and a little mail train help deliver a New Year card for 2027. Stop the action and look underneath, or watch the whole machine from your own angle.',
  aliases: ['AIB POST', 'Marble Post', '구슬 우체국 · AIB POST', 'ビー玉郵便局 · AIB POST', '피타고라스 스위치'],
  year: '2026',
  color: '#c43e26',
  tags: {
    theme: ['Motion', 'Letters', 'Materials', 'Light'],
    experience: ['Observe', 'Physics', 'Explore', 'Inspect', 'Step by step'],
    technology: ['Three.js', 'GLSL', 'Rapier', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Play', 'Starts automatically · Space pauses or resumes · R restarts · L loops'],
    [
      'Observe',
      'Orbit and zoom during playback · Right drag or two-finger pan to leave the chase · Double-click to focus',
    ],
    ['Camera', 'O reveals the desk · V holds the viewpoint · F restores the automatic camera'],
    ['Time', '14 chapters · S changes speed · Comma and period step through the physical solution'],
    ['Impacts', 'T shows sampled paths · [ and ] inspect 54 contacts and approach speeds'],
    ['Sound', 'M toggles sound · B toggles the original score · Contact-driven Foley and local samples'],
    ['Renderer', 'WebGL 2 with floating-point colour buffers · 30 s recorded fallback'],
  ],
  attribution: {label:'Created by', name:'AIB Inc.', url:'https://www.aib.vote/'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;

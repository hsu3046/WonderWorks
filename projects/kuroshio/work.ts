// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'kuroshio',
  title: 'Kuroshio',
  state: 'published',
  aliases: ['Churaumi', '추라우미', '츄라우미', '구로시오', '美ら海', '黒潮の海', '고래상어'],
  subtitle: '黒潮の海 · Okinawa Churaumi Aquarium',
  description: 'Watch two whale sharks cross the great window from the darkened gallery. Move down to the acrylic to see the remoras underneath them and the spotted rays just above the gravel. A study of an earlier exhibition in Okinawa.',
  year: '2026',
  color: '#1783bc',
  tags: {
    theme: ['Water', 'Living things', 'Light', 'Architecture'],
    experience: ['Observe', 'Explore', 'Inspect'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Skeletal animation', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Window', '22.5 m wide · 8.2 m high · 60 cm acrylic'],
    ['View', 'WASD to walk · Drag or use the arrows · Wheel, pinch or +/− for distance · 1–4 for viewpoints'],
    ['Playback', 'Space to pause · M for Calm Currents and bubbles · P for a photo · R to reset'],
    ['Settings', 'Press ? to adjust swimming speed or hide visitors · Use the frame button for fullscreen'],
  ],
  attribution: {label: 'Selected models via', name: 'Nachat Aquarium (@nachat_dayo)', url: 'https://cda-social.github.io/aquarium/models-gallery.html'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote · CC0 fish by Nachat Aquarium and tevy · CC0 gravel by Dario Barresi · MIT libraries and icons · Calm Currents supplied separately under the creator’s paid Suno plan',
} as const;

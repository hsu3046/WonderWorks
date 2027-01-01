// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'small-hours',
  // 56 and 57 are reserved for works that are still in preparation.
  number: '58',
  title: 'Small Hours',
  state: 'published',
  aliases: ['작은 새벽', '小さな夜ふけ', '태엽 자동차', 'ぜんまいの車', 'wind-up car', 'toy car'],
  subtitle: 'A wind-up car in a sleeping house',
  description:
    'Wind up a tin car and drive it through a house where everyone is asleep. On the kitchen counter its tyres press ruts into spilled flour and wade through a puddle of coffee. In the living room the rug is a meadow, and a cat lifts its tail to let you pass. In the bathroom somebody left the tap running, so the floor is a sea. Every sugar star you find brings back a bar of music, a string of lights or a candle on the water.',
  year: '2026',
  color: '#ffc65a',
  tags: {
    theme: ['Night', 'Water', 'Motion'],
    experience: ['Drive', 'Play', 'Explore'],
    technology: ['Three.js', 'GLSL', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Controls', 'E to wind it up · WASD to drive · Space for full spring · Arrow keys or drag to look around · C to let it drive itself · P for a photo · Esc to pause'],
    ['Rooms', 'Kitchen, living room and bathroom · Twelve sugar stars in each'],
    ['Ground', 'Ruts that stay in the flour · Coffee computed as shallow water · A rug of single yarns that bend and stay bent · A sea with swell, surf and a wake'],
    ['Sound', 'Clockwork, tyres and a twelve-bar tune for each room, all made in code'],
    ['Requirements', 'WebGL 2 · A recording is shown where it is missing'],
  ],
  attribution: {label: 'Inspired by', name: 'Inch Away by EKKOLearnAI', url: 'https://github.com/EKKOLearnAI/inch-away'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote · Driving and tyre track techniques from Inch Away by EKKOLearnAI (MIT) · Wood textures by Poly Haven (CC0)',
} as const;

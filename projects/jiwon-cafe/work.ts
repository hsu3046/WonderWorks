// SPDX-License-Identifier: GPL-3.0-only
export default {
  id: 'jiwon-cafe',
  title: 'Coffee by the Window',
  state: 'published',
  number: '63',
  aliases: ['지원', '창가의 커피', 'カフェデート', '窓辺のコーヒー', 'Jiwon', 'Lip sync'],
  subtitle: 'Two coffees and a dog in a familiar sweater.',
  description: 'Jiwon saved you a window seat in Seoul. Start your first date, move the pointer to catch her eye, or listen again to the moment she admits she was nervous.',
  year: '2027',
  color: '#396751',
  tags: {
    theme: ['Story', 'Motion'],
    experience: ['Observe', 'Interact'],
    technology: ['Web Audio', 'Blender', 'GLSL'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Conversation', 'Space to play or pause · Choose a line or scrub the waveform'],
    ['Voice', 'Ten English lines · English captions · Local audio import'],
    ['Sound', 'Adjust café ambience and music independently'],
  ],
  attribution: {label: 'Created by', name: 'AIB Inc.', url: 'https://www.aib.vote'},
  license: 'Code © AIB Inc. · GPL v3 · ICT-FaceKit (MIT) · GNM (Apache 2.0) · Voice and music retain separate rights.',
} as const

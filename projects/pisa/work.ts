// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id:'pisa',title:'Galileo’s Drop',state:'published',standalone:true,
  year:'2026',color:'#bc623b',
  subtitle:'Four objects, one release, 55.86 metres above Pisa.',
  description:'Look down from the belfry or walk across the Piazza del Duomo. Release up to four objects together and follow a blue feather through the air. Rewind the fall, try a vacuum and compare their first impacts.',
  aliases:["Galileo's Drop",'피사의 사탑','갈릴레이의 낙하 실험','Leaning Tower of Pisa'],
  tags:{
    theme:['Architecture','Motion','Materials','Light','Nature'],
    experience:['Explore','Customize','Inspect','Interact','Observe','Physics'],
    technology:['Three.js','GLSL','Web Audio'],environment:['WebGL 2'],
  },
  specs:[
    ['Experiment','8 objects · 1–4 at once · 5 heights · 4 gravity settings · Air or vacuum'],
    ['Time','Space to release, pause or continue · R to reset · 0.1× to 4× · Scrub to rewind'],
    ['View','2 for the belfry · 4 for eye level · V to switch · Tap an object to track it · F for the feather'],
    ['Walk','WASD or the thumb pad to walk · Drag or use the arrow keys to look around · 4 to return'],
    ['Dynamics','24 cm steel and wood spheres · 2 m marble sphere · Feather drift · Rebound, rolling and paving fractures'],
    ['Measure','Height, speed and acceleration curves · Impact energy · CSV and PNG export'],
    ['Controls','More (…) for options · G for optional guides · H to hide · I for help · L for morning light · M for sound'],
    ['Renderer','WebGL 2 and DecompressionStream · Labeled recording if unavailable'],
  ],
  attribution: { label: 'Created by', name: 'AIB Inc.', url: 'https://www.aib.vote/' },
  license:'Original code © 2026 AIB Inc. · https://www.aib.vote · GNU GPL v3 · See SOURCE_NOTICE.md for assets',
} as const

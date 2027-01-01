// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id:'parallax', title:'Parallax', state:'published',
  subtitle:'Look out from Earth orbit and fly to the edge of the planetary system.',
  description:'Leave Earth orbit, trim your speed between planets and stop to inspect passing fragments. Compare time aboard the ship with time in the Solar System.',
  aliases:['패럴랙스','태양계','우주 탐사','Solar System'],
  year:'2026',color:'#f3bd7b',
  tags:{
    theme:['Space','Light','Nature'],experience:['Explore','Flight','Observe','Physics'],
    technology:['Three.js','GLSL', 'Web Audio'],environment:['WebGL 2']
  },
  specs:[
    ['Navigation','Sun, eight planets and 24 moons · NASA/JPL · 2017–2050'],
    ['View','Drag to look around · H toggles the panel · M toggles the map · I hides the HUD'],
    ['Flight','WASD and QE · N targets · T track · G continuous thrust · X stop · Home resets'],
    ['Radar','Automatic planet view with altitude and local moons · M toggles the chart'],
    ['Planet approach','J approaches the indicated planet · P toggles automatic guidance'],
    ['Earth entry','N opens four daylight descents · Drag or Page Up / Page Down changes entry angle · V toggles glow and vibration'],
    ['Low flight','K follows terrain or cloud tops · Q and E set clearance · N offers nine daylight locations'],
    ['Debris','O toggles automatic avoidance · N opens a crossing-panel drill · Isolate a damaged compartment to resume at reduced speed'],
    ['Speed','Up accelerates · Down brakes · 1–4 presets · 5–75% c shortcuts · V toggles flybys'],
    ['Time','Space pauses · Click the clock to set UTC · Choose a drive in Help']
  ],
  attribution:{label:'Created by',name:'AIB Inc.',url:'https://www.aib.vote/'},
  license:'Original work © 2026 AIB Inc. · https://www.aib.vote · GNU GPL v3 · See SOURCE_NOTICE.md for data and images'
} as const;

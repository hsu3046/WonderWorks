// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id:'reefbreak', title:'Reefbreak', state:'published', standalone:true,
  aliases:['Hawaiʻi','Oʻahu','Pipeline','Waikīkī','Waimea Bay','Sunset Beach','서핑','하와이','파이프라인'],
  subtitle:'Four breaks on Oʻahu. One minute to link your best ride.',
  description:'Duck into a sunset barrel and ride the big wave into Fever. Learn nine aerials on the open face. Link turns at Waikīkī, thread the tube at Pipeline or chase the biggest sets at Waimea Bay.',
  year:'2026', color:'#008399',
  tags:{
    theme:['Water','Nature','Motion','Light'],
    experience:['Play','Physics','Explore'],
    technology:['Three.js','GLSL','Inverse kinematics','Skeletal animation','Web Audio'],
    environment:['WebGL 2'],
  },
  specs:[
    ['Ride','Steer with ← and → or drag · ↑ pumps · ↓ tucks into the barrel · Space jumps'],
    ['Tricks','Tap Space again on ascent to flip or on descent to grab the tail · ↑ and Space for Superman · Add a turn to spin'],
    ['Coach','Follow the keys on each jump · Land all nine tricks · Open H to turn off slow motion and tips'],
    ['Fever','Hold a big wave for 0.7 seconds to accelerate and double trick points for 5 seconds'],
    ['View','C changes camera · M toggles sound · P pauses and opens the mixer · H opens controls'],
    ['Sets','The first input starts music and surf · R starts a fresh set of waves at the same beach'],
    ['Audio','Aloha · Trade Wind Ride via Higgsfield · Water effects via OpenAI Sound · BigSoundBank recordings'],
    ['Physics','A 120 Hz board solver follows a moving, curling wave at 65 hull contact points'],
  ],
  attribution:{label:'Created by',name:'AIB Inc.',url:'https://www.aib.vote/'},
  license:'Code © 2026 AIB Inc. · GNU GPL v3 · MPFB base mesh and BigSoundBank recordings CC0 · Fonts SIL OFL 1.1',
} as const

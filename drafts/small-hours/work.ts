// SPDX-License-Identifier: GPL-3.0-only
export default {
  "id": "small-hours",
  "title": "Small Hours",
  "state": "draft",
  "subtitle": "A drive through a sleeping house",
  "description": "A wind-up tin car sets off while the house sleeps. In the kitchen its tyres press ruts into spilled flour, wade through a coffee puddle that mirrors the moon, and climb a folded tea towel. In the living room the rug is a meadow that parts around it, and a sleeping cat lifts its tail to let it pass. In the bathroom somebody left the tap running: the floor is a sea, corks keep the car afloat between rubber ducks, foam and candles in walnut shells, and a lighthouse waits on the far shore. Each sugar star gives one bar of the tune back to the music box, lights one string of bulbs on the tree above a toy railway, or one candle on the water.",
  "year": "2026",
  "color": "#ffc65a",
  "tags": {
    "theme": ["Night", "Food", "Motion"],
    "experience": ["Drive", "Play", "Explore"],
    "technology": ["Three.js", "GLSL", "Web Audio"],
    "environment": ["WebGL 2"]
  },
  "specs": [
    ["Drive", "WASD to drive · Space for full spring · C to let it drive itself"],
    ["View", "Drag or use arrow keys to look around · P saves a photo"],
    ["Rooms", "Kitchen, living room and bathroom, from the first screen or the door button"],
    ["Ground", "Ruts pressed into flour · Coffee waves computed as shallow water · A rug of single yarns that bend and stay bent · A sea with swell, surf and a wake of its own"],
    ["Sound", "Clockwork, tyres and a twelve-bar tune for each room, all made in code"]
  ],
  "attribution": "Three.js (MIT) · Driving and ground techniques adapted from inch-away © 2026 EKKOLearnAI (MIT) · Wood textures by Rob Tuytel and Dimitrios Savva, Poly Haven (CC0)",
  "license": "GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote"
} as const;

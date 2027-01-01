// SPDX-License-Identifier: GPL-3.0-only
export default {
  "id": "heel-walk",
  "title": "Heel to Toe",
  "state": "published",
  "subtitle": "A walk in heels, worked out from the floor up",
  "description": "A woman in a long coat walks past the clothes rails and lit mirrors backstage, turns the corner and steps through a bright gate onto the runway. Every step of her high heels falls on the beat of the music, and her coat, ponytail and earrings follow a moment late. At the end she poses for the guests, first with one hand on her hip, then with both, turns round in one smooth sweep and walks back in with a last look over her shoulder. A blink later she is out again in another of twelve outfits, from long coats to a skirt suit and a scarlet satin dress. Pause or slow the walk and look at it from every side.",
  "aliases": [
    "하이힐 걸음",
    "ハイヒールの歩き",
    "Heel walk"
  ],
  "year": "2026",
  "color": "#c8201e",
  "tags": {
    "theme": [
      "Motion",
      "Light",
      "Music"
    ],
    "experience": [
      "Observe",
      "Inspect",
      "Interact"
    ],
    "technology": [
      "Three.js",
      "GLSL",
      "Inverse kinematics",
      "PBD",
      "Skeletal animation",
      "glTF",
      "Blender",
      "Web Audio"
    ],
    "environment": [
      "WebGL 2"
    ]
  },
  "specs": [
    [
      "View",
      "Runway changes the picture by itself · Front and back stay with her when she turns · Side and shoes · Drag or use arrow keys to look around her · Scroll or pinch to come closer · Drag with the right button to move the picture"
    ],
    [
      "Time",
      "Space to pause · Comma and period to step one frame · T or the settings bring up the chart of her steps, the speeds and more · B shows the bones and where each shoe lands"
    ],
    [
      "Stage",
      "The first time from backstage round the corner, then straight out of the gate, over and over · The mirrors backstage show her as she passes · The lamps follow her · Light runs from every step over the wall and the floor · Guests turn their heads after her, and many film her with a phone · Cameras flash here and there as she walks and all over the hall when she poses"
    ],
    [
      "Outfits",
      "Twelve: six long coats, a moss green skirt suit, a leather jacket over a checked skirt, a long skirt of lavender satin, a scarlet satin dress, an ivory top with a floor-length leather skirt, and an emerald top with black trousers · A new one each round, or pick one in the settings"
    ],
    [
      "Walk",
      "Steps of 79 cm on a leg that is all but straight · Solved 240 times a second · No motion capture"
    ],
    [
      "Music",
      "Set the Shape, 126 beats a minute · One step on every beat, on every second one at half speed and twice on each at double speed · Starts with your first key or click · M turns it on and off"
    ],
    [
      "Requirements",
      "WebGL 2 · A recording is shown where it is missing"
    ]
  ],
  "attribution": {
    "label": "Inspired by",
    "name": "@kayshen_xu",
    "url": "https://x.com/kayshen_xu"
  },
  "license": "GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote · Set the Shape supplied separately under the creator’s paid Suno plan"
} as const;

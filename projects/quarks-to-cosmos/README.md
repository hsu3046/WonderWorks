# From Quarks to the Cosmos

Zoom through 64 powers of ten in one continuous view. Start at Earth, then go down to the quark or out to the edge of the observable universe. Past both ends the ruler turns dotted, and the scenes imagine hypotheses nobody has confirmed.

| Control | Action |
| --- | --- |
| Scroll or pinch | Zoom |
| Drag, or ← and → | Turn the view |
| ↑ and ↓ | Zoom in small steps |
| Page Down and Page Up | Next or previous stop |
| Space | Play or pause the journey |
| Quarks / Universe | Choose the direction and return to Earth |
| Ruler | Jump to any scale |
| Voyager 1 | Tap the spacecraft in the outer solar system |
| L | Show or hide the names |
| F | Full screen |

The address opens a stop directly, for example `#galaxy` or `#proton`. The IDs are in [text.js](src/text.js). Sound starts off. The information button explains what is measured and what is modeled.

The 3D code is plain WebGL 2 without a rendering library. Each scale is its own scene, drawn around one number: the power of ten of the view's height in meters. [main.js](src/main.js) moves that number, blends up to three neighboring scenes and lowers the resolution only when frames arrive late.

| File | Scenes |
| --- | --- |
| [cosmos.js](src/cosmos.js), [voyager.js](src/voyager.js) | Moon, solar system, stars, galaxies and the oldest light |
| [macro.js](src/macro.js), [campus.js](src/campus.js) | Earth, Korea, the chip plant, the wafer and the chip |
| [room.js](src/room.js), [people.js](src/people.js), [person.js](src/person.js), [body.js](src/body.js), [hand.js](src/hand.js) | Cleanroom and its workers |
| [micro.js](src/micro.js) | Wiring, transistor, crystal, atom, nucleus, proton and quark |
| [unknown.js](src/unknown.js) | Below the quark |

Run the repository setup once, then use `npm run dev --prefix projects/quarks-to-cosmos` and open port 4238. `npm test --prefix projects/quarks-to-cosmos` checks the stops, names and units. The work was first published as a Korean page. This edition translates its text and leaves the 3D scenes unchanged.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)

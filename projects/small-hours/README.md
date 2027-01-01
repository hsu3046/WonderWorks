# Small Hours

Wind up a tin car and drive it through a sleeping house. The kitchen counter, the living room rug and the flooded bathroom floor are three small worlds, each with twelve sugar stars on the way to its far end.

| Control | Action |
| --- | --- |
| W A S D | Drive |
| E | Wind it up. The car stops first when it is still running |
| Space | Full spring, a short burst of speed |
| Arrow keys, or drag the picture | Look around |
| C | Let the car drive itself, or take over again |
| P | Save a photo |
| R | Start the room over |
| Esc | Pause and choose another room |
| Touch | Slide on the left to steer, press the pedals on the right |

A wound car rolls on by itself for about half a minute. The ring round the key button shows how much of the spring is left. When it is empty the car coasts to a stop and waits for the key. While it drives itself it winds itself, too.

Without the gallery the page opens in the language of the browser. `?lang=ko` and `?room=bath` choose both by hand. With reduced motion on, the camera stays steadier and winding is shorter.

## How it works

The rules of the car know nothing about the picture. [drive.ts](src/drive.ts) moves it in fixed steps over a [place](src/place.ts), which says how high the ground is and what it is made of. [tracks.ts](src/tracks.ts) paints what the wheels leave behind into one picture that lies over the ground. The materials read it to sink, to darken and to bend.

| File | Part |
| --- | --- |
| [drive.ts](src/drive.ts), [place.ts](src/place.ts) | Steering, wheels, bumps, floating and the car that drives itself |
| [winding.ts](src/winding.ts) | Winding the key before each start and on the way |
| [layout.ts](src/layout.ts), [living.ts](src/living.ts), [bath.ts](src/bath.ts) | Where everything stands in the three rooms |
| [kitchen.ts](src/kitchen.ts), [lounge.ts](src/lounge.ts), [washroom.ts](src/washroom.ts) | What the three rooms look like |
| [tracks.ts](src/tracks.ts) | Ruts in the flour, wet marks and combed yarn |
| [pool.ts](src/pool.ts), [sea.ts](src/sea.ts) | Coffee and sea |
| [rug.ts](src/rug.ts), [cat.ts](src/cat.ts) | A rug of single yarns and the cat that sleeps on it |
| [car.ts](src/car.ts), [view.ts](src/view.ts), [lens.ts](src/lens.ts) | The car, the camera behind it and a close-up lens |
| [sound.ts](src/sound.ts) | Three tunes and every sound, made in code |
| [loading.ts](src/loading.ts), [gallery.ts](src/gallery.ts) | Loading picture for each room and the changes inside the gallery |

Run the repository setup once, then use `npm run dev --prefix projects/small-hours`. `npm test --prefix projects/small-hours` drives all three rooms without a picture.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)

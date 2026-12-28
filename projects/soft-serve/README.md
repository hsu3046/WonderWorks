# Soft Serve

Run a soft serve machine by hand. Pull the lever, steer the cone and stack a swirl of your own. Add toppings and sauce, then turn the result into a poster.

| Control | Action |
| --- | --- |
| Hold the lever, the Pour button or Space | Pour |
| Slide down or up while holding, press ↓ or ↑, or set Flow | Pour more or less. The flow stays where you leave it |
| Slide sideways while holding, or press ← or → while pouring | Move the cone. A small shake of the hand does not |
| Hold Space or the Pour button and drag the picture | Pour with one hand and move the cone with the other |
| Tap a flavor | Choose one flavor, or two for a twist |
| Tap a cone or cup, or drag it to the machine | Change the container |
| Drag a jar over the cone and shake it | Drop toppings |
| Drag a bottle over the cone | Drizzle sauce |
| Drag the ice cream, or ← and → | Turn it |
| Scroll, pinch, or press + or - | Zoom |
| F, C, T and S, then 1 to 9 | Open a tray and choose from it |
| Enter | Serve |
| Esc | Go back from the poster |
| R | Start a new cone |

On the poster, tap the ice cream or press Space to take a bite, drag the stickers, choose a paper, type a title and move the Melt slider. Save PNG exports 2160 × 2700 pixels. Sound starts off.

With reduced motion on, the camera stays still, the ice cream does not sway, scenes fade into each other and nothing melts until you move the slider.

## How it works

The swirl is one strand. While the lever is down, the nozzle keeps adding rings of ice cream to it. [pile.ts](src/pile.ts) lets each ring fall, finds the height of what lies below and settles there, so the flow and the place of the cone become the shape. When you let go, the strand thins and winds up into the peak. When the weight ends up on one side, the whole cone leans.

The ice cream is soft. Inside a cone or cup the first lap follows the wall and spreads until it touches, wherever you hold the container. Laps that rest on each other run together at the seam, and their undersides sag a little.

Every ring is also written into a small distance field, a 3D grid that stores how far each point is from the surface. A jar held near the cone is drawn over the middle of the ice cream. Toppings roll down its slope and stick, sauce follows its grooves, and a bite subtracts a sphere from it.

| File | Part |
| --- | --- |
| [pile.ts](src/pile.ts), [field.ts](src/field.ts) | Falling strand, stacking, lean and the distance field |
| [strand.ts](src/strand.ts) | Ridged ice cream, light passing through it and sauce on its surface |
| [crumbs.ts](src/crumbs.ts), [pieces.ts](src/pieces.ts) | Eight kinds of toppings and how they tumble |
| [sauce.ts](src/sauce.ts), [drips.ts](src/drips.ts) | Pouring sauce and melting drips |
| [bite.ts](src/bite.ts), [deform.ts](src/deform.ts) | Bites, leaning and melting |
| [machine.ts](src/machine.ts), [shelf.ts](src/shelf.ts), [container.ts](src/container.ts) | Machine, shelves, cones and cup |
| [poster.ts](src/poster.ts) | Papers, title, ribbon, stickers and the PNG |
| [audio.ts](src/audio.ts) | Every sound, made in code |

Run the repository setup once, then use `npm run dev --prefix projects/soft-serve` and open port 4241. `npm test --prefix projects/soft-serve` checks the stacking, the lean, the bend and the sound.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)

# Good Dog

A small white dog walks, runs, swims and rests in a meadow late in the day. Everything is drawn live: there is no
recorded motion, and the hair, grass, water, butterflies and birds are built in code.

| Part | File |
|---|---|
| Hair: ribbons rooted in the skin, and light that passes through them | `src/coat.ts`, `src/dog.ts` |
| Steps, swimming, lying down, looking and shaking | `src/motion.ts` |
| Ball: flight, bounce, floating, and the way round trees | `src/ball.ts` |
| Ground, grass, plants, trees and stones | `src/land.ts`, `src/grass.ts`, `src/plants.ts`, `src/trees.ts`, `src/stones.ts` |
| Pond: ripples, pebbles, mirror | `src/pond.ts` |
| Butterflies and sparrows | `src/butterflies.ts`, `src/plumage.ts`, `src/sparrows.ts` |
| Sky, shadows, haze and lens | `src/env.ts`, `src/lens.ts` |

## Controls

| Input | Action |
|---|---|
| W A S D, left half of a touch screen | Walk |
| Shift | Turn running on and off |
| Space | Lie down. Any step gets up again. After a while it stretches its hind legs out behind |
| B or the button, then a click or a tap | Throw a ball there. The dog runs, or swims, after it, sniffs it, cocks its head, scrapes at it with a front paw and asks for a game |
| Mouse | The dog looks where you point and turns round to it |
| Drag, arrow keys | Look around |
| Wheel, two fingers | Come closer |
| P | Pause |

The picture gets smaller on a slow graphics card and larger again when there is time to spare. Sun, wind, haze and
soft focus are in the settings, and the meadow goes on while they are open.

## Work on it

```sh
npm run dev --prefix projects/good-dog -- --port 5291
npm test --prefix projects/good-dog
npm run build --prefix projects/good-dog
```

`npm test` walks the dog without a browser and measures its paws. The other files in `tests/` play the running work
in Chrome: keys and touch, birds, grass, speed and the built page. They use the browser helper of the
[wonder-3d-web-studio](https://github.com/hsu3046/wonderworks-skills) skill. `tools/rig_dog.py` rebuilds
`public/dog.glb` from the original mesh, which is not in the repository. See [SOURCE_NOTICE.md](SOURCE_NOTICE.md) for
sources and rights.

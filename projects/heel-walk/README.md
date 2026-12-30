# Heel to Toe

A woman in a long coat walks in high heels. Nothing here is recorded motion: the walk is calculated from the
moments at which her shoes touch the floor.

| Step | File |
|---|---|
| When and where each shoe lands | `src/plan.ts` |
| Shoe, ankle, hips, knees, chest, head and arms, in that order | `src/gait.ts` |
| Coat skirt, belt, ponytail and earrings | `src/soft.ts` |
| The body that is moved, drawn with its shoes and cloth | `src/rig.ts`, `src/feet.ts`, `src/walker.ts` |

The walk and the cloth are worked out once at 240 steps a second and then read back. Any moment therefore looks
the same, whether you play up to it or jump to it. **Compare** shows the first version of the walk: quicker, further,
and moved at an even pace.

## Controls

| Input | Action |
|---|---|
| Drag, arrow keys | Look around her |
| Wheel, two fingers | Come closer |
| Space | Pause and play |
| `,` `.` | One frame back or forward |
| C, B | Compare the two versions, show the bones |

## Work on it

```sh
npm run dev --prefix projects/heel-walk
npm test --prefix projects/heel-walk
npm run build --prefix projects/heel-walk
```

The tests measure the walk: shoes that do not slide, legs that never overstretch and cloth that stays outside the
legs. `tools/build.sh` rebuilds `public/walker.glb` from the original mesh, which is not in the repository. See
[SOURCE_NOTICE.md](SOURCE_NOTICE.md) for the starting point and the rights to the body.

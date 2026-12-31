# Heel to Toe

A woman in a long coat walks in high heels. Nothing here is recorded motion: the walk is calculated from the
moments at which her shoes touch the floor.

| Step | File |
|---|---|
| When and where each shoe lands | `src/plan.ts` |
| Shoe, ankle, hips, knees, chest, head and arms, in that order | `src/gait.ts` |
| Coat skirt, belt, ponytail and earrings | `src/soft.ts` |
| Runway, wall of light, lamps, guests and the mirror in the floor | `src/stage.ts`, `src/beams.ts`, `src/crowd.ts`, `src/mirror.ts` |
| The body that is moved, drawn with its shoes and cloth | `src/rig.ts`, `src/feet.ts`, `src/walker.ts` |

She walks like a model on a runway: a step of 66 cm every half second, both feet on one line, the knee first, the hips
tipping over a straight leg, and above them an open chest, long arms and a level head with its eyes straight ahead. At
the end she stops with her weight on one leg. All of this is in `tuned` in `src/gait.ts`, her bearing in `poise`.

Her weight goes with the front foot. The neck stays right above the hips instead of behind them (`lean`, `ahead`), and
the waist takes up the sway of the hips, so the head keeps to the middle line. The knee behind gives way before its foot
leaves the floor (`ready`, `leave`); held straight, it would push her up and back. Every landing has a beat: the hips are
there at once, go a touch too far and hold until the next one (`beat`).

The stage follows her as well. Each heel sends a ring of light over the floor and the wall, lamps wake as she comes, heads
turn after her and cameras flash when she stops. In **Show** the time alone moves the camera (`shots` in `src/main.ts`);
touching the picture takes it over. **Bones** brings up the light and lays a rule beside the walk.

Nothing above the hips is stiff. Chest, head, arms, wrists and fingers hang from the part below them like weights on
springs: each sets off a little later, swings a little too far and settles. She also breathes, and no two swings of her
arms are quite alike. The amounts are in `give` in `src/gait.ts`, a hand at rest is in `src/rig.ts`.

The walk and the cloth are worked out once at 240 steps a second and then read back. Any moment therefore looks
the same, whether you play up to it or jump to it. **Compare** shows the first version of the walk: short steps
at an even pace, with a stiff upper body.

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
legs. They also fail when the upper body goes stiff, a hand is
jerked or she loses her bearing. `tools/build.sh` rebuilds `public/walker.glb` from the original mesh, which is not in the repository. See
[SOURCE_NOTICE.md](SOURCE_NOTICE.md) for the starting point and the rights to the body.

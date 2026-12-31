# Heel to Toe

A woman in a long coat walks in high heels. Nothing here is recorded motion: the walk is calculated from the
moments at which her shoes touch the floor, and those are the beats of the music.

| Step | File |
|---|---|
| When and where each shoe lands | `src/plan.ts` |
| Shoe, ankle, hips, knees, chest, head and arms, in that order | `src/gait.ts` |
| Coat skirt, belt, ponytail and earrings | `src/soft.ts` |
| Music that stays on her steps | `src/music.ts` |
| Runway, wall of light, lamps, guests and the mirror in the floor | `src/stage.ts`, `src/beams.ts`, `src/crowd.ts`, `src/mirror.ts` |
| Backstage: rails, mirrors, flight cases and the back of the set | `src/backstage.ts` |
| The shoe: leather, lining, stitches, sole and heel | `src/pump.ts`, worn in `src/feet.ts` |
| Slimmer legs than the model came with | `src/figure.ts` |
| Hands with three joints in every finger, and their nails | `src/hand.ts`, moved in `src/hands.ts` |
| Hair, strand by strand, on the measured scalp | `src/hair.ts`, `src/scalp.ts` |
| The body that is moved, drawn with its cloth | `src/rig.ts`, `src/walker.ts` |

She walks like a model on a runway: a step of 79 cm on every beat at 126 beats a minute, both feet on one line, the knee
first, the hips tipping over a straight leg, and above them an open chest, long arms and a level head with its eyes straight ahead. All
of this is in `tuned` in `src/gait.ts`, her bearing in `poise`.

From the front her legs are straight and close together. They hang a little nearer to the middle than those of the model
(`CLOSER` in `src/rest.ts`), the knees point in by a few degrees and brush past each other (`knees`), and the foot in the
air passes right beside the ankle that stands (`around`).

A round takes eighteen bars. She comes along the passage backstage, turns the corner, goes through the gate and to the end of the
runway, poses, turns round, goes back in and leaves round the other corner. The lights go down while she still walks and come up
with the next round, so nobody sees her jump back to the start. The beats of all that are in `show` in `src/gait.ts`, the lights
in `glow` in `src/show.ts`.

The corners are bent into the walk last (`Bend` in `src/plan.ts`). Her weight is worked out as if she walked straight on, and then
the whole way is laid round the corner, she with it. There she takes shorter steps, sets her feet a little further apart, leads
with the head and leans in, and the foot in the air follows the bend instead of cutting through the other leg.

For the turn the free foot steps ahead and lands on its ball, and both feet turn on their balls (`spin` in `src/plan.ts`). The walk
is solved as she sees it, with herself in the middle and her way ahead, and then turned with her. So the way back is the same walk.

At the end of the runway she poses. The hip that carries her goes out and up, the shoulder above it sinks, the free knee falls in, and
one beat after the last step her hand lies on that hip. The arm is solved from the shoulder to a place on the coat, so the
hand stays there while she breathes. Then the head turns. All of it is in `pose` in `src/gait.ts`.

The step is long because the leg in front is all but straight. The shin is thrown forward early (`kick`), so the knee is down to about
5° well before the heel lands, and the foot reaches on until it does (`arrive`, `swing`),
and the hips stay as close below the height that both legs allow as a body can that is caught and sent up again (`catch`,
`beneath` in `src/signal.ts`). Her legs are 6 % longer than those of the model (`LONG` in `src/rest.ts`). The knee is bent by about 12° as the heel comes down and by about 15° under the weight.

Her weight goes with the front foot. The neck stays right above the hips instead of behind them (`lean`, `ahead`), and
the waist takes up the sway of the hips, so the head keeps to the middle line. The knee behind gives way before its foot
leaves the floor (`ready`, `leave`), and the heel goes on rising so that the shoe never halts (`after`); held straight, it would push her up and back. Every landing has a beat: the hips are
there at once, go a touch too far and hold until the next one (`beat`).

The stage follows her as well. The lamps along both sides turn to her feet, only those near her are lit, and one more goes with her
right above, so she always walks in a pool of light. Each heel sends a ring of light over the floor and the wall, heads
turn after her and cameras flash when she stops. In **Show** the time alone moves the camera (`shots` in `src/main.ts`);
touching the picture takes it over. **Bones** brings up the light and lays a rule beside the walk.

The music keeps its own time and the walk leans towards it, by a twelfth of its pace at most. After a pause or a jump the
song moves to the nearest place that fits instead. In slow motion she steps on every second or fourth beat. A round lasts
whole bars, so the beat goes on when it starts again, and the cuts of the show fall on beats as well.

Nothing above the hips is stiff. Chest, head, arms, wrists and fingers hang from the part below them like weights on
springs: each sets off a little later, swings a little too far and settles. She also breathes, and no two swings of her
arms are quite alike. The amounts are in `give` in `src/gait.ts`, a hand at rest is in `src/rig.ts`.

The model came with short thick fingers, so her hands are not part of it. `src/hand.ts` lists the bones, how far they reach and
how thick the flesh around them is, and melts all of that into one skin. Flesh from knuckle to knuckle and skin between the fingers
keep the joints from standing out. The nails lie on top, long on the fingers and short on the thumb. `tools/cut.mjs` takes the old
hands off inside the sleeves.

Her hair is drawn as strands: about 6,000 combed back over the head and 1,900 in the ponytail, which follow the chains of `src/soft.ts`.
Light runs along a strand in two bands instead of making a spot. At the hairline every strand begins thin and in the colour of the
skin. For that `tools/hair.mjs` measures the head from where the hair is tied, presses the hair of the model flat and lets the
painted edge fade out, so no second hairline shows below the strands. Phones draw about half as many strands, each a little wider.

The walk and the cloth are worked out once at 240 steps a second and then read back. The cloth of a whole round takes a few seconds, so a
worker does it beside the page (`src/cloth.worker.ts`) and she sets out as soon as the beginning is there. Any moment therefore looks
the same, whether you play up to it or jump to it.

## Controls

| Input | Action |
|---|---|
| Drag, arrow keys | Look around her |
| Wheel, two fingers | Come closer |
| Space | Pause and play |
| `,` `.` | One frame back or forward |
| B | Show the bones and where each shoe lands |
| M | Music on and off |
| T | Timeline and tools on and off |

The settings hold the same switch and one that ends the show after one round. Until the tools are on, only the views are on the
picture; the shortcuts work all the same.

## Work on it

```sh
npm run dev --prefix projects/heel-walk
npm test --prefix projects/heel-walk
npm run build --prefix projects/heel-walk
```

The tests measure the walk: shoes that do not slide, legs that never overstretch and cloth that stays outside the
legs. They also fail when the step gets short, the front knee
stays bent, a landing misses the beat, she faces another way than she goes, the drawn sole leaves the floor of the calculation, the upper body goes stiff or a
hand is jerked. `tools/build.sh` rebuilds `public/walker.glb` from the original mesh, which is not in the repository. See
[SOURCE_NOTICE.md](SOURCE_NOTICE.md) for the starting point and the rights to the body.

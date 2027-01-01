# Heel to Toe

A woman walks in high heels, in a long coat and eleven other outfits. Nothing here is recorded motion: the walk is calculated from the
moments at which her shoes touch the floor, and those are the beats of the music.

| Step | File |
|---|---|
| When and where each shoe lands | `src/plan.ts` |
| Shoe, ankle, hips, knees, chest, head and arms, in that order | `src/gait.ts` |
| Coat skirt, four other skirts, belt, ponytail and earrings | `src/soft.ts`, cut in `src/sheets.ts`, drawn in `src/skirt.ts` |
| Music that stays on her steps | `src/music.ts` |
| Runway, wall of light, lamps and the mirror in the floor | `src/stage.ts`, `src/beams.ts`, `src/mirror.ts` |
| Guests: how they sit, and how they are drawn | `src/guests.ts`, `src/crowd.ts`, packed by `tools/guests.mjs` |
| Backstage: rails, mirrors, flight cases and the back of the set | built by `tools/backstage.py` and `tools/surfaces.py`, shown by `src/backstage.ts` |
| Twelve pairs of shoes over one last: five cuts, two heels, straps, lining, stitches and sole | `src/pump.ts`, worn in `src/feet.ts`, their leather in `dressShoe` in `src/looks.ts` |
| Slimmer legs and a slightly smaller head than the model came with | `src/figure.ts` |
| A slim waist, the hips under the cloth, and how a skirt or a coat widens over them | `src/trunk.ts` |
| Hands with three joints in every finger, and their nails | `tools/hand.py`, joints in `src/hand.ts`, moved in `src/hands.ts` |
| Twelve outfits: colours, cloth, belt, shoes, nails | `src/looks.ts`, parts told apart by `tools/paint.py` and `tools/plain.py` |
| Hair, strand by strand, on the measured scalp | `src/hair.ts`, `src/scalp.ts` |
| The body that is moved, drawn with its cloth | `src/rig.ts`, `src/walker.ts` |
| One head on two bodies: the coat and a plain top | `src/dressed.ts`, fitted by `tools/join.mjs` |

She walks like a model on a runway: a step of 79 cm on every beat at 126 beats a minute, both feet on one line, the knee
first, the hips tipping over a straight leg, and above them an open chest, long arms and a level head with its eyes straight ahead. All
of this is in `tuned` in `src/gait.ts`, her bearing in `poise`.

From the front her legs are straight and close together. They hang a little nearer to the middle than those of the model
(`CLOSER` in `src/rest.ts`), the knees point in by a few degrees and brush past each other (`knees`), and the foot in the
air passes right beside the ankle that stands (`around`).

The first round takes 70 beats, 33 seconds. She comes along the passage backstage, turns the corner, goes through the gate and to the end of the
runway, strikes three poses, turns round and goes back in with a look over her shoulder. Every later round begins just inside the gate, on beat 10
(`again`), so from one outfit to the next it takes fifteen bars, 29 seconds. The lights go down for two beats while she still walks,
so nobody sees her jump back. The beats of all that are in `show` in `src/gait.ts`, the lights
in `glow` in `src/show.ts`.

The corners are bent into the walk last (`Bend` in `src/plan.ts`). Her weight is worked out as if she walked straight on, and then
the whole way is laid round the corner, she with it. There she takes shorter steps, sets her feet a little further apart, leads
with the head and leans in, and the foot in the air follows the bend instead of cutting through the other leg.

The turn is one movement (`front`, `behind` and `hips` of `show` in `src/gait.ts`). The free foot steps ahead and lands on its ball, both feet turn on their balls
(`spin` in `src/plan.ts`), and the same foot walks on three beats later. Hips, chest and head each get quicker and then slower, once, and never stop on the way. Four
short steps were lively but went in jerks. Two things made an earlier turn on the spot look like a dance, and both are gone: arms that flew out,
and a stop before and after it. Now one hand stays on her hip until she walks, the other arm hangs back a little (`trail`), and the turn begins in the step before it and ends
in the step after it. She goes round by way of the guests, and her head stops half way and stays with them while the rest of her goes on; on the other side
there is only a wall. The walk is solved as she sees it, with herself in the middle and her way ahead, and then turned with her. So the way back is the same walk.

At the end of the runway she poses, about a bar each time. First the hip that carries her goes out and up, the free knee falls in, and
one beat after the last step her hand lies on that hip. Then the weight goes to the leg in front while the other hand lies on
the other hip, and at last both hands lie on the hips. No hand goes higher than the belt. As she walks off she is still looking at the guests, over her shoulder now. The list
is `poses` in `src/gait.ts`: beats, weight, hips, chest, knees, head, and for each hand a place on the coat (`Reach`). The arm is
solved from the shoulder to that place, so the hand stays there while she breathes. The hips set out first, the elbow leads the
hand, and the head comes last. An elbow open to about a right angle looks at ease; folded up tight it looks like a shrug.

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
turn after her and cameras flash when she stops (`src/flashes.ts`). A flash is there in full from one picture to the next and has gone after a tenth of a second.
It lights her, the floor and the heads around it, and leaves a point with a soft glow and a few short rays in the lens. As she settles in a pose more than a hundred and fifty go off within two seconds, most of them at once, in between nobody keeps time, and
while she walks there are some now and then. Never more than three in a second light the hall, because more can harm people who are sensitive to flicker; the others are only small points in the dark. Without motion there are none. In **Runway** the time alone moves the camera (`shots` in `src/main.ts`);
touching the picture takes it over. **Front** and **Back** keep to her: they go round the corners with her, and when she turns at the end
they pass on the side of the guests to the other side of her (`around` in `src/show.ts`). **Bones** brings up the light and lays a rule
beside the walk. The marks of her shoes show only with the tools or the bones.

The hall is dark, so that one feels it is full and looks at her (`DIM` in `src/crowd.ts`). The 104 guests are four people in nine ways to
sit: hands in the lap, legs crossed, leaning forward, arms folded, chin in the hand, and four ways to film her. More than half of them film all the time
(`filming` in `src/crowd.ts`), and the screens shed a little light on their faces and hands. `src/guests.ts` bends the bodies once, gives half of them longer hair and puts chairs under them; `src/crowd.ts` draws all
who are alike in one go and changes height, build, skin, hair and clothes from seat to seat. Their pictures are only 256 pixels wide,
too few for a face, so the shader draws the eyes, lids, brows and lips. The eyes look at her, sometimes they blink, and the head turns after
her with a little delay. Nobody may block the view, and nobody should pop up while she walks past either (`shown` in `src/crowd.ts`). As long as the camera is over the
runway, no guest beside it can be in the way, so all of them stay. Only when it stands among the seats or behind them are those left out who sit
nearer than she does. While the camera swings round with her at the end, guests grow out of the dark or back into it instead of being switched on and off.

A browser stays silent until somebody touches the page, so the first key or click starts the music, unless it was meant for the sound
itself. The music keeps its own time and the walk leans towards it, by a twelfth of its pace at most. After a pause or a jump the
song moves to the nearest place that fits instead. At half speed she steps on every second beat, at double speed twice on each. A round lasts
whole bars, so the beat goes on when it starts again, and the cuts of the show fall on beats as well.

Nothing above the hips is stiff. Chest, head, arms, wrists and fingers hang from the part below them like weights on
springs: each sets off a little later, swings a little too far and settles. She also breathes, and no two swings of her
arms are quite alike. The amounts are in `give` in `src/gait.ts`. A hand at rest is in `src/rig.ts`: the first finger is the
straightest, the little one bends most, and they lean towards each other. `curl` closes them, the thumb goes its own way (`thumb`).

The model came with short thick fingers, so her hands are not part of it. They are a real hand, scanned and sculpted, from a body in
Blender Studio's Human Base Meshes. `tools/hand.py` takes it off at the forearm and gives it joints, weights, a warmer colour at
the knuckles and tips, and varnished nails. The sample lay open with every finger a little spread and bent. `src/hand.json` keeps those angles,
so a pose is told as the angle of a joint itself and `src/rig.ts` takes off what the sample had. The right hand is the left one in a mirror.

Where one cloth ends and the next begins no picture is fine enough: seen close, the edge has teeth. So `tools/paint.py` and `tools/borders.py` decide for
every triangle whether it is coat, sweater, trousers or skin, and write a small picture, `public/parts.webp`, of how far each place is from the nearest edge. `src/looks.ts`
draws the edge from that, sharp at any distance. The big picture only keeps the light and shade of the cloth, in grey. In the same way `src/face.ts` draws what
lies between her eyelids from numbers, after the outline of the painted eye. The hairline thins out strand by strand (`src/hair.ts`).

A coat that hangs open shows its inside. The back of the front edges takes the colour of the lining. `tools/cut.mjs` takes the old hands off, puts a dark lining and
a turned hem into each sleeve, and `src/walker.ts` lines the skirt.

## Behind the gate

`tools/backstage.py` builds the room in Blender from numbers: rails with 43 pieces of clothing on hangers, shoes, dressing tables with mirrors and bulbs, cases, a dress form, and the
plywood and timber at the back of the wall. The first rail holds coats and skirts of this show. Its lamps never move, so Cycles works out once how much light reaches each point,
and that is kept in the colour of the point, together with the number of its surface. `tools/surfaces.py` draws those surfaces, fourteen grey
pictures that repeat: plywood, timber, painted wall, velvet, twill, knit, two checks, leather, satin, canvas and so on.

Light on the floor is a sheet of its own that is added to what the lacquer mirrors, and she keeps some of it off. The three mirrors lie in
one plane, so the room is drawn once more for all of them, and only while a camera backstage can see them (`reflect` in `src/backstage.ts`).

## Twelve outfits

She changes while the lights are down, so every round shows another outfit. One picked in the settings is on her at once, and the next round goes on from there: see [Hair and cloth](#hair-and-cloth). Six are the coat in other cloths.
`public/parts.webp` says which part of the picture is coat, wool or trousers, and `src/looks.ts` lays colour, weave and gloss over it in
the shader. No picture is loaded for a change, so nothing halts. The pattern is measured on her body at rest: it crosses from the chest to the skirt and stays in the cloth
as she moves. The checks are our own, no house pattern is copied.

Most colours and cloths follow what was reported from the shows for winter 2026/27 and summer 2027:

| Outfit | What it follows |
|---|---|
| Midnight wool | [Midnight blue as the winter colour of several houses](https://graziamagazine.com/us/articles/chanel-dior-prada-gucci-and-valentino-are-all-betting-on-the-same-color-this-winter-and-its-not-black-not-gray-and-not-navy-25497/) |
| Oxblood leather | [Burgundy, the most counted colour besides the neutrals](https://www.lesswrong.com/posts/MCHFTeCzr757bkduf/fw26-color-stats) |
| Glen check | [Checks among the trends for winter](https://fashionunited.com/news/fashion/fall-winter-2026-fashion-trends-what-will-be-a-hit-in-stores/2026080673889) |
| Cobalt and white | [Cobalt for 2027](https://www.whowhatwear.com/fashion/fashion-color-trends-2027) |
| Buttercream satin | [Butter yellow](https://www.whowhatwear.com/fashion/fall-fashion-color-trends-2026) and [satin shoes](https://www.whowhatwear.com/fashion/fall/satin-shoe-trend-fall-2026) |
| Royal purple | [Coats in royal purple](https://www.whowhatwear.com/fashion/fall-winter-coat-trends-2026) |
| Moss suit | [Skirt suits](https://fashionunited.com/news/fashion/ss27-womenswear-trends-the-key-looks-from-new-york-london-milan-and-paris-fashion-weeks/2026100775061) and [olive and moss green for summer 2027](https://www.whowhatwear.com/fashion/trends/spring-summer-2027-fashion-trends) |
| Leather and check | [Trim leather jackets](https://www.whowhatwear.com/fashion/trends/spring-summer-2027-fashion-trends) and [grids and checks](https://theimpression.com/the-spring-2027-collections-trend-forecast/) |
| Lavender evening | [Fluid satin](https://www.whowhatwear.com/fashion/runway/new-york-fashion-week-trends-spring-summer-2027), [skirts down to the floor](https://www.whowhatwear.com/fashion/trends/spring-summer-2027-fashion-trends) and [lavender among the colours of the season](https://fashionunited.com/news/fashion/pantone-nyfw-spring-summer-2027-color-trend-report-the-top-10-colors/2026092174743), put together by us |
| Scarlet satin dress | [Fluid satin that ends below the knee](https://www.whowhatwear.com/fashion/runway/new-york-fashion-week-trends-spring-summer-2027) |
| Ivory and long leather | [Skirts down to the floor, and leather](https://www.whowhatwear.com/fashion/trends/spring-summer-2027-fashion-trends) |
| Emerald and black | Our own, after no report |

From the seventh to the ninth the coat ends at the waist and a skirt takes over: a closed ring of cloth (`src/sheets.ts`), worked out like the coat. Every
column of it is held off her legs in its own direction, or a fast shin would slip through between two threads. The upper part keeps the cut of the coat.

The last three need another top, without a collar. For them there is a second body, `public/dress.glb`, in a plain top with long sleeves and trousers and
without a head of its own. Both bodies hang on the same bones. Of the first one only the head is drawn, of the second only what lies below a sloping plane
from under the chin to the hair at the back of the neck (`SEAM` in `src/rest.ts`). There `tools/join.mjs` lays the points of the second neck on the surface of the first
and gives them its shading and weights, and `tools/plain.py` takes over its colour, so nothing shows where they meet. A test measures the gap.

## Waist, hips and two lines

The models came with a straight trunk. `waisted` in `src/trunk.ts` takes the waist in on both of them, and every pin of the cloth goes with it. The coat and
what is under it do not get the same line: the coat is worn over everything and keeps some air, 80 cm round the waist, while a skirt, trousers and the plain
top lie on her at 61 cm. Below the waist the cloth lies on hips that are given by a small table of widths and depths. Each column of a skirt is cut
along the slope of the hips where it hangs, so the seat stays smooth and the folds begin below it.

Her hands lie on those same hips. They have two shapes, one that hangs and one that is laid round something (`shapes` in `src/hand.ts`), and every finger has angles
of its own. A test measures the skin of the hand against her hips in each pose.

## Shoes

The walk is solved for one last, so the height of the heel and the length of the foot are the same in all outfits. Everything else changes: how the leather is cut (`lines` in
`src/pump.ts`), the heel, the straps, and the leather itself, which the shader draws on the flat last, so it stays in its place as the toes bend.

| Outfit | Shoe | What it follows |
|---|---|---|
| Midnight wool | Red patent pump with a strap | Our own |
| Oxblood leather | High vamp, pressed into scales | [High vamps](https://www.whowhatwear.com/fashion/runway/fall-winter-shoe-trends-2026) |
| Glen check | The check of the coat in black, white and grey, without its red line, black toe and heel | [Toes in another colour](https://www.whowhatwear.com/fashion/runway/spring-summer-shoe-trends-2027) |
| Cobalt and white | White slingback, cobalt toe, heel and strap | [Two tones](https://www.marieclaire.com/fashion/fall-2026-shoe-trends/) |
| Buttercream satin | Satin, cut away at the sides, gold strap and heel | [Satin](https://www.whowhatwear.com/fashion/runway/fall-winter-shoe-trends-2026) |
| Royal purple | Petrol suede with a T-strap, purple toe and heel | [T-straps](https://www.marieclaire.com/fashion/fall-2026-shoe-trends/) |
| Moss suit | Snake print slingback on a block heel | [Animal prints](https://www.whowhatwear.com/fashion/runway/fall-winter-shoe-trends-2026) |
| Leather and check | Oxblood ankle boot on a block heel | Our own |
| Lavender evening | Covered with sparks, silver strap | [Jewels](https://www.whowhatwear.com/fashion/runway/spring-summer-shoe-trends-2027) |
| Scarlet satin dress | Silver, cut away at the sides, two straps | [Metal](https://www.whowhatwear.com/fashion/runway/spring-summer-shoe-trends-2027) |
| Ivory and long leather | High vamp, woven from strips | [Woven leather](https://www.whowhatwear.com/fashion/runway/spring-summer-shoe-trends-2027) |
| Emerald and black | Black suede, cut away at the sides, gold toe and heel | [Toes in another colour](https://www.whowhatwear.com/fashion/runway/spring-summer-shoe-trends-2027) |

## Hair and cloth

Her hair is drawn as strands: about 6,000 combed back over the head and 1,900 in the ponytail, which follow the chains of `src/soft.ts`.
Light runs along a strand in two bands instead of making a spot. At the hairline every strand begins thin and in the colour of the
skin. For that `tools/hair.mjs` measures the head from where the hair is tied, presses the hair of the model flat and lets the
painted edge fade out, so no second hairline shows below the strands. Phones draw about half as many strands, each a little wider.

The walk and the cloth are worked out once at 240 steps a second and then read back. The cloth of a whole round takes a few seconds, so a
worker does it beside the page (`src/cloth.worker.ts`) and she sets out as soon as the beginning is there. Any moment therefore looks
the same, whether you play up to it or jump to it.

Somebody who picks an outfit does not want to wait for that. So its cloth begins only half a second before the moment one sees (`justBefore` in
`src/soft.ts`), settles on her pose and sets off at her speed. While the settings are open the show rests, and one of each cut is hung up for that moment
(`browse` in `src/main.ts`): then she has on what you click. If it does not hang yet, she keeps her clothes on and walks on until it does.

## Controls

| Input | Action |
|---|---|
| Drag, arrow keys | Look around her |
| Wheel, two fingers | Come closer |
| Space | Pause and play |
| `,` `.` | One frame back or forward |
| B | Show the bones and where each shoe lands |
| M | Music on and off. The first key or click starts it |
| T | Timeline and tools on and off |

The settings hold the same switch, one that ends the show after one round, and the outfits. `?look=7` in the address starts with the seventh. Until the tools are on, only the views are on the
picture; the shortcuts work all the same.

## Work on it

```sh
npm run dev --prefix projects/heel-walk
npm test --prefix projects/heel-walk
npm run build --prefix projects/heel-walk
```

The tests measure the walk: shoes that do not slide, legs that never overstretch and cloth that stays outside the
legs. They also fail when the two necks come apart, the step gets short, the front knee
stays bent, a landing misses the beat, she faces another way than she goes, the drawn sole leaves the floor of the calculation, the upper body goes stiff or a
hand is jerked. `tools/build.sh` rebuilds `public/walker.glb` from the original mesh, and `public/dress.glb` and `public/hand.glb` when you
name their sources as well. None of the sources is in the repository. The room behind the gate needs no source: the last lines of `tools/build.sh` make it again. See
[SOURCE_NOTICE.md](SOURCE_NOTICE.md) for the starting point and the rights to the body.

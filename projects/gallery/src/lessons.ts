// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// These are new teaching exercises, deliberately smaller than the gallery scenes.
export type Lesson = [effect: string, answer: string, first: string, motion: string, remix: string, check: string];
export const lessons: Record<string, Lesson> = {
  gyeongbokgung: [
    'How do I give a palace flyover depth?',
    'Separate the gate, courtyard and distant ridge. A slow camera move makes the gate pass faster than the mountain, giving the eye a sense of distance.',
    'Draw an imaginary palace in three layers with sweeping tiled roofs, a red gate and a misty pine ridge. Extend each layer beyond both edges.',
    'Slide the gate 60 pixels, the courtyard 25 and the ridge 5 during a slow sideways camera move. Let me scrub the move by dragging.',
    'Turn this into a winter visit. Add snow to roof edges and make three small scene thumbnails that glide to different views.',
    'Drag to both ends. If sky shows through a side, widen that layer before increasing travel.'
  ],
  'golden-temple': [
    'How do I animate a pagoda reflection?',
    'Reflect the skyline into a clipped pond. Offset narrow bands of the reflection by different amounts to suggest ripples without redrawing every tile.',
    'Build five stacked eaves from one repeated roof shape. Frame them with scarlet maples and reserve the lower third for a still reflecting pond.',
    'Cache the skyline on a second canvas. Flip it below the waterline and shift thin horizontal strips with two overlapping sine waves. Let a tap make a local ripple.',
    'Change sunset to blue hour. Light a few windows and stretch their reflected gold vertically. Keep the roof outlines sharp.',
    'The shoreline should meet its mirror. If motion stutters, halve only the reflection resolution and compare.'
  ],
  harbor: [
    'How do I make a boat float on waves?',
    'Read the wave height at the bow and stern. Their average lifts the hull and their difference tips it, so the boat follows the same water you see.',
    'Draw a quiet bay, a wooden pier, a small skiff in profile and warm windows on a distant house. Use one gently undulating line as the water surface.',
    'Sample that line at both ends of the boat to control height and pitch. Let me drag the boat horizontally and leave a fading wake.',
    'Add a mist button that slowly softens distant cliffs and brings up lantern reflections without hiding the boat.',
    'Check the boat at a crest and a trough. If it floats above the waves, use the same time and coordinates for hull and water.'
  ],
  koenji: [
    'How do I create a tracking shot beside a train?',
    'Start with the platform still, then match the camera speed to a carriage. A face in one window holds steady while posts sweep past.',
    'Draw a dusk platform with a row of lit train windows. Put one original passenger silhouette at the first door and posts in the foreground.',
    'Start the train on a tap. Ease the camera up to its speed over two seconds, then track that door. Move the nearest posts fastest.',
    'Make it a rainy morning. Let the camera fall behind as the passenger gives a small wave. Tap again to replay.',
    'Watch the first door during the middle of the shot. If it drifts, derive the camera position from the train position.'
  ],
  tension: [
    'How do I make a spider web react to touch?',
    'Connect a wheel of points with springy threads. Fix the outer anchors, let the inner points move and pass tension through neighboring strands.',
    'Draw a dewy web between two twigs against a soft green background. Connect 18 spokes with 12 rings. Keep a list of linked points.',
    'Drag the nearest point and let it spring back with damping. Break a link if stretched too far. Have a small spider approach the touch along intact links.',
    'Add a moonlit palette and crossfade the light over one second. Give droplets transparent centers and a tiny offset glint.',
    'Tear a strand across the route. If the spider crosses the gap, recalculate its path using only intact threads.'
  ],
  canopy: [
    'How do I reveal an owl through moving leaves?',
    'Put a nearly still subject between layers of foliage. A small opening in the nearest leaves can reveal the eyes before the rest of the face.',
    'Draw a warm brown owl perched in shadow. Layer distant foliage behind it and two close leafy branches in front, leaving a narrow gap.',
    'Make the foreground sway more than the background. Move the gap with my pointer and let the owl blink once when both eyes come into view.',
    'Turn the forest into a moonlit garden. Use a cool rim on the feathers and add three slowly wandering fireflies.',
    'The eyes should be discoverable on a phone. If they stay hidden, widen the opening at narrow aspect ratios.'
  ],
  lightning: [
    'How do I draw branching lightning?',
    'Split a line into smaller segments and move each midpoint sideways. Shorter, dimmer forks and a lingering glow give the bolt a clear direction.',
    'Draw a charcoal sky, a soft compact cloud and a silver dome. Connect them with a single jagged path built by displacing midpoints.',
    'On tap, grow two or three thin forks from the path toward the ground. Fade a soft halo behind a bright core. Keep it user-triggered with no strobe.',
    'Make a violet storm in a glass terrarium. Show one subdued reflected bolt in its base and give the cloud a slow drift.',
    'A single tap should produce one trace. If it jitters, generate the path once and animate only its length and opacity.'
  ],
  'commerce-globe': [
    'How do I make a skateboard follow a ramp?',
    'Define the ramp as a curve. Use its height beneath each wheel to set the deck angle, and switch to a free arc only while airborne.',
    'Draw a side view of a seaside skate park with a curved ramp, two wheels and a board. Start with a straight run into the curve.',
    'Let left and right keys or two touch zones move the board. Align the wheels to the ramp and use a tap to jump with gravity.',
    'Add a low rail and a trail of colored chalk that appears only while both wheels touch the concrete.',
    'Roll slowly onto the curve. If a wheel clips through, sample both wheel positions instead of the deck center.'
  ],
  afterglow: [
    'How do I animate a sunset drive?',
    'Project repeated road markers from a vanishing point. Increase their spacing and apparent speed near the camera while keeping the horizon stable.',
    'Draw a road beside a copper lake from the driver’s seat. Set a fixed horizon, a low sun and dark rows of pines.',
    'Move lane marks and trees toward the viewer using perspective. Recycle them in the distance. Let me drag the sun lower to lengthen shadows.',
    'Make an eight-second loop with a bend in the road. Replace the sun with a pale moon and add tiny reflected lights across the lake.',
    'Check where markers reappear. If they pop, fade them in close to the horizon.'
  ],
  whiteout: [
    'How do I animate a drifting car on snow?',
    'Keep the car’s heading separate from the direction it is sliding. Gradually align velocity with the wheels to control the feeling of grip.',
    'Draw a snowy street grid from directly above, a small red car and a start button. Keep streets wide enough for turns.',
    'Use arrow keys or drag to steer. Let the body turn before the velocity follows, and draw two fading tracks from the rear wheels.',
    'Add blue ice patches with lower grip and a timed route through three gates. Offer a centered restart after the finish.',
    'Release the controls after a turn. If sliding never stops, apply drag based on elapsed time.'
  ],
  abduction: [
    'How do I stage a slow UFO reveal?',
    'Hold the camera still and change the light on familiar objects first. A delayed glimpse of the source makes a small motion feel consequential.',
    'Draw a rainy roadside shop with a parked van, a wet road and a dark pasture. Leave most of the sky empty.',
    'On tap, sweep a cold reflection across the road, then reveal a dim ellipse of lights over the pasture two seconds later.',
    'Move the scene to a lonely ferry landing. Let mist split under the lights and make the water settle after they vanish.',
    'Cover the top half of the scene. If the approach is invisible, strengthen the moving reflection before brightening the sky.'
  ],
  quarantine: [
    'How do I build a tense corridor game?',
    'Repeated doorways establish depth. Move them outward from a vanishing point and let approaching silhouettes interrupt the rhythm.',
    'Draw a long hospital corridor with repeating door frames and a bright exit. Add a centered Start button and a timer.',
    'On Start, advance through the corridor. Let me switch between three lanes with swipes or arrows to avoid ghostly silhouettes.',
    'Turn it into a museum after dark. Let the paintings watch the player and offer Restart after a collision or reaching the exit.',
    'Restart twice. If the corridor speeds up each time, reset the clock and reuse one animation loop.'
  ],
  'last-train': [
    'How do I make an empty train feel uncanny?',
    'Establish a predictable rhythm of passing lights, then interrupt it. A slow door reveal works best when the viewer already knows what should be outside.',
    'Frame closed sliding doors from inside an empty train. Draw overhead handles, cold fluorescent strips and dark glass with faint interior reflections.',
    'Slide platform lights across the windows at regular intervals. On tap, slow to a stop, hold for a beat, then separate the two door panels.',
    'Reveal a second carriage hanging over black water. Keep the interior level and let only the reflected carriage sway.',
    'Watch the seam as the doors open. Clip the exterior to the doorway so it never covers seats or handles.'
  ],
  watershed: [
    'How do I animate a river flyover?',
    'Draw the river first and shape the valley around it. Following a point a little ahead of each bend keeps the camera from swinging too abruptly.',
    'Sketch a winding river through layered green hills from above. Use a smooth path and widen the water downstream.',
    'Move the viewpoint along that path. Aim slightly downstream and ease into turns. Let a horizontal drag look left and right without leaving the route.',
    'Follow a snowy meltwater stream into a broad delta instead. Introduce small tributaries and brighten the water as it reaches the coast.',
    'Check the tightest bend. If the view whips around, smooth the look direction over several samples.'
  ],
  kyoto: [
    'How do I make a fast night flight over a city?',
    'Use a near layer of roof edges, a middle layer of windows and a slow skyline. Close objects crossing the frame create speed without accelerating the camera.',
    'Draw an invented night district with sloping roofs, a wet central avenue, warm shop windows and a dark mountain silhouette.',
    'Fly straight down the avenue at steady speed. Recycle building rows, stretch lamps into broken road reflections and let a tap pause the flight.',
    'Move the route above a canal. Add red bridge arches that pass under the viewer while the distant skyline barely moves.',
    'Pause at the nearest roof. If the street seems to jump, wrap each row only after it leaves the frame.'
  ],
  ocean: [
    'How do I animate a school of fish?',
    'Give each fish a heading. Blend the group’s direction with a pull toward its center and a small push away from close neighbors.',
    'Draw 40 small silver fish in a blue gradient sea. Give each a pointed nose, forked tail and a slightly different speed.',
    'Steer the fish as a school. Limit how quickly they turn, align each nose with its velocity and let a pointer scatter nearby fish.',
    'Make a twilight version where a brief silver flash travels through the school as the fish turn. Add slow shafts of light.',
    'Move through the center. The fish should part and regroup. If they collapse into one point, increase short-range separation.'
  ],
  shabon: [
    'How do I give soap bubbles a rainbow rim?',
    'Keep the center almost clear. Concentrate color near the curved edge and rotate a narrow spectrum around it as the bubble moves.',
    'Draw a pale hillside and one transparent soap bubble. Put a thin rainbow band around the edge and a white crescent near the top left.',
    'Blow a bubble from each touch. Let it drift upward on a gentle crosswind, wobble slightly and move the rim colors independently.',
    'Set the scene beside a station at sunset. Reflect a warm horizon near the bottom of each bubble and let a second tap pop it.',
    'You should see the hill through the middle. If it looks like a marble, lower the center opacity and narrow the rim.'
  ],
  pendulum: [
    'How do I make two pendulums drift out of sync?',
    'Give the pendulums slightly different lengths. The longer one swings more slowly, so they leave and return to alignment without random motion.',
    'Draw two brass pendulums hanging beneath pointed cathedral arches. Set their lengths in a ratio of 1 to 1.12 and start them at the same small angle.',
    'Swing each bob on a fixed-length arc. Use a period proportional to the square root of length and drive both from the same clock. Tap to pause.',
    'Add bands of colored window light across the stone floor. Let each pendulum cast a moving shadow across those bands.',
    'Follow one bob near the end of a swing. It should slow down while the cable stays taut.'
  ],
  christmas: [
    'How do I make a paper village pop up?',
    'Attach each paper shape to a crease. Rotate it around its bottom edge as the book opens, and shorten its shadow as it stands up.',
    'Make an open paper book with a visible spine using CSS perspective. Put three cutout houses flat on its pages, each hinged at its base.',
    'Let a drag open and close the cover. Connect the houses to the same opening progress, staggering their rise slightly. Support a tap to toggle.',
    'Replace the houses with a tiny snowy theater. Raise paper curtains in front of a new character and add hand-cut stars behind it.',
    'Stop halfway. If a house hovers, place its transform origin at the crease and keep it inside the moving page.'
  ],
  aquarium: [
    'How do I make an aquarium feel deep?',
    'Arrange plants and fish on several depth planes. Near leaves move farther during a pan and occasionally hide fish passing behind them.',
    'Draw a planted tank with a sandy floor, driftwood and six fish at three depths. Use softer contrast in the distance.',
    'Sway plants from their roots, animate fish tails from the body outward and let me tap a fish to follow it with a gently delayed camera.',
    'Turn the tank into a blackwater stream. Add amber light, a slow current and a few bubbles released from behind the driftwood.',
    'Follow a fish past a plant. If it always stays on top, draw the layers from back to front.'
  ],
  pond: [
    'How do I make ripples pass over swimming koi?',
    'Separate the fish from the water surface. Distort a small part of the underwater picture as each expanding ring crosses it.',
    'Draw three orange and white koi under a green pond from above. Give each fish a curved spine and place lily pads around the edges.',
    'Move the tails in a wave that grows stronger toward the tip. At a tap, spread two fading rings and bend the fish image only near their edges.',
    'Scatter cherry petals on the surface. Let a ripple nudge the nearest petals and leave the others still.',
    'Tap empty water. If the whole pond shifts, restrict the distortion to a narrow band around the traveling ring.'
  ],
  foliage: [
    'How do I animate a tree through four seasons?',
    'Give each leaf a fixed position and a slightly different schedule for budding, changing color and falling. A single year slider can then drive the whole tree.',
    'Draw one branching tree with 150 leaves. Store each leaf’s attachment point, size and a repeatable timing offset.',
    'Add a year slider. Grow the leaves, shift them from green to gold, then let them fall in loose spirals. Make the motion reversible.',
    'Add a windy autumn afternoon. A gust should bend the thin twigs more than the trunk and carry detached leaves farther.',
    'Scrub back to spring twice. If positions change, reuse the original leaf data instead of rolling new random values.'
  ],
  skyglider: [
    'How do I make a gliding animal feel airborne?',
    'Bank the body into a turn and let the tail follow a moment later. Terrain passing at different speeds gives the glide altitude.',
    'Draw a flying squirrel from behind, with a broad gliding membrane and a curved tail. Place it above three layers of pine-covered ridges.',
    'Steer with a drag or arrow keys. Bank into turns, ease back to level and let the tail follow with a short delay. Move the nearest ridge fastest.',
    'Set the glide over a blue valley at dawn. Let a tap start a gentle descent into a clearing and slow the foreground on landing.',
    'Change direction quickly. If the tail detaches, anchor its base to the body and delay only the tip.'
  ],
  cocoon: [
    'How do I animate silk strands breaking?',
    'Hang one glowing form from several threads. When a thread breaks, redistribute its load among the remaining threads so the next break comes sooner.',
    'Suspend an oval silk lantern from five slightly curved threads. Build its surface from many thin looping lines over a dim amber core.',
    'On tap, kindle the lantern, tighten the strands and break them one at a time. Let the remaining anchors pull the lantern sideways before it falls.',
    'Arrange three lanterns above a dark pool. Give each a different weight and let the falling glow reflect on the water.',
    'Watch the final thread. The lantern should pivot around it until it snaps, then accelerate downward.'
  ],
  membrane: [
    'How do I make an elastic outline tear?',
    'Join points around a soft rim with springs. Below a stretch limit the shape recovers. Past the limit one link opens and particles can escape.',
    'Draw a luminous teal ring of 48 connected points around a translucent interior. Place a dozen drifting specks inside it on a dark slide.',
    'Let me pull a point. Resist changes in area and damp the rebound. Tint strained links amber and open a gap when one reaches twice its resting length.',
    'Let specks drift out through the gap, then slowly close it. Give the rim a second faint outline that follows each deformation.',
    'Try one gentle pull and one long pull. If specks leak through intact edges, check their movement against the closed segments.'
  ],
  crawler: [
    'How do I make a spider walk across text?',
    'Measure the words after the browser lays them out. Use their screen positions as footholds and move the spider toward a selected word.',
    'Typeset a short original poem. Wrap each word separately and draw a tiny eight-legged spider on a transparent layer above the text.',
    'Tap a word to send the spider along the line. Alternate groups of four feet. Fade the chosen word on arrival while keeping its space.',
    'Make it a blackout poetry toy. Leave the uneaten words in gold and add a button to restore the poem.',
    'Resize the window. If the spider walks between lines, measure the word positions again after the text wraps.'
  ],
  jelly: [
    'How do I make fruit jelly wobble?',
    'Connect the outline with springs and keep the enclosed area nearly constant. A tug then makes the opposite side bulge before the slice settles.',
    'Draw a round citrus slice with a pale rind, orange segments and a soft shadow. Anchor the segment tips to points around the rim.',
    'Drag any rim point to stretch the slice. Preserve its area, add damping and let it bounce when released. Make the segments deform with the skin.',
    'Double-click or double-tap to switch to a seeded watermelon. Let a swipe across it split it into two independently wobbling halves.',
    'Pull the edge and release it. If the fruit keeps gaining energy, use smaller physics steps and increase damping.'
  ],
  bloom: [
    'How do I turn a bouquet into a QR pattern?',
    'Give each petal a destination on a square grid. Keep the finished pattern still, with crisp edges and empty space around it.',
    'Draw a small vase and three blossoms with individual petals. Keep a starting position and color for each petal.',
    'On tap, unfold the petals into a square mosaic with staggered timing. Tap again to return every petal to its own flower.',
    'Let me choose a local black-and-white QR image. Reveal that unmodified image at the end of the animation with its white margin intact. Keep the file on this device.',
    'A decorative mosaic is not a QR code. Scan the finished image with another device and check the destination before sharing.'
  ],
  foil: [
    'How do I make a foil invitation catch the light?',
    'Keep the paper matte and confine a moving highlight to the printed design. A hinge on the cover turns a flat card into an invitation.',
    'Create a folded ivory card with a botanical line drawing in gold, an original monogram and a handwritten note inside. Use CSS perspective.',
    'Tilt the card gently toward the pointer. Sweep a narrow highlight across the gold lines only. On tap, open the cover from its left edge.',
    'Make a midnight-blue birthday invitation with copper constellations and an editable note. Let another tap close the card.',
    'Tilt in both directions. If the whole sheet glows, clip the highlight to the printed lines.'
  ],
  prism: [
    'How do I make a holographic trading card?',
    'Let the card tilt and the color band slide at different rates. A fine pattern inside that band creates the impression of a layered foil.',
    'Draw a portrait card with an original sunbird illustration, ornate border and readable title. Keep artwork, lettering and shine on separate layers.',
    'Map pointer movement to a subtle perspective tilt. Move a diagonal rainbow highlight across the artwork in the opposite direction. Ease back on release.',
    'Add two original cards with a moon and a comet. Cycle through them on short taps, wrap after the third and reserve drags for tilting.',
    'Drag and release. If the card advances, distinguish taps from drags by the distance traveled.'
  ],
  chroma: [
    'How do I make a liquid gradient loop?',
    'Warp a color field with periodic waves. Drive every wave from the same repeating phase so its position and speed match across the loop.',
    'Fill the frame with a field of coral, deep plum and peach. Blend three broad regions with soft edges and no hard outlines.',
    'Bend the field with two sine waves. Animate them over eight seconds using whole cycles. Render at half resolution if needed and let me pause on a tap.',
    'Turn the bands into a twisting ribbon. Let dragging change the amount of twist while keeping the palette and the loop length fixed.',
    'Compare the last second with the first. If the seam jumps, remove any random offsets that change between frames.'
  ],
  origami: [
    'How do I animate a paper fold?',
    'Split the sheet at a crease. Keep points on that line stationary and rotate the moving face around it, revealing the reverse side.',
    'Draw one square of paper as two triangular faces meeting along a diagonal. Use a different color on the back and draw the crease faintly.',
    'Add a slider that rotates one triangle through 180 degrees about the diagonal in 3D. Darken the contact shadow as the paper closes.',
    'Turn the folded triangle into a simple paper bird by adding a pair of hinged wings. Give them a slow, slightly asymmetric beat.',
    'Stop at 90 degrees. If there is a gap, check that both ends of the diagonal remain fixed.'
  ],
  dearly: [
    'How do I animate a stack of letters?',
    'Offset each envelope in depth and tilt it as it passes the center. The nearest letter stays flat long enough to read.',
    'Draw five cream envelopes with original illustrated stamps, short fictional addresses and paper shadows. Center one envelope and fan the others above and below.',
    'Let a wheel or vertical swipe move through the letters with a gentle snap. Keep the center letter level and tilt the distant ones away.',
    'Open the selected envelope on tap. Lift a short editable note behind its front flap, keeping the text entirely in this browser.',
    'Swipe one letter at a time. If a distant envelope covers the center, sort the stack by distance from the selection.'
  ],
  'studio-8277': [
    'How can I show where warm air gathers in a studio and its office?',
    'Use one floor plan for both rooms. Keep each heater and fan at the same coordinates while you switch between temperature maps at different heights.',
    'Draw a top-down photo studio with two ceiling heaters and a smaller office with a wall heater. Leave a doorway between the rooms and show a sample temperature grid with a cool-to-warm legend. Label the data as illustrative.',
    'Let me switch between ankle, desk and ceiling height and compare heaters alone with a fan near the office door. Animate the change between sample grids and keep the temperature scale fixed.',
    'Add a second fan near a studio window. Draw arrows showing both fan directions and show the average change in each room, excluding walls and solid furniture.',
    'Switch heights and check that the fan markers stay still. Switch back to heaters alone and verify that both fans disappear and the change reads zero.'
  ],
  'quarks-to-cosmos': [
    'How do I zoom from a planet down to an atom?',
    'Build each scale as its own small scene. Keep one number, the power of ten of the view’s height, and fade to the next scene when it fills the screen.',
    'Draw four simple scenes on one canvas: a planet, a city block, a leaf and an atom. Give each a real height in meters and store it as a power of ten.',
    'Let scrolling change that power of ten. Scale each scene from it, fade between neighbors and show the current height with a scale bar.',
    'Add a Play button that rests at each scene for three seconds. Ease into every jump, stretch the light into streaks at top speed and brake hard on arrival.',
    'Zoom in, then back out. If a scene jumps in size, draw both scenes at the same height in meters while they fade.'
  ],
  'lock-in-youth': [
    'How do I light a storefront at dusk?',
    'Contrast a cool street with warm pools of light behind glass. A faint moving reflection helps separate the window from the objects inside.',
    'Build an imaginary street facade from rectangles in perspective. Add a glass storefront, an amber display plinth, a courtyard and a sign you invent.',
    'Let me pan across the facade. Shift a dim reflection in the glass more slowly than the frame and reveal a display object behind it.',
    'Add a dusk slider. Fade the sky toward indigo before lighting the sign, then let a narrow strip of light spill onto the pavement.',
    'Pan to each side. If the reflection slips onto the wall, mask it to the inside of the window frame.'
  ],
  cassette: [
    'How do I animate the reels of a cassette?',
    'Advance one length of tape between the spools. The smaller spool must turn faster to carry the same length past the window.',
    'Draw a translucent cassette with two toothed hubs, a dark tape band and an original handwritten label. Start with most of the tape on the left.',
    'Add Play, Stop and Rewind. Transfer tape area from one reel to the other and calculate rotation from the current radius. Clamp the ends.',
    'Add an iridescent label that shifts from pink to violet as I drag. Preserve the tape position when the label changes.',
    'Stop, then play again. Neither reel should jump. If both spin equally, divide the tape speed by each reel’s radius.'
  ],
  'cd-collection': [
    'How do I animate a shelf of CD cases?',
    'Give each case a home position. Move just the selected case forward and rotate its lid around a separate hinge after it clears its neighbors.',
    'Arrange eight CD cases on a dark shelf with original geometric album covers and fictional titles. Give clear edges a thin white highlight.',
    'Click a spine to slide its case forward and turn the artwork toward me. Tap the cover to hinge it open and reveal a reflective disc.',
    'Add an alphabetical arrangement and a circular one. Return the current case to its slot before switching between them.',
    'Choose a second case while the first opens. If they intersect, finish returning the first before extracting the next.'
  ],
};

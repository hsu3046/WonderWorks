# Plush Parlor · ふわふわ堂

- Face the glass of a single Japanese prize booth. A white and strawberry carriage hangs in front of a soft blue prize poster. A shelf of seated samples sits above the loose pile.
- Hold right, release, look through the side, hold away, release. The two scoops descend, close, lift and return. The next credit starts on the pile you left.
- Aim for real weight, varying silhouettes, velour under moving light, and the pause before a toy slips free.
- Nothing teleports to the grabber. The only way to earn a prize is to drop it into the front-left opening.
- A private Wonderworks draft for desktop and touch with a self-contained local build. Original faces, cabinet art and sounds.

## Visual research

[SEGA's machine description](https://www.sega.jp/arcade/detail/ufo-catcher-9-third/) shows curved arms, rubber scoops, illuminated panels and a separate display. [The illustrated brochure, p. 2](https://www.hitstyle.com.hk/catagory/sega/UFO%20CATCHER%20DUET.pdf#page=2) gives 1685 × 1050 × 2005 mm for the full twin cabinet of a related model. Here a single custom wider bay is designed independently.

[Photographs of small prizes in situ](https://www.kurege.jp/how-to-get-small-stuffed-toy) informed the low clear guard, a rectangular well, rows of stock behind a handful of loose mascots and a bed of white, translucent and pink balls. In the size comparison photo the ears, short limbs, fabric loops, gathered seam at the chin and embroidered cheeks change how a toy reads at a distance. [Banpresto](https://bsp-prize.jp/brand/2/sub/20/) lists 8 and 11 cm mascots. [FuRyu](https://www.furyu.jp/news/2026/07/opanchu/) lists 10 and 22 cm items. [A physics teacher's account](https://president.jp/articles/-/81655?page=2) distinguishes classic two-arm handling from the three-arm layout common with oversized prizes. No reference images, brands or characters are used as game assets.

The playfield measurements, arm length, speed, forces, masses and friction values are design estimates. Measurements in the simulation use SI units. No calibration against a physical machine is claimed.

## Cabinet and viewpoint

The interior spans 1350 × 752.4 mm. The underside of the canopy rises from 750 to 975 mm above the prize deck. The deck, lower cabinet and 275 × 280 mm front-left opening stay at the original elevation. Raising the upper bearing and parked claw together preserves their 163 mm separation. The rear sample shelf rises 171 mm to stay visible above the pile. The scoops, sewing patterns, prize masses and 194 mm/s horizontal drive retain their scale.

The player walks beside the front pane, rounds either corner, then continues parallel to the side pane. The cabinet, tile floor and surrounding booths share fixed world coordinates. Eye position and gaze change together. The camera holds its focal length as the player steps to the side or leans in. The small vertical movement fades when the player stops. Reduced motion skips the walking transition and disables automatic leaning.

## Contact and suspension

The mixed tray starts with 120 toys, ranging from an approximately 8 cm mascot to a 33 cm plush. The small and large trays hold 168 and 36. Eight display samples sit on a separate shelf.

On refill, the existing 86, 112 or 22 prizes settle under gravity before the next 34, 56 or 14 drop onto them. Loose shoulders near the front give the paddles access to the lower layer. Rotating each pattern can bring a paw or a long ear close to the glass. The loader checks the rotated parts against the panes and the temporary barrier over the well, then moves close neighbours to separate drops. The tray settles again with the barrier removed before the claw is mounted. A fixed seed reproduces the opening view. Subsequent refills vary size, pose and position.

Eight Blender patterns have separate material, fur, accessory and seam information. The pattern axes match the collision model. Each head, paw, ear and torso contributes its own weighted, offset ellipsoid to the inertia tensor. Where a part has a flat base, the pattern role determines which part receives it. Some paws share the same height as a different pattern’s base.

Rapier runs at 120 steps per second with seven solver iterations. The slide drives a counterbalanced body through a damped suspension. A change in rail velocity or the tension of the off-centre lead excites two directions of swing. Extension changes the angular speed and restoring torque. A collar limits tilt while allowing the paddles to react separately to a glancing touch. The camera tracks the commanded rail position so it does not cancel the small movements of the suspended head. The shaft and the coil run between sockets on the carriage and housing.

The two motorized hinges limit torque and stored error. The head descends at up to 310 mm/s through the extra travel, easing to 238 mm/s near the pile. A sustained upward reaction or sufficient compression of the drive stops descent. After a short pause the arms close, then the hoist takes up the load slowly. The paddles carry a prize through contact and friction alone. The score is recorded only when the centre passes the sensor 135 mm below the deck inside the well.

Each loaded collider can contract by up to 5.4 mm at reference scale with a smaller limit on narrow pieces. This alters the next physics step. A separate 9 × 12 × 9 displacement grid drives the visible cover and fur. The four strongest contacts flatten local patches. The material below the grip lags and sags under load. Stitched fasteners sample their attachment points.

The cover extends beyond the collision shapes. A light brush can reach the pile before the filling carries a load, and the edges of a scoop can extend beyond all four patches. After the fabric moves, `src/contact.ts` checks the cover and the fibres against the rounded bars, pins and rubber shoes in each moving finger's own coordinates. Each connected fabric panel shares a reference inside the nearest stuffed part. This keeps neighbouring vertices on the same side of a thin plate and lets the panel bend around the tip. The shadow pass uses the same surface. At startup the renderer prepares two versions of each material. Prizes out of reach can skip the extra vertex data and contact calculations. This correction only changes the visible fabric. Rapier continues to determine the load, the slip and the payout.

The grid follows the pressed and recovering patches. A stationary surface can reuse its texture until the displacement or shading changes. Moving prizes and those within reach of the two arms update their cloth every frame. Neighbours barely moving elsewhere take turns refreshing the grid. The rigid bodies and compressible contact pads keep their 120 Hz step during play.

After payout the lower layer can keep the entire pile awake through tiny corrections at the contacts. Once the carriage has been idle for 2.8 seconds, the machine checks the travel of the centres and the estimated travel at ear tips. If the whole pile stays within 2.5 mm of its resting poses for a second and the chute is clear, the bodies sleep in place. The next contact wakes them through the physics engine.

## Prize well

The backing deck ends at the outside of the 10 mm lining on both edges of the opening. The coloured bands meet edge to edge. Only the lining presents a face to the opening. Previously, part of the backing shared the depth of the upper pink band, causing white stripes and flashes as the view changed. The regression test projects fixed locations on that band through a moving camera.

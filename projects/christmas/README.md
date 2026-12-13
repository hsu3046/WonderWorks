# The Night Before Christmas

A four-spread pop-up book set to an English Christmas song. © 2026 [AIB Inc.](https://www.aib.vote). The original code is licensed under GNU GPL v3. See [credits and media notes](SOURCE_NOTICE.md).

## Play the book

Open the standalone HTML in a WebGL 2 browser. Select the cover or Play to start the song and animation. No network connection is required.

- Click or press Space to pause and resume. Select Play again after the last page to replay.
- Swipe horizontally or use the arrow keys to turn a page. With reduced motion enabled, manual turns jump straight to the next scene. Drag the timeline to inspect a fold.
- Use M or the speaker to mute the sound. KO switches the lyrics and controls to Korean. The song and cover stay in English.

## Paper and movement

The four scenes retell *A Visit from St. Nicholas*. Matte cream pages and garnet covers frame a snowy village, a moonlit sleigh, a parlour with a sleeping cat and a Christmas tree. The lighting moves from blue shadows to a warm hearth and back. Paper fibres, cut edges, a narrow depth of field and the foreground firs give the scenes their miniature scale.

Each of five leaves takes 2.96 seconds to turn. The difference between neighbouring leaf angles drives each pop-up. A pair of rigid V-folds shares one centre crease across each backdrop. Foreground cutouts pivot on scored feet, with less clearance near the spine. Roof panels and the tree fold along secondary hinges. A small damped motion settles the creases. This is a kinematic animation with visual clipping at page surfaces. It does not solve all collisions between individual paper parts.

The red sofa folds from cut panels. Its paired seats and armrests open into the room while the back moves away from the front rail. A hinged support tips the green cushion forward.

The recording enters 2.10 seconds after the cover appears. Page turns pass through vertical at 2.33, 12.96, 23.59, 34.18 and 45.75 seconds. The text follows the vocal. Sleigh bells accompany the opening cover. The inner pages, back cover and return to the front cover use distinct paper recordings. Tower bells, rooftop taps, sleigh bells, a crackling fireplace and a sweep of bar chimes and a bright bell on the star follow the action. The cover closes at 47.23 seconds. A final pair of notes decays as the camera pulls back for 4.77 seconds. During normal playback the audio clock drives the frames. Manual navigation compresses quiet intervals while preserving the time needed for the paper to fold. Turning a page manually plays the corresponding recording in either direction and pauses the vocal during the turn.

## Build and inspect

Use Node 24 or newer. For a standalone source archive, run `npm install` in this directory. In the original Wonderworks workspace the project shares the existing toolchain in `projects/fish/node_modules`.

- `npm run dev` serves the player on localhost port 4192.
- `npm test` checks the two directions of travel, leaf angles, V-fold geometry, hinge clearance, stack heights and captions.
- `npm run build` runs strict TypeScript checks and produces `dist/The-Night-Before-Christmas.html`. It includes the renderer and MP3 in one file.

Append `?still` to enable the export API. Call `window.book.seek(seconds)` to inspect a pose. At a 1920 × 1080 viewport with device scale 1, call `window.book.frame(n / 48)` for integer n from 0 through 2495. Each result is a base64 JPEG with English lyrics. Decode `await window.book.audio()` from base64 as a stereo WAV and mux it with the frames at 48 fps. The complete film runs for 52 seconds.

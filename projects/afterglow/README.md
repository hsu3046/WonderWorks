# Before the Last Light Fades

Take a quiet sunset drive around a 3.07 km mountain lake circuit. The interactive scene requires a WebGPU-capable browser and a hardware adapter.

## Drive

To run the player in the Wonderworks checkout, use `npm run dev --prefix projects/afterglow` from the repository root after the usual project setup. In the standalone ZIP, use Node 24 or newer, run `npm install` in the extracted project, then `npm run dev`. Open http://127.0.0.1:4218/.

Choose **Drive**, then hold W or ↑ to pull away. On a touch screen use the steering controls on the left and the pedals on the right. The car starts stationary. Choose **Cruise** for a hands-free drive that slows before the bends. A circuit takes about four minutes.

| Control | Action |
| --- | --- |
| W / ↑ and S / ↓ | Accelerate and brake. Either pedal cancels cruise. Release both to coast. |
| A / ← and D / → | Steer. Release for gentle lane guidance. |
| H or steering wheel button | Toggle steering assistance. The shoulder always slows and guides the car along the road. |
| C or Cruise | Toggle automatic driving. Turning cruise on enables steering assistance. |
| G or location name | Show the lake circuit and your position. |
| Drag / R | Look around / restore the forward view and right lane. |
| Space or tap the view | Pause or resume. |
| F / M | Full screen where available / toggle sound. |

The route returns to Lantern Point via the bridge, wooded switchbacks, an open-sided shelter, meadows and a small wharf. There is no finish line. Use `?at=171` to start at the bridge or `?at=2380` for the wharf. Set the sun with `?sun=4` (2° to 15°).

## Watch the original

Use the original film link on the opening screen or append `?film`. This retains the original 40-second WebGPU drive. Click or press Space to start and pause. Drag or use WASD to look around. R restores the original gaze and lighting. Append `?t=14&paused` to inspect the lake with the controls visible.

Comma and period step backward and forward by a frame. Left and right seek five seconds when the slider is unfocused. The rate button cycles through 1×, 1.5×, 2×, 0.5× and 0.25×. Loop toggles continuous playback.

## Sound

The scene waits for your input. The score plays at its original tempo while the road sound responds to speed and pedal load. At a full stop the music continues and tyre noise fades away.

The instrumental was generated with ElevenLabs Music v2.5 through Higgsfield. A 7.6-second crossfade carries the closing strings into the opening piano. The road layer adapts [Highway drive interior by gecop](https://freesound.org/people/gecop/sounds/521766/) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Its bass follows the axle spacing and joints of the original 40-second route. To rebuild that layer with Node 24 and FFmpeg, save the source recording as `out/audio/521766-gecop.mp3` and run

```sh
ffmpeg -v error -i out/audio/521766-gecop.mp3 -ar 44100 -ac 2 -f f32le pipe:1 | node renderer/road-sound.mjs | ffmpeg -f f32le -ar 44100 -ac 2 -i pipe:0 -codec:a libmp3lame -b:a 192k public/road.mp3
```

## Optional offline render

Run these commands from this directory on a Metal-capable Mac with the macOS SDK, Apple Clang, Make, FFmpeg with libx264, and ffprobe.

- `make` builds the renderer. The executable loads the Metal source at runtime from this directory.
- `bash render.sh` renders 960 frames at 3840 × 1608, 32 shutter samples each. It writes the master, smaller copy, poster and preview to `out/`. `bash render.sh --encode-only` reuses an existing master.
- `node tests/verify-film.mjs out/Afterglow-4K.mp4 out/afterglow.mp4` checks metadata and decodes every frame.
- `npm test` checks driving dynamics, route continuity, camera geometry, tree placement, instance bounds and original film controls. `npm run build` creates the static player.

The web player uses `public/valley.bin`, `public/dusk.mp3` and `public/road.mp3`. Use `make public/valley.bin` to regenerate the tree positions and masks on macOS. The website builds directly from these assets on any platform. To inspect the reference time without encoding a movie, run

```sh
out/render 1920 804 16 336 1 1 | ffmpeg -f rawvideo -pixel_format rgba -video_size 1920x804 -i - -frames:v 1 out/frame-14.png
```

Arguments are width, height, samples per frame, first frame, number of frames, and stride. Frames are zero-based. Redirect binary standard output to a file or pipe. Diagnostics go to standard error.

## Credit

Inspired by [Dominik Kundel’s sunset drive](https://x.com/dkundel/status/2131537806073684464). No footage, code, or textures from that post are included. All scene geometry, procedural materials, render code and player are original to this project.

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3

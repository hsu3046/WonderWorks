# Coffee by the Window

Wonderworks No. 63. Jiwon speaks ten English lines in a window seat. The café has a fixed camera and keeps the hairstyle visible. The WebGL 2 player starts at 24 fps and can step down to 20 or 15 fps under load.

**After cloning, open [Coffee-by-the-Window.html](Coffee-by-the-Window.html) directly in Chrome with WebGL 2 enabled.** Press Space to start audio. This file runs offline. The pinned input under `source/` is the earlier authoring player.

For the [portrait fitting and evaluation notes](MODELING.ko.md), see the Korean walkthrough. The [media and license notes](SOURCE_NOTICE.md) cover the bundled recordings and model.

## Rebuild

Use Node 24 from the repository root. A fresh checkout needs the work's locked tools (`npm ci --prefix projects/jiwon-cafe`) only for development. Keep projects/shared and projects/gallery/tsconfig.json in the checkout. The shared runtime extends that configuration.

```sh
npm run dev --prefix projects/jiwon-cafe
npm run build --prefix projects/jiwon-cafe
```
Check `projects/jiwon-cafe/dist/index.html` in Chrome. After approval copy it over the tracked standalone and run `node projects/jiwon-cafe/verify.mjs --built` to compare that local build byte for byte. Run without the flag to check just the package. The audio, motion and geometry are embedded. No server, model download or speech API is required for playback.

The pinned source lives in `source/Jiwon-cafe.html`. Update it only from an approved Insight Engine export. Verify the new hash, all ten clips and the gallery pause and volume hooks before replacing the checksum in `vite.config.mjs`. The gallery build uses its own shared menu and loading screen. The offline build embeds both.

## Playback

The standalone build uses the Wonderworks toolbar over the full-viewport café. Start with Space or the play button. Open the gear or press Escape for volume, café ambience, music, subtitles and the frame rate. The dialogue tab holds the waveform, ten clips and audio import.

The 37-second ambient track is mixed separately, after lip analysis. It starts with speech and follows the audio clock through pauses, line selection and seeking. The master defaults to 100% and ambience to 20%. Use the café sound slider to silence it while keeping the dialogue audible. The speaker and master volume affect the entire mix.

Brisk Café Groove follows the same clock at a separate 50% default level with a 0.19 trim. The full song and café sounds loop independently after the last line or a selected excerpt. The speaker button mutes both. Pausing speech or hiding the tab stops the mix. Replay and seek restart both layers at the new dialogue position.

Only the music passes through the café speaker simulation. It softens the frequency extremes, places the speaker just to the right and adds reflections at 19 and 36 milliseconds. The voice and crowd retain their original stereo placement.

## Performance

The opening pose has a slightly wider closed smile that blends into the first phoneme over 130 ms. The full performance runs for about 88.9 seconds. Nine listening pauses of 1.0 to 1.65 seconds separate the ten lines. Captions clear and the mouth eases closed while room sound and music continue. Single-line playback omits the added gaps. The café dialogue drives the neck and upper body on the same clock as the face. The shoulders respond to pauses and follow nods with a short delay. Subtitles use 90% white with a soft shadow.

Before playback and after the final word, Jiwon breathes, blinks and shifts her gaze without mouse input. Small changes in the smile and brow follow each glance. Idle motion uses the same adaptive frame budget as speech and leaves the audio clock untouched. The head blends into playback over 480 ms. Pausing mid-line, scrubbing or enabling reduced motion suspends idle gestures.

Moving a mouse over the portrait attracts a glance. The eyes lead, followed by a small head turn and a slower neck and shoulder adjustment. After 1.15 seconds without movement the pose eases back. Scripted glances adjust the pointer target before the eye and head response filters, keeping the neck moving smoothly when attention shifts. Reduced motion disables the pointer response and the added posture cues.

## Window lighting

A broad wash from the window fills the wall. The portrait samples the upper, middle and lower portions of the window across the face, hair fibres and shoulder. Surface lighting uses the rotated mesh normals and positions. The backrest is a background image. It sits behind the shoulders. The camera button includes the chair and window light in the saved PNG.

## Shirt and neck

The café adapter filters the three pinstripe harmonics separately using their spacing in framebuffer pixels. The woven texture samples use coarser mip levels to reduce shimmer while the shoulders move. Stitching and buttons keep their own lighting. On the neck, the added muscle shading is at 18% strength. The faint violet tint follows the skin in rest coordinates and fades before the collar and jaw.

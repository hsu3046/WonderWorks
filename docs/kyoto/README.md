# 京都夜行 · Kyoto After Rain

Fly through Kyoto after dark. The browser renders the city in real time. Each flight lasts 37 seconds, and the soundtrack loops after four flights.

## Start the player

Use Node.js 24 or newer and Python 3. After the standard WonderWorks setup, run these commands from the repository root. The build uses the existing TypeScript compiler in projects/gallery. To use another compiler with WebGPU DOM types, set the TSC environment variable.

```sh
bash projects/kyoto/web_build.sh
node projects/kyoto/verify_web.mjs
python3 -m http.server 4199 --bind 127.0.0.1 --directory projects/kyoto/dist
```

Open [京都夜行](http://127.0.0.1:4199/) in a browser with WebGPU and hardware acceleration enabled. Click the scene or press Space to start. To host the player elsewhere, serve the contents of `projects/kyoto/dist` over HTTPS.

## Camera and playback

Drag to look around during the flight. Pause for a full 360° view. Resume to glide back to the flight path.

| Control | Action |
| --- | --- |
| Space or tap the scene | Play or pause |
| Drag | Look around |
| Scroll or pinch | Zoom while paused |
| Right-drag or drag with two fingers | Pan while paused |
| W A S D | Move while paused |
| Q / E | Move down or up while paused |
| Shift | Move faster |
| C | Reset the view |
| Left / right arrow | Skip back or forward three seconds |
| V | Toggle slowdowns and bursts of speed |
| I | Show frame submission rate and render resolution |
| M | Mute or unmute |
| R | Restart |
| F | Toggle full screen |

The free camera can pass through objects. Buildings beyond the flight path use simpler geometry. When you stop moving, the player combines eight samples to smooth edges and then stops drawing until the next interaction.

## Assets

The standalone build uses the prepared assets under `projects/kyoto/public/assets`. It requires no video, Blender, or Metal installation. The separate local video player on port 4198 is optional and requires the original video files. See [credits and licensing](../../projects/kyoto/SOURCE_NOTICE.md) for attribution and music rights.

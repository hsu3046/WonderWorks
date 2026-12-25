# Twenty Ways to Move

Twenty short films, each in a different genre of motion graphics: a logo animation, a data story, paper stop motion, a fighting game and sixteen more. Code computes every picture and every sound. There is no camera, no recording and no image or video generator behind them.

| Control | Action |
| --- | --- |
| Choose a film | Play it with sound, over and over |
| Play all | Play the twenty films in a row |
| Space, or a click on the film | Play or pause |
| ← and → | Last or next film. On the time slider they move through the film |
| M | Sound on or off |
| F | Fullscreen |
| Esc, or Back in the browser | Return to all films |

The address opens a film directly, for example `#04`. With reduced motion on, the wall shows still frames.

## Where the films come from

The code of each film is in [motion-samples](../../motion-samples/README.md), in the folder with the same number. Its [results](../../motion-samples/RESULTS.md) say what worked in each film and what did not (both in Korean).

This folder holds only the page. [films.ts](src/films.ts) is the programme, [main.ts](src/main.ts) runs the wall and the screen. The files in `src/films` are made from the finished films with FFmpeg:

```bash
./scripts/encode.sh          # all twenty
./scripts/encode.sh 05 17    # only these
```

| File | Purpose |
| --- | --- |
| `NN.mp4` | The film with its sound at its full size and frame rate, H.264 at 10 Mbit/s or less (16 for film 05) |
| `NN-loop.mp4` | The same film for the wall: silent, about 300,000 pixels, 30 frames a second or fewer |
| `NN.jpg` | One frame, shown until the loop starts |

The gallery preview is a montage of the finished films: `./scripts/preview.sh`.

## Run it

```bash
npm run dev     # http://127.0.0.1:4243
npm test
npm run build
```

See [SOURCE_NOTICE.md](SOURCE_NOTICE.md) for credits. The code is under the [GPL v3](LICENSE).

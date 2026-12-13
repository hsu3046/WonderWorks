# The Night Before Christmas

[Standalone pop-up book](../projects/christmas/README.md) with a 52-second timeline, an English song, English captions and optional Korean text. Select the cover or the Play button to start the book with sound. This edition is local and has no external playback dependencies.

| Time at vertical | Page action | Scene |
| --- | --- | --- |
| 2.33 s | Front cover opens | Snow falls on the village. |
| 12.96 s | First inside turn | Santa crosses the moon. |
| 23.59 s | Second inside turn | Santa brings a gift to the kitten by the hearth. |
| 34.18 s | Third inside turn | A star lights the Christmas tree. |
| 45.75 s | Back cover closes | The final greeting settles into the wreath. |

## Loading and sound

The HTML head includes the full loading sheet and the initial background. The sheet hides the player until the cover has rendered. The standalone build places the embedded script after the markup. Check both navigation and reload with the entry script delayed to verify the first paint independently of JavaScript.

The stereo sleigh phrase combines two shakes and four strikes from the Versilian Community Sample Library. The opening cover uses the same bells in both playback modes. The first flight uses two overlapping six-beat phrases. A softer reprise starts at 37.83 seconds above the tree. The recorded bar chime, bell tree and glockenspiel cue rises with the tree light from 35.70 to 36.90 seconds. Its last chord trails into the sleigh reprise. A paused forward turn into the tree spread plays the chime independently.

Effects fade independently of the carol. Paper recordings use a short rise and a longer release. The sleigh and hearth have slower fades. The individual bell notes and roof taps retain their own attack and decay. Manual turns use the same treated samples. Interrupting playback releases the old sound over 85 ms.

The three taps use a filtered wooden door recording. Each knock lands on a sung consonant near 8.04, 8.73 and 9.39 seconds. The sofa has two independent seat lids, hinged arm panels, a moving back and a folding cushion support. Its thickness decreases as the page closes.

## Timing and verification

- Each turn starts 1.48 seconds before the listed time and ends 1.48 seconds after it. The opening angle between facing leaves controls the cards. The two backdrop panels meet along a common crease. The stack adjusts as a leaf crosses the spine. Surface clipping handles hidden parts. Individual pieces do not use a full contact solver.
- The English vocal was generated via Higgsfield. The 2.10-second pickup leaves space for the first bells and cover. Distinct recorded sheets replace the original flaps. Bell tones in G major, roof knocks, sleigh bells and the hearth share a 44.1 kHz stereo mix. The mix drives the web player and supplies the film soundtrack.
- The cover rests at 47.23 s. The camera slowly pulls back over the final 4.77 s while the last two notes ring out. The audio and video end together.
- The offline file opens in Chrome at desktop and portrait viewport sizes. Fourteen automated tests cover timing, geometry, panning, manual sheet playback and the decay of the final chime. The HTML was checked for play, pause, replay, language, sound, swipes and direction changes. Physical phones and Safari remain untested.
- The film uses 2,496 frames at 1920 × 1080 and 48 fps with H.264 video and AAC audio. The [build guide](../projects/christmas/README.md) describes the fixed-clock export API. [Credits](../projects/christmas/SOURCE_NOTICE.md) cover the story, references, sound and software.

© 2026 [AIB Inc.](https://www.aib.vote)

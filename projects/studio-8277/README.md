# Studio 8277

Explore a photo studio, inspect its plan and compare winter heating layouts. The interface is in Korean.

| Tab | What to try |
| --- | --- |
| 실내 · Walk | Click the floor or use WASD to walk. Drag or use the arrow keys to look around. Press Shift to turn the fast walk on or off. Keys 1–9 select views. Walk through the open curtain by the meeting table or press 9 to enter the AIB office. |
| 모형 · Model | Drag to orbit, then zoom with the wheel or a pinch. |
| 평면도 · Plan | Select a numbered camera. Use 치수 입력 to adjust the estimated dimensions. |
| 난방 · Heating | Compare zero to three circulators and select a height. Open the 3D view to find the fan positions. Press 실시간 대류 보기 to watch the chosen layout warm up, and Space to pause it. |

The heating tab compares 40 precomputed cases for the original plan. It does not recalculate after changes to the room dimensions. The figures compare simulated temperatures against two ceiling heaters and one office wall unit running with the curtain open. Select AIB 사무실 to compare the temperature at ankle and desk height. They are not measurements or projected energy savings.

The live view solves the chosen layout again in a Web Worker, with the same incompressible Navier–Stokes solver as the published cases. The upright section and the floor show the air temperature. The streaks are dust carried by the solved wind. It covers ten minutes of preheating at up to eight times real speed, then keeps showing the final moment. It is hidden while the room uses custom dimensions.

Run the repository setup once, then use `npm run dev --prefix projects/studio-8277` and open port 4277. Append `?view=9` for the office, `?heat` for studio heating or `?heat=office` for office heating. Run `npm test --prefix projects/studio-8277` for checks. The project build also writes two self-contained HTML viewers to its dist directory.

[Heating model and validation](docs/HEATING.md) · [Source notes](SOURCE_NOTICE.md)

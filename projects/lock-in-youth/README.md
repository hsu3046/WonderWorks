# Night Pop-Up in Seongsu

A Three.js reconstruction of the pop-up store in Seongsu, Seoul, based on 17 photographs in [ONE DIRECTION M&C’s portfolio](https://onedirection.co.kr/portfolio/sk-ii-lock-in-youth-%ED%8C%9D%EC%97%85%EC%8A%A4%ED%86%A0%EC%96%B4/). Dimensions, routes and the rear facade are estimates. The source photographs from the portfolio are not included.

## Run locally

From the Wonderworks root with dependencies available, run the following commands. The local workspace shares the existing tools under `projects/fish/node_modules`. The project declares its own dependencies in `package.json`.

```sh
npm run dev --prefix projects/lock-in-youth
npm test --prefix projects/lock-in-youth
npm run build --prefix projects/lock-in-youth
```

Open the [local tour](http://127.0.0.1:4194/) in a browser with WebGL 2. After building, open `dist/Lock-in-Youth.html` directly for offline use. It embeds the scripts, styles and imagery.

## Tour controls

- Open the grid to choose from 17 views. Select **05A PITERA™ Essence** after the PITERA™ Room to see the bottle on its cast glass pedestal. Keys **1–9** still open views 01–09 and **0** opens the Engraving Bar. Views 11–16 explore Yeonmujang-gil. Tap the view name or press **R** to reset the camera.
- Drag or use the arrow keys to look around. Tap the ground or use **WASD** to walk. Press **Shift** to turn the fast walk on or off. Scroll or pinch to zoom.
- Press **L** to change between day and night outside. Press **H** or double-tap to hide or show the controls. Press **Space** to pause or play the light and projection animations. They start paused if your device asks for reduced motion.
- Open **?** to download a GLB with the building, furniture and 11 cameras. The interactive tour also includes the neighborhood, animated light, reflections and media projections. For the glass to transmit light in the GLB, use a viewer that supports glTF transmission and volume, with environment lighting enabled.

For a clean camera view, try [PITERA™ Essence](http://127.0.0.1:4194/?view=5a&clean), [Pink Glass Lock](http://127.0.0.1:4194/?view=8&clean), [Print Shop Alley](http://127.0.0.1:4194/?view=13&clean) or [Leather Studio in daylight](http://127.0.0.1:4194/?view=14&day&clean).

[Implementation and validation notes in Korean](../../docs/LOCK-IN-YOUTH.md)

## Street imagery

Street photographs by Tjwlgns on Wikimedia Commons, [Yeonmujang-gil 1](https://commons.wikimedia.org/wiki/File:%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC1.jpg), [3](https://commons.wikimedia.org/wiki/File:%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC3.jpg) and [4](https://commons.wikimedia.org/wiki/File:%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC4.jpg), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The images were converted to WebP, projected onto geometry, masked to separate sky and signage, and relit and color graded for day and night. Include these credits and the license with any shared render containing this photography.

The storefronts use 12 unlettered ground-floor images (1983 × 793) and four upper-floor panoramas (2172 × 724) made with an AI image generator. The three street photographs are 4032 × 3024. Touch devices limit texture width to 2048 pixels to conserve memory. Shop positions, alley connections and night lighting are artistic reconstructions.

Exhibition design and production by ONE DIRECTION M&C. Brand owned by SK-II. 3D reconstruction © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. Three.js © 2010–2026 three.js authors, MIT.

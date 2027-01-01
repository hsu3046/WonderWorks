# ✳ Wonderworks

[Play the collection](https://wonderworks.aib.vote) · [Collection and runtime](docs/COLLECTION.md) · [Setup](docs/SETUP.md) · [Rendering](docs/RENDERING.md) · [November and Golden Temple](docs/NOVEMBER-RENDERING.md) · [Controls](docs/CONTROLS.md) · [Recordings](docs/VIDEO-PREVIEWS.md) · [Sound effects](docs/SOUND-EFFECTS.md) · [Search](docs/SEO.md) · [Release checks](docs/FULL-AUDIT-REPORT.md)

I believe anyone can use AI to create a masterpiece of their own. I share the code, prompts and experiments behind Wonderworks so you can follow the artists who inspired me and try your own ideas.

## Explore the collection

Search the 63 works by title, tag, technology or exhibition number. The language links are in the footer of the gallery and each guide. Open a work and use the top left to return to your place in the collection. Playback, sound, photos and settings are grouped at the top right where supported. Press **?** for [controls and shortcuts](docs/CONTROLS.md).

## Make your first sketch

Open **Guide** on a gallery card or browse [the beginner guides](https://wonderworks.aib.vote/guides/), also in [Korean](https://wonderworks.aib.vote/ko/guides/) and [Japanese](https://wonderworks.aib.vote/ja/guides/). Paste prompt 01 into a coding assistant and add one sentence about your own idea. The prompt supplies the GitHub project, two source files and the video demo, with implementation details and a visual check. Prompts 02 and 03 refine or remix the result. If links are inaccessible, attach the source files and the MP4 or three frames. You can also install [Wonderworks Skills](https://github.com/hsu3046/wonderworks-skills) or read [the lesson source](projects/gallery/src/lessons.ts).

## Tagline-en

Make interactive art with AI. Video demos. Source code. Prompts.

## Tagline-ko

마음에 남은 한 장면을 직접 만질 수 있다면 어떨까요? 비눗방울 속으로 들어가고, 물고기를 따라 헤엄치고, 말랑한 과일을 잡아당겨 보세요. Wonderworks는 빛과 재질, 움직임을 웹에서 다시 만들어 보는 실험실입니다. 작품을 구경하는 데서 끝나지 않고, 코드와 제작 과정을 살펴보며 자신의 아이디어로 이어 갈 수 있습니다.

## Tagline-ja

見ているだけの景色に、そっと触れてみませんか。シャボン玉の中を漂い、魚の泳ぎを追いかけ、柔らかな果物を引っぱってみる。Wonderworksは、光や質感、動きの小さな発見をブラウザーで楽しめる実験室です。気になった作品は仕組みやコードまで開いて、次の「作ってみたい」につなげられます。

## Summary-en

A beautiful animation often leaves you wondering how it works. Wonderworks turns that curiosity into interactive experiments you can explore in a browser. Wander through a water garden, change the seasons, steer a boat or reshape a piece of jelly. Each study includes its techniques, source code and creator credits. Original AIB code is GPL v3; supplied code and third-party assets retain their separate license terms.

## Summary-ko

멋진 그래픽을 보면 “이건 어떻게 만들었을까?”라는 궁금증이 생깁니다. Wonderworks는 그 질문에서 출발해 영상과 웹에서 만난 장면을 직접 조작할 수 있는 작품으로 구현합니다. 연못의 생물을 관찰하거나 계절과 날씨를 바꾸고, 배를 움직이거나 젤리를 변형하며 각 효과를 살펴볼 수 있습니다. 작품마다 기술과 소스, 영감을 준 창작자를 함께 소개합니다. AIB가 새로 작성한 코드는 GPL v3로 공개하며, 제공된 원본 코드와 외부 에셋에는 각각의 라이선스가 적용됩니다.

## Summary-ja

心に残る映像ほど、その裏側をのぞいてみたくなるものです。Wonderworksでは、そんな好奇心をブラウザーで触れる実験に変えています。池の生き物を観察したり、季節と天気を変えたり、舟を動かしたり、ゼリーの形を変えたり。作品ごとに使った技術、ソースコード、着想を得た作者を紹介しています。AIBが制作したコードはGPL v3で公開し、提供された原作コードと外部素材にはそれぞれの利用条件を明記しています。

## ✨ What It Does

- **Explore living worlds** — Open each experiment as a full-screen interactive scene.
- **Preview the movement** — Visible cards loop muted previews. Hold a thumbnail or focus it and press Space to pause or resume. With reduced motion enabled, use the same gesture to start.
- **Play with materials** — Pull and slice fruit jelly, stir fish shoals and remix flowing geometric forms.
- **Change the atmosphere** — Adjust sunlight, seasons, rain, snow and wind in the landscape studies.
- **Look under the surface** — Read the rendering techniques and browse each experiment's source on GitHub.
- **Follow the inspiration** — Find creator profiles in [Credits](projects/gallery/CREDITS.md) and asset notices in the project folders.

| Experiment | Explore | Main techniques |
| --- | --- | --- |
| Gyeongbokgung in 1889 | Watch a day unfold at the late Joseon palace | Blender, real-time 3D, historical archive |
| When the Maples Burn | Change camera positions around a pond | Reflections, mesh LOD, Web Audio |
| Tidelight Harbor | Steer a boat and watch a whale in changing weather | Blender, glTF, water reflection |
| Seeing Her Again | Follow the train along the platform | Three.js, Web Audio |
| Silk and Spiders | Move a dew-covered spiderweb | Breakable strands, refraction, Web Audio |
| Under the Canopy | Follow an owl through the forest | Three.js, spatial audio |
| A Storm in Miniature | Direct branching lightning beneath a drifting thundercloud | Volumetric GLSL, seeded growth, HDR bloom |
| Seaside Skate | Ride ramps by the sea | Board physics, ocean shading, Web Audio |
| Before the Last Light Fades | Watch the sun set on a lakeside drive | WebGPU, WGSL |
| Snowbound Pursuit | Drift through snow | Vehicle physics, GPU snowfall, Web Audio |
| The Abduction | Scrub through a rainy roadside encounter | Camera animation, wet asphalt |
| Zombie Ward | Survive waves in a worn corridor | Instancing, single-player waves |
| The Train That Came Back Empty | Follow a train into a flooded station | Mirrored views, water ripples |
| Dreaming of the Amazon | Fly from the mountains to the sea | WebGL2, procedural terrain |
| Midnight Rush over Kyoto | Fly over the city after dark | WebGPU, PLATEAU |
| Silver Current | Move through a responsive school of 6,144 fish | WebGPU, TSL/WGSL, GPU compute |
| A Bubble’s Journey | Blow bubbles and drift through a spring landscape | Three.js, WebGL, GLSL |
| Cathedral Pendulums | Watch a pair of pendulums swing under stained glass | WebGPU, baked lighting |
| Santa’s Visit — A Pop-Up Book | Open a paper Christmas village | Three.js, bilingual captions |
| [Aquarium](docs/aquarium/README.md) | Follow individual fish and design a planted tank with adjustable lighting and currents | Three.js, WebGL 2, glTF |
| Koi Pond | Explore a garden pond, feed fish and startle a leaping frog | Blender morphs, PBR, reflection/refraction, Web Audio |
| Through the Seasons | Watch foliage, weather and daylight change | GPU instancing, procedural botany, Web Audio |
| Flying Squirrel | Take off from a treetop and glide along a coast | Flight physics, procedural terrain, Web Audio |
| Silk Lanterns | Turn a suspended silk form in the light | Depth of field, fibre rendering, Web Audio |
| Cell Under Pressure | Stretch a cell until it ruptures | Spring constraints, area recovery, Web Audio |
| Web Crawler | Give wireframe spiders a website and watch them eat its words | Canvas 2D, inverse kinematics, public HTML reader |
| Fruit Jelly | Stretch citrus and cut a watermelon into soft pieces | WebGL2, XPBD, tetrahedral constraints, Web Audio |
| Bouquet in Code | Turn a bouquet into a scannable QR code | Instancing, QR encoding |
| Gilded Invitations | Open and tilt a folded invitation | Paper folds, foil shading |
| Holographic Cards | Inspect nine holographic finishes | GLSL, image textures |
| Chroma in Motion | Remix continuously morphing shapes | Parametric geometry, GLSL, procedural motion, Web Audio |
| A Wish in Every Fold | Fold and inspect a paper crane in 52 steps | Three.js, TypeScript, origami geometry |
| Letters in a Box | Stamp a letter and reopen it in a local letterbox | SVG, browser storage |
| Mixtape | Turn a translucent holographic cassette and watch the reels rewind | Three.js, original GLSL, physical materials |
| The Listening Shelf | Leaf through 100 classic records | Hinged cases, iridescent discs, Web Audio |
| [Studio 8277](projects/studio-8277/README.md) | Explore a photo studio and its office across 40 winter heating setups | Three.js, WebGL 2, thermal simulation |
| [From Quarks to the Cosmos](projects/quarks-to-cosmos/README.md) | Zoom from Earth down to quarks or out to the edge of the observable universe | WebGL 2 without a 3D library, GLSL, real star and galaxy catalogs |
| [Soft Serve](projects/soft-serve/README.md) | Pour, top and bite an ice cream cone you stack by hand | Three.js, distance field, strand and topping physics, Web Audio |
| [Moonlit River](projects/moonlit-river/README.md) | Stir a river at night, move its rocks and change the moon, wind and current | Three.js, shallow-water solver on the GPU, Blender foliage atlas, synthesized sound |
| [Mountain Fog](projects/fog-mountain/README.md) | Part the fog in a mountain glen and change the hour, the wind and the height of the fog | Three.js, fog flow on the GPU, volumetric light, synthesized sound |
| [Dusk in a Bukchon Alley](projects/bukchon-alley/README.md) | Walk a hanok lane in Seoul from sunset into the night | Three.js, GLSL, Blender Python, light baked per vertex |
| [Twenty Ways to Move](projects/motion-reel/README.md) | Watch twenty short motion graphics films, each in its own genre | Python, Skia, GLSL, Blender, synthesized sound |
| [Pythagora Switch](projects/marble-post/README.md) | Follow four marbles delivering a New Year card across a writing desk | Three.js, Rapier, Web Audio |
| [Ink Flow Simulator](projects/chromatography/README.md) | Experiment with 42 inks and six papers | Three.js, GLSL, WebGL 2 |
| [The World’s Tallest Structures](projects/skyline/README.md) | Compare 20 landmarks at the same scale and walk among them | Three.js, glTF, GLSL |
| [Christmas Beneath the World Tree](projects/world-tree/README.md) | Leave footprints in a winter forest and look up into a giant Christmas tree | Three.js, GLSL, Web Audio |
| [Gacha Yokocho](projects/gacha-yokocho/README.md) | Explore a capsule toy shop and operate a miniature prize | Three.js, GLSL, Web Audio |
| [Plush Parlor](projects/plush-parlor/README.md) | Line up a claw and lift a soft toy with two buttons | Three.js, Rapier, Web Audio |
| [Galileo’s Drop](projects/pisa/README.md) | Drop four objects from the Leaning Tower of Pisa in air or vacuum | Three.js, GLSL, Web Audio |
| [Reefbreak](projects/reefbreak/README.md) | Ride an Oʻahu barrel and learn nine aerial tricks | Three.js, GLSL, Web Audio |
| [Parallax](projects/parallax/README.md) | Fly from Earth orbit to other planets and skim the terrain | Three.js, GLSL, WebGL 2 |
| [Handcraft](projects/handcraft/docs/PORT.md) | Inspect 64 hand motions and export animated grips | Three.js, glTF, WebGL 2 |
| [Chameleon](projects/chameleon/docs/REALISM.md) | Follow a chameleon with both eyes on a moth, or find it among the leaves | Three.js, Blender, GLSL, Web Audio |
| [Kuroshio](docs/kuroshio/README.md) | Walk along the Churaumi Aquarium window and watch two whale sharks pass | Three.js, WebGL 2, Web Audio |
| [Heel to Toe](projects/heel-walk/README.md) | Watch a walk in high heels down a runway and study every step from any side | Three.js, WebGL 2, Blender |
| [Good Dog](projects/good-dog/README.md) | Walk a fluffy dog through a meadow at low sun, past butterflies, sparrows and a pond | Three.js, Blender, GLSL, WebGL 2 |
| [Small Hours](projects/small-hours/README.md) | Drive a wind-up car through flour, a rug and a flooded bathroom at night | Three.js, GLSL, Web Audio |
| [Highline](projects/paragliding/README.md) | Paraglide above Lake Brienz and land on the Interlaken meadow | Three.js, GLSL, Web Audio |
| [Where Water Sleeps](projects/karst/README.md) | Wade through limestone chambers and dive beneath an underground waterfall | Three.js, GLSL, Web Audio |
| [The Labyrinth of Minos](projects/labyrinth/README.md) | Find daylight in a shifting stone temple with chalk, crumbs and a spool of red thread | Three.js, GLSL, Web Audio |
| [Formicarium](projects/formicarium/README.md) | Follow three ants carrying one seed and explore the tunnels at antenna height | Three.js, GLSL, Web Audio |
| [Coffee by the Window](projects/jiwon-cafe/README.md) | Catch Jiwon’s eye and replay a conversation over coffee | Web Audio, Blender, GLSL |
| [Fossil Valley](projects/dinosaur-museum/README.md) | Walk among dinosaur skeletons after dark or visit a prehistoric riverbank | Three.js, glTF, Web Audio |

## 🚀 Try It Now

[Open Wonderworks](https://wonderworks.aib.vote) · [Source on GitHub](https://github.com/hsu3046/WonderWorks)

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript with strict checks; JavaScript for supplied/ported studies |
| Rendering | Three.js 0.186, WebGL2, WebGPU, GLSL, TSL/WGSL |
| Asset authoring | Blender, glTF/GLB, procedural geometry and local PBR maps |
| Build | Vite 8.3.8, TypeScript 7.0.2, Node.js 24+ |
| Gallery | Semantic HTML, CSS, direct navigation, Phosphor SVG icons, viewport-based video playback |
| Search & sharing | Prerendered collection, canonical URLs, sitemap, Open Graph and JSON-LD |
| Hosting | Vercel static gallery + bounded Node reader API for Web Crawler; no API keys required |

Silver Current, Cathedral Pendulums, Before the Last Light Fades and Midnight Rush over Kyoto require WebGPU and HTTPS or localhost. The other 3D studies require WebGL2. Actual performance varies with GPU and scene complexity. A Bubble’s Journey uses external Google Fonts.

## 📦 Installation

```sh
git clone --filter=blob:none https://github.com/hsu3046/WonderWorks.git
cd WonderWorks
npm run setup
npm run build
npm run dev
```

Open [http://127.0.0.1:4175](http://127.0.0.1:4175).

`--filter=blob:none` keeps the whole commit history but fetches old preview films only when you open them. It downloads about 1 GB instead of 1.7 GB.

`setup` installs the pinned, project-local toolchain under `projects/fish`, `projects/bloom` and `projects/golden-temple` and links the other TypeScript projects to the Fish toolchain. `build` compiles the individual studies, prepares their gallery copies and builds the gallery. Generated files are deliberately excluded from Git. Existing media previews and runtime models are included in the repository.

```sh
npm run check       # Type checks and study regression tests
npm run build       # All experiments, static SEO and production gallery
npm run preview     # Serve the production gallery locally
```

For an individual study, run `npm run dev --prefix projects/pond` (or `fish`, `chroma`, `harbor`, `foliage`, `crawler`). Web Crawler runs at [http://127.0.0.1:4183](http://127.0.0.1:4183) and includes a local public-page reader endpoint. An optional existing Playwright/Chromium runtime enables original-design capture; see its [setup instructions](projects/crawler/README.md). Its sample works offline; live URLs require the reader API. A Bubble’s Journey and Fruit Jelly are plain static projects. See their own README files for controls.

No secrets are required. To build for a custom public URL, use `PUBLIC_SITE_URL=https://your-domain.example npm run build`. Vercel builds otherwise derive the canonical origin from `VERCEL_PROJECT_PRODUCTION_URL`.

## 📁 Project Structure

```text
├── projects/                  # Independent experiments and the gallery
│   ├── gallery/               # Catalog, sculpture, previews and static SEO
│   ├── shabon/                # A Bubble’s Journey, adapted from supplied original code
│   ├── fish/                  # Silver Current and the shared local toolchain
│   ├── jelly/                 # Citrus and Watermelon from AIB's Dani project
│   ├── chroma/                # Parametric motion playground
│   ├── harbor/                # Blender-authored island and boat scene
│   ├── foliage/               # Seasons, weather and procedural vegetation
│   ├── pond/                  # Koi Pond, animal models and garden rendering
│   └── crawler/               # Text-eating spiders and a safe public-page reader
├── api/crawl.mjs              # Vercel adapter for Web Crawler's shared reader
├── scripts/                   # Reproducible builds and release checks
├── docs/                      # Architecture, decisions, setup and SEO findings
├── vercel.json                # Static deployment and response headers
├── SOURCE_NOTICE.md           # Supplied-code provenance and license boundaries
└── LICENSE                    # GPL v3 for original AIB implementation code
```

Local reference footage, validation recordings, private working notes, raw supplied asset archives and unused Blender scratch files are not publication inputs. The authored Blender source scenes used by the projects remain under their respective project directories.

## 🗺 Roadmap

- [x] Independent interactive studies with reusable source code
- [x] Growing gallery with independently pausable video previews
- [x] Searchable initial HTML, sitemap and social sharing metadata
- [ ] Add new studies and expand technique explanations
- [ ] Continue real-device performance and accessibility validation

## 🤝 Contributing

1. Fork the repository and create a feature branch.
2. Add or modify a study in its own directory. Preserve other experiments.
3. Update `projects/gallery/src/catalog.ts`, the relevant docs and attribution notices.
4. Run `npm run check` and `npm run build`; verify interactions and reduced-motion behavior in a browser.
5. Open a pull request with the change, its visual result and validation notes.

Do not commit generated `dist`, prepared gallery experiments, source ZIPs, API keys or private reference footage. Include the source and license for any added third-party assets.

## 📄 License

Original code, tools and documentation © 2026 [AIB Inc.](https://www.aib.vote), [GPL-3.0-only](LICENSE). External code, models, images, recordings and data retain their own terms. Some supplied assets have no documented license.

[License scope](SOURCE_NOTICE.md) · [Project credits](projects/gallery/CREDITS.md) · [Code and media notices](projects/gallery/SOURCE_NOTICE.md)

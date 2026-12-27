# Gacha Yokocho · カプセル横丁

© 2026 [AIB Inc.](https://www.aib.vote) · [GNU GPL v3](LICENSE) · SPDX-License-Identifier GPL-3.0-only

The shop layout, cabinet, capsule emblem, virtual banknote, labels, Korean interface, interaction design and code were created for this project by AIB Inc. The rendering code uses [Three.js](docs/THREE-LICENSE.txt) and its [meshoptimizer decoder](docs/MESHOPT-LICENSE.txt). The GPL applies to the project code. Generated artwork, generated meshes, third-party libraries and recordings have separate terms.

## Generated artwork and sculpture

On 27 December 2026 we used GPT Image to create the two original mural sheets in public/mural.webp and public/seasons.webp, the backgrounds in tools/art/settings-a.webp and settings-b.webp, the cream soda illustration in tools/art/soda.webp and the kitten concept in tools/art/tabby.png. The two input renders in tools/art were made from our original procedural models. See [the production record and prompts](docs/ART.md).

GPT Image also produced two fictional arcade storefronts (komugido.webp, arcade.webp), oak veneer (mizunara.webp) and both faces of a fictional specimen note (sen-en.webp). The glass.webp reflection comes from our own shop render. The hangers, double-sided signs, lettering, change machine, play coins and collection bins were built for the scene.

The kitten concept was the sole image input to one Tripo Studio HD H3.1 generation on the user's Studio subscription. The result had 54,986 triangles. In Blender we aligned and cleaned the mesh and made two levels of detail. The web asset public/tabby.glb (650,108 bytes) shares one 2K texture across a 32,000-triangle model and an 8,500-triangle display model. It retains the generation provenance. The carton, five poses and coat variations use our own geometry, labels and shaders. The Blender file contains the reduced models. The original Studio download and download credentials are excluded.

Generated media also appears in the photo sheet, point-of-sale cards and rendered film. The respective service terms apply to generated output. This is a local draft. Check [Studio's private-model settings and terms](https://www.tripo3d.ai/product-doc/studio/getting-started/pricing-credits) before public distribution.

## Space and mechanisms

We consulted [ガチャガチャの森](https://www.gachagachanomori.com/) for dense aisles, staggered white machines, reflected shop lighting and wall decoration. [The operator](https://www.luluarq.co.jp/fc/) illustrates displays, change machines and capsule recovery. [The Umeda store feature](https://tokk-kansai.jp/contents/area/umeda/shopping/article87075/) shows the three tiers. The [machine specification](https://www.a-muzu.com/item/A0131.html) and [Bandai release](https://prtimes.jp/main/html/rd/p/000000087.000038376.html) informed the face width and slot proportions.

The [Bank of Japan](https://www.boj.or.jp/note_tfjgs/note/valid/issue.htm) supplied dimensions for the notes and coins. We consulted the [BOSTEC BX-203 technical drawing](https://www.bostec.jp/hs-fs/hubfs/BX-catalog-2026.pdf#page=1) for the cabinet and base. The fictional 1,000 yen specimen bears the shop name and SAMPLE. See [scale, estimates and sources](docs/DISPLAY.md).

The fictional room, bank layout, service fixtures, estimated height per tier, stock, simulated resistance and probabilities are design choices. No shop photograph, manufacturer-supplied model, trade logo, official packaging image or product photograph is embedded. The virtual store operates locally and has no affiliation with the referenced businesses. Product names and trademarks belong to their respective owners.

## Audio

**Yokocho Stroll · 요코초 산책** (`sounds/yokocho.m4a`) is an original instrumental generated on 27 December 2026 through Higgsfield with ElevenLabs Music v2. AIB Inc. prepared the stereo mix, loop and AAC version for playback in this local draft. See the [production record](docs/ART.md), [Higgsfield terms](https://higgsfield.ai/terms-of-use-agreement) and [ElevenLabs creative terms](https://elevenlabs.io/creative-terms). The recording has separate terms from the GPL project code. This package grants no separate music distribution or training rights.

The following short field recordings are listed by BigSoundBank under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Each excerpt was trimmed, filtered, levelled, faded and encoded in AAC with tools/samples.sh. The app varies playback speed, stereo placement and room reflections. Mechanical transients, buzzers, footsteps and ventilation use Web Audio.

| Local clip | Original | Author | Start · length |
| --- | --- | --- | --- |
| sounds/coin.m4a | [Coin in cup #3](https://bigsoundbank.com/coin-in-cup-3-s0341.html) | DavidGreck | 0.090 s · 0.740 s |
| sounds/change.m4a | [Coins #1](https://bigsoundbank.com/coins-1-s0193.html) | Joseph SARDIN | 0.147 s · 0.820 s |
| sounds/gear.m4a | [Winder #6](https://bigsoundbank.com/winder-6-s2667.html) | Joseph SARDIN | 0.409 s · 0.295 s |
| sounds/lid.m4a | [Plastic cover #5](https://bigsoundbank.com/plastic-cover-5-s2899.html) | Joseph SARDIN | 0.211 s · 0.540 s |

## Release references

Checked on 27 December 2026. Follow a title to the manufacturer's Japanese product page. The catalogue uses release details and translated item names. The models, action timings and poster illustrations are interpretations. The undisclosed sixth drink has an original gold colour in this simulation. Repeated draws are independent and each entry in the selected line has equal weight.

| Series | Publisher | Release | Per turn | Variants |
| --- | --- | --- | --- | --- |
| [旅する喫茶 ミニチュアチャーム](https://gashapon.jp/products/detail.php?jan_code=4549660939399000) | BANDAI | 2023.12 | ¥400 | 6 |
| [まちぼうけ猫3](https://gashapon.jp/products/detail.php?jan_code=4549660939832000) | BANDAI | 2023.04 | ¥300 | 5 |
| [ガシャポンステーション ミニチュアチャーム](https://gashapon.jp/products/detail.php?jan_code=4582769701528000) | BANDAI | 2024.12 | ¥300 | 5 |
| [まちぼうけ お寿司の場合](https://gashapon.jp/products/detail.php?jan_code=4549660792734000) | BANDAI | 2023.02 | ¥300 | 5 |
| [Canon ミニチュアカメラコレクション](https://gashapon.jp/products/detail.php?jan_code=4582769742583000) | BANDAI | 2026.02 | ¥500 | 5 |
| [王様気鳥 -おうさまきどり-](https://www.takaratomy-arts.co.jp/items/item.html?n=Y093333) | TAKARA TOMY A.R.T.S | 2025.07 | ¥300 | 4 |
| [光るまちぼうけ 深海のなかまの場合](https://gashapon.jp/products/detail.php?jan_code=4582770026818000) | BANDAI | 2026.06 | ¥400 | 5 |
| [光るまちぼうけ パンの場合](https://gashapon.jp/products/detail.php?jan_code=4570118185204000) | BANDAI | 2024.10 | ¥400 | 5 |
| [不純喫茶ドープ ミニチュアコレクション](https://gashapon.jp/products/detail.php?jan_code=4570117988394000) | BANDAI | 2023.11 | ¥400 | 6 |
| [まちぼうけ レトロ家電の場合](https://gashapon.jp/products/detail.php?jan_code=4582770054576000) | BANDAI | 2026.09 | ¥300 | 5 |
| [めじるしアクセサリー 雨空金魚](https://gashapon.jp/products/detail.php?jan_code=4582769842245000) | BANDAI | 2025.07 | ¥300 | 6 |
| [自動販売機ボタンマグネット](https://gashapon.jp/products/detail.php?jan_code=4549660777359000) | BANDAI | 2022.10 | ¥400 | 5 |
| [早稲田式クイズ早押し機 ミニチュアコレクション](https://gashapon.jp/products/detail.php?jan_code=4582769681486000) | BANDAI | 2024.09 | ¥500 | 5 |
| [Fender Miniature Collection](https://gashapon.jp/products/detail.php?jan_code=4570118143815000) | BANDAI | 2025.02 | ¥500 | 5 |
| [ナナズグリーンティー ミニチュアチャーム](https://gashapon.jp/products/detail.php?jan_code=4582769682230000) | BANDAI | 2024.11 | ¥400 | 5 |
| [ヨーロピアンシュガーコーンライト](https://kitan.jp/products/europeanlight/) | KITAN CLUB | 2024.06 | ¥500 | 4 |
| [まちぼうけ　果物の場合](https://gashapon.jp/products/detail.php?jan_code=4549660726791000) | BANDAI | 2023.10 | ¥300 | 5 |
| [きれいなきのこ](https://kitan.jp/products/kireina_kinoko/) | KITAN CLUB | 2019.06 | ¥300 | 6 |
| [まてぼうけ 犬](https://gashapon.jp/products/detail.php?jan_code=4570118149671000) | BANDAI | 2024.02 | ¥300 | 5 |
| [ガチャのガチャ。 ～わくわくサプライズ～](https://www.takaratomy-arts.co.jp/items/item.html?n=Y074264) | TAKARA TOMY A.R.T.S | 2023.09 | ¥200 | 5 |
| [だんごむし　まるまるスイング](https://gashapon.jp/products/detail.php?jan_code=4549660377412000) | BANDAI | 2019.06 | ¥500 | 5 |

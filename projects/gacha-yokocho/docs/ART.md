# 가챠 요코초 에셋 제작 기록

2026년 12월 27일 · [AIB Inc.](https://www.aib.vote)

## 매장 음악 〈요코초 산책〉

Higgsfield에서 ElevenLabs Music v2로 60초짜리 연주곡 한 곡을 생성했습니다. 보컬을 제외했고 기존 음원이나 참조곡은 사용하지 않았습니다. 제출 전 견적은 3.84크레딧입니다. 첫 마림바 리듬에 건반과 베이스가 차례로 더해집니다.

| 항목 | 제작 값 |
| --- | --- |
| 원본 | 스테레오 MP3, 44.1kHz, 128kbps. 원본 파일은 작업 보관소에 보존 |
| 박자 | 4분의 4박자, 112BPM. 도입부는 한 번 재생하고 뒤의 14마디를 반복 |
| 레벨 | 16.8초부터 25.7초까지 입력 배율을 1.5에서 0.8로 점차 줄인 뒤 전체를 3.9dB 낮춤 |
| 이음새 | 27.8835초와 57.8837초를 연결. 끝의 40ms를 반복 시작 직전 구간과 교차 페이드하고 파일에는 1초 여유분을 포함 |
| 게임 파일 | `public/sounds/yokocho.m4a` · 스테레오 AAC, 48kHz, 1,207,912바이트. 전체 음량 −20.8 LUFS, 최대 피크 −5.8dBFS |

생성 시 사용한 프롬프트입니다.

> Original instrumental background music for a small sunlit Japanese capsule-toy shop. A gently bouncy, simple, quietly joyful Japanese jazz-pop groove, 112 BPM, 4/4, D major. Soft round wooden marimba plays a short, playful syncopated question and answer with lots of space. Warm electric piano, muted springy finger bass and very light brushed kit with a soft shaker. Tiny muted guitar offbeats. Small ensemble, intimate dry stereo mix, smooth top end and a steady easy pulse under the scene. Keep the tune modest and hummable. 28 bars, start directly in the groove on beat one, two 8-bar phrases A then B with an understated variation, 8 bars of A again and 4 more bars like the opening for a clean loop edit. Keep the same beat, key and volume to the final second. No intro, fade, final cadence, pads, sharp bells, solos, big fills, breakdowns, voices, speech, shop sounds or sound effects. Fresh new melody and accompaniment.

## 한 장의 원화로 고양이 다섯 종 만들기

기존 치즈 태비 3D 모형을 촬영한 뒤 ChatGPT의 GPT Image로 주황색 고양이 원화를 만들었습니다. 털 결이 살짝 파인 레진 표면과 검은 유리 눈을 표현하고, 꼬리가 몸통과 구별되도록 했습니다. 상자를 분리한 덕분에 뒷다리와 발까지 모델링할 수 있었습니다. 아래의 고양이 원화 한 장만 연결된 Tripo Studio 계정으로 보냈습니다.

| 항목 | 제작 값 |
| --- | --- |
| 서비스 | Tripo Studio 구독 계정, Image to 3D 1회 |
| 모델 | HD H3.1 · `v3.1-20260211` |
| 입력 | `tools/art/tabby.png` 한 장. 별도 텍스트 프롬프트 없음 |
| 옵션 | 표준 형상, 상한 55,000면, 2K 텍스처, 조명 제거 사용, PBR 맵 생성 안 함 |
| 내보내기 | GLB 728,348바이트, 54,986개 삼각형, 2,048×2,048 JPEG |
| 비용 | H3.1 기본 15크레딧, 2K 텍스처 10크레딧 추정. 합계 약 25크레딧. 실제 차감량은 연결 도구에서 제공하지 않음 |
| 웹용 | `public/tabby.glb` 650,108바이트. 확대용 32,000개, 진열용 8,500개 삼각형. 2K 텍스처 공용 |

[Studio 요금표](https://www.tripo3d.ai/product-doc/studio/getting-started/pricing-credits)는 H3.1 형상 비용과 텍스처 등급에 따른 추가 비용을 구분합니다. 텍스처 예산은 작업 당시의 Wonderworks 제작 자료를 기준으로 추정했습니다. Higgsfield와 별도 개발자 API로 생성한 파일은 없습니다. 다시 빌드하거나 시뮬레이션을 실행할 때 서비스 계정이나 크레딧은 필요하지 않습니다.

Blender에서 고양이를 정면으로 돌리고 뒷부분의 작은 돌출부를 정리했습니다. 텍스처 이음매에서 갈라진 점을 합친 뒤 얼굴과 발끝을 우선 보존하며 삼각형 수를 줄였습니다. 원본 색상 이미지를 유지하고 진열용 모형의 평평한 바닥에서 텍스처가 늘어나지 않게 일부 정점을 고정했습니다. 눈과 코, 발끝의 텍스처 좌표를 고정한 뒤 나머지 면을 조정했습니다. 매장에서는 진열용 형상을 사용하고, 도감과 개봉 화면 및 포스터 촬영에는 고해상도 형상을 사용합니다.

`src/kitten.ts`는 머리의 기울기와 몸통에 대한 크기를 조절하고 원래 모형의 좌표에 무늬를 그립니다. 고등어 태비의 등줄과 흰 이마, 샴의 얼굴과 양말, 흰 고양이의 단색 털, 랙돌의 역삼각형 무늬와 푸른 눈을 같은 형상에 입혔습니다. 치즈 태비가 원화의 기본 색입니다. 상자와 송장, 번호, 취급 표시는 코드로 별도 제작했습니다.

## 벽과 포스터

두 벽화와 상품 배경은 GPT Image로 제작해 WebP로 변환했습니다. 포스터에는 촬영한 3D 상품, 일본어 제목, 가격, 종류별 이름과 주의 문구를 합성했습니다. 여행하는 찻집의 상단 대표 컷에 GPT Image로 만든 소다를 사용했습니다. 도감과 실제로 돌려 보는 소다는 기포, 얼음, 유리와 아이스크림을 모델링한 3D 모형입니다.

## GPT Image 작업별 입력

아래는 내장 이미지 생성 도구에 제출한 제작용 프롬프트입니다. 도구에서 별도 모델 세부 버전이나 건별 과금액을 제공하지 않았습니다.

### 고양이 원화

[tools/art/tabby.png](../tools/art/tabby.png) · [참고 모형](../tools/art/tabby-input.png)

```text
Use case: product-mockup. Reference: the attached reference is our own rough procedural 3D design for a small Japanese capsule toy ginger tabby cat. Redesign ONLY THE KITTEN from the reference as the final production version of a tiny 4cm high quality sculpted and hand-painted soft vinyl kitten gashapon. REMOVE the entire cardboard box, all stickers, labels and props so we see its paws and silhouette completely, we will model those separately. Single whole object isolated on transparent background, 1:1 square, about 86% of height, clean alpha and no contact shadow or base. Physical catalogue photograph with even soft diffuse studio lighting for 3D reconstruction. Front view rotated about 15 degrees to see one side and the mischievously curled tail on the viewer's right. Slightly high angle. An emotive little slightly chubby seated waiting kitten. Keep the large round cheeks, two small upright triangle ears with pink centres, glossy black button eyes with subtle white glints, the tiny dusty pink nose, little pout, white whisker pads, orange ginger tabby forehead markings, a cream chest, little white socks, haunches tucked neatly into the body and the tip of the chubby striped tail gently curling forward along the side. Charming quizzical look with head tilted about 6 degrees. Two front paws together cleanly visible planted on the ground, two small back paws to either side, realistic cat anatomy. Sculpted satin vinyl, lovingly detailed shallow engraved tufts of fur, warm airbrushed cream to tangerine transitions, paw grooves, a few darker painted tabby stripes, stippled whisker dots, softly shaded pink ear recesses, highlights to show it is a premium small Japanese mass produced miniature. No actual hair/fibres, no projecting whiskers, no key chain, no collars, no typography, no hands, no accessories, no other objects. Render as a believable injection molded collectible toy with subtle imperfections, not a living kitten.
```

### 크림소다 포스터 대표 사진

[tools/art/soda.webp](../tools/art/soda.webp) · [참고 모형](../tools/art/soda-input.png)

```text
Use case: product-mockup. The input is a reference image of our own 3D model of one blue Japanese kissaten cream soda capsule toy. Turn it into a meticulously realistic professional macro catalogue photograph of that exact single 4-centimetre miniature, crafted in injection moulded plastic and cast resin. Preserve the reference silhouette, placement and camera closely for a direct side by side comparison. Square 1:1 canvas, perfectly centred, the entire object fills about 88% of the frame height with a little space on all sides. Match the low, almost frontal viewing angle and the tall slightly tapered glass, its thick clear short foot and round base. One yellowish ivory scoop just left of centre, one glossy lacquer-red cherry at its front right with a tiny slender dark curved stem, and one crimson drinking straw rising behind it on the right with a bent top. The soda is transparent vivid aqua sky blue at top graduating to deep rich blue towards the bottom. Convey the craftsmanship of a tiny collectable including convincing refraction, glossy acrylic rim, uneven salt-sized trapped air bubbles softly catching light, little clear irregular faux ice beneath the surface inside the resin, fine sculpted scoop ridges and a few minute moulding details. It should read as a miniature Japanese gacha prize even up close. High end studio product lighting from upper left with crisp softbox reflections, natural edge definition, sharp focus on the whole piece. One object only. Isolated on a genuinely transparent alpha background with no backdrop, no ground plane, no props, no cast shadow, no text or border, no fingers, no keychain or accessories.
```

### 안쪽 벽화

[public/mural.webp](../public/mural.webp)

```text
Use case: stylized-concept. Create a premium printed wallpaper texture for a Japanese capsule toy shop interior. This is a production texture atlas, straight-on source artwork at exactly 2:1 landscape canvas, highest resolution. Exactly TWO separate wide panoramic paintings stacked vertically at the 50 percent line edge to edge, EACH painting is an ultra-wide panorama of 4:1 ratio filling half the canvas. No borders, no gutter. Do not show any shop interior, ceiling, people, frames, signs or floor, only the flat mural image.
Art direction: exceptionally charming intricate hand-painted Japanese vintage picture-book gouache and screen print mural of a miniature toy shopping alley among rolling forested hills, as if a tiny world inside a gachapon. A confident fine dark Prussian-blue ink line, beautiful Japanese graphic design composition, cottage shopfronts with striped awnings, little blue tile roofs and quaint windows, clusters of tall stylized evergreen and feathery ginkgo trees, mountain ridges with tiny winding roads, arched bridge, pale clouds, whimsical jewel-like two-tone toy capsules nestled among the forest, birds distant in flight, tiny hops of a bright vermilion local train. Each half should contain real visual storytelling and different neighbourhoods. Top half starts deep in the cypress woods, passes a toy village, the little train on a viaduct, and fades right into light misty foothills with sky. Bottom half starts left in the same light misty foothills, passes a hill town with a red-and-ivory capsule shaped observatory dome, a shopping alley with a tower and dense trees on the right. Lower halves of each painting are densely detailed, upper third of each is pale warm washi paper sky with subtle screen-print grain, a scattering of clouds and a few treetops reaching to the top. Rich but sophisticated restrained ink palette of blue spruce, indigo, pine green, celadon, jade, soft jade-tinted shadows, warm parchment, sparks of marigold and persimmon. Visible paper grain, dappled sun, depth from overlapping layers of intricate details. Cohesive uplifting nostalgic tone. No characters, no faces, no letters or lettering of any kind, no logo, no English, no Japanese text, no mockup. Full bleed.
```

### 계절별 벽화

[public/seasons.webp](../public/seasons.webp) · 참고 자료는 안쪽 벽화 원본

```text
Use case: stylized-concept. Reference image shows the LEFT and RIGHT halves of our new hand-painted capsule toy shop mural in two rows. Make an additional wallpaper atlas for the two OTHER walls of this store, in the very same delicate stippled, hand-inked Japanese storybook gouache and woodblock print aesthetic, matching colour saturation and the washi texture of the sample. Match the precise two-panorama grid of the reference. Wide 2:1 landscape image, EXACTLY TWO full-bleed ultra-wide 4:1 panoramas stacked vertically edge-to-edge, crisp division at EXACTLY 50 percent height. No white borders or gutters, no letters, signage, logos, characters or writing. This is print-ready flat graphic artwork filling the canvas to the edges, not a room.
New subjects with different architecture and moods. TOP strip: sunny spring along the river in a little Tokyo neighbourhood, blossom-laden pale pink cherry trees framing either end, a tiny vermilion pedestrian bridge and a small yellow tram on the left, row of detailed indigo tile-roofed little stores, white banners and pastel awnings on the right, distant tall slender Tokyo-style lattice radio tower between rooftops and little white birds in a soft blue sky. Two or three tiny red and ivory toy capsules nestled like eggs under the flowers. BOTTOM strip: Japanese seaside harbour in golden late afternoon, sparkling teal ocean with tiny sailboats, orange sun, fishing village climbing a hill with a red and white lighthouse on the left. A nostalgic Ferris wheel with colourful tiny capsule-shaped gondolas and a striped marquee among pine-covered hills on the right. Dense interesting foreground details at both ends of each panorama, quieter misty sky and hills at the middle to allow for a sign added separately. Careful linework, coloured graphic shadows, tiny charming vignettes, harmonious hues. No humans or letters of any kind, no lettering at all. Highest resolution.
```

### 상품 촬영 배경 A

[tools/art/settings-a.webp](../tools/art/settings-a.webp)

```text
Use case: stylized-concept. An art director's production atlas for Japanese capsule-toy poster BACKDROPS. A precise square 3 by 3 contact sheet, exactly NINE identical SQUARE cells, each cell a standalone bright editorial photograph or realistically modelled Japanese miniature scene. No margins or lines or gutters. Each cell is exactly one third of canvas width, one third of height. No words, no labels, no graphic overlays, absolutely no typography, no lettering, no numbers, no frames, no lines separating cells, no packages or actual products. These are environmental backdrops for use behind later toy photos. Leave a large simple unoccupied display surface in the lower foreground of each square for the toys. Use strong, rich colours and tack sharp microdetails around the sides, soft out-of-focus bokeh in the upper center. Every scene is different. Similar depth and rich sense of place as still-life photographs shot with a macro lens for premium Japanese collectables.
Row 1 LEFT: Blue skies, soft white cumulus clouds over a sparkling sapphire Japanese seaside and a sunny white marble cafe table, tasteful glints of sunlight. CENTER: Warm Japanese wooden living room with dappled sunlight, blurred potted house plants under a window and a woven warm cream tatami floor, soft amber. No cat. RIGHT: A Japanese capsule arcade of tiny pastel blue white and hot pink gacha machines in the distance with glossy red and cyan plastic balls only along the edges and a simple vivid blue floor.
Row 2 LEFT: Japanese sushi counter, unoccupied honey coloured hinoki wood surface, subtle red split noren curtain and blurred lanterns, lacquer red highlights. No food. CENTER: a vintage photo studio in near black, empty slate table under a shaft of light, unrolled curling 35mm filmstrip along the edge only. RIGHT: sunlit spring apple blossom twigs, small white flowers, light green foliage bokeh, a small mossy plank in foreground. No birds.
Row 3 LEFT: A beautiful deep blue dark sea floor, shafts of cyan filtered sunlight streaming into water, tiny glimmering bioluminescent motes and violet corals around the bottom corners. No animals. CENTER: Cozy Japanese bakery with wicker baskets of warm crusty breads in distant background bokeh, clean wooden board and red gingham cloth lower left. RIGHT: 1970s Showa kissaten cafe at dusk. Burgundy velvet bench, warm Tiffany lamp, softly blurred pink and turquoise neon glow and rich wooden table. No tableware.
A square sheet with nine equal square tiles. Full bleed all the way to each edge. No white spaces between them.
```

### 상품 촬영 배경 B

[tools/art/settings-b.webp](../tools/art/settings-b.webp)

```text
Use case: product-mockup. Create an art director's photo texture atlas of stylish Japanese capsule-toy product photography backdrops ONLY. Wide landscape 4:3 canvas. A rigid precise 4 columns x 3 rows grid of TWELVE square scenes. Four different full bleed pictures per row, no gutters, no borders or lines. Each cell is exactly one fourth of width and one third of height. Produce the scenes as artistic Japanese macro photography, Japanese miniature model sets with detailed edge elements and rich vivid print palette, directional light and atmospheric bokeh on each. Leave foreground and centre largely clear in each cell for products to be added later. No words, no writing, no characters, no branding, no signs or lettering anywhere.
TOP ROW, from left to right. 1) 1970's Japanese living room, bold tangerine and ochre floral wallpaper, lit by a window, wood paneling, polished chestnut wood table. No appliances. 2) Serene clear pale aqua water ripples in a Japanese summer pond with crimson maple leaves at outer edges, sun refractions on pale blue sand. No fish. 3) Blurred panel of a Japanese vending machine with beautifully lit multicolored drink cans and blurred rows of buttons. Royal blue enamel. 4) Television quiz show stage, gold hot spotlights, red and orange rays, glossy ruby stage floor and a tasteful sprinkle of glitter at edges.
MIDDLE ROW. 1) Moody rock concert stage with intersecting purple and gold light beams, blurred Marshall-style vintage amplifier to one side and wood stage floor. No guitar. 2) Kyoto tea garden with sliding shoji screen, bamboo leaves and a restrained zen garden in the distance, dark rustic wood counter with moss green linen mat and side lighting. 3) Luxurious swirling glossy chocolate wave with splashes, flying wafer crumbs and caramel shards on dark chocolate brown background. 4) Fresh strawberry farm under a blue sky, red strawberries and yellow lemons with dewdrops at the sides, red-white gingham picnic cloth on a sunlit pale plank table.
BOTTOM ROW. 1) A dark teal green magical Japanese woodland undergrowth of fern fronds and luminous spores, rich black soil, thick soft moss, light shaft, no mushrooms. 2) Sunlit cosy living room with a soft warm oatmeal and ochre plaid blanket and a pale blue cushion, a little red dog ball at the far edge, afternoon sun on tan carpet. No animals. 3) Joyfully scattered shiny colorful toy capsules near the edges on sunshine yellow vintage painted wood. 4) Close-up forest floor at twilight, cool blue background bokeh, silver dew drops on clover leaves, rough grey granite and leaf litter in the foreground, no insects.
4 columns. 3 rows. No labels. No typography. No products, people or figures.
```

## 출입구, 목재, 체험용 지폐

두 장의 상점가 이미지, 참나무 무늬목과 앞뒷면이 있는 체험용 지폐를 GPT Image로 추가 제작했습니다. 환전기와 캡슐 회수함은 매장 프로그램에서 직접 모델링했습니다. 추가 Tripo 작업은 없었습니다.

| 파일 | 제작법 | 매장 안에서 보이는 곳 |
| --- | --- | --- |
| `public/komugido.webp` | 1983×793, WebP 품질 94 | 건너편 빵집, 천막과 보행로 |
| `public/arcade.webp` | 1983×793, WebP 품질 88 | 출입구에서 비스듬히 보이는 점포들 |
| `public/mizunara.webp` | 1024×1536, WebP 품질 90 | 벽의 세로 살, 수납장과 진열대 옆판 |
| `public/sen-en.webp` | 1254×1254, WebP 품질 93 | 환전할 때 보이는 천엔권의 앞면과 뒷면 |
| `public/glass.webp` | 960×600, 매장 안을 촬영한 WebP | 출입문과 진열장 유리의 실내 반사 |

앞의 네 파일은 cwebp의 -m 6, -sharp_yuv, -metadata none 옵션을 사용했습니다. 반사 이미지는 로컬 개발 서버에서 `node tools/visit.mjs --glass`로 다시 만듭니다. 매장 밖의 빵집과 골목은 이 체험을 위해 상상한 장소입니다.

### 빵집 정면

```text
Use case: photorealistic-natural. Make a real-looking high-resolution panoramic architectural photograph, landscape wide 2.5:1, highest possible detail (ideally 3840x1536). This is the opposite row of shops in a small Japanese pedestrian shopping arcade, the view that would be seen by someone looking ACROSS the walkway from the opposite shop. It is an unobstructed exterior photograph of the opposite storefronts ONLY. Strictly straight on, camera axis exactly perpendicular to the shop facades, dead-level camera at eye height 1.40m, all verticals straight, all horizontal architectural lines dead level, no converging facades, no fisheye, no view along the street. Broad elevation photograph, deep focus, no motion blur. Show the full height of the ground-floor shops including signs, about 10 to 11 metres of shopfront width in the full frame. The paved pedestrian path runs left to right across the lower 18% of the image and shows pale warm grey rectangular stone pavers in slight perspective with a few neat floor joints. All storefronts stand on one common level baseline.
In the middle 46% of frame is an inviting, very believable independent Tokyo neighborhood Japanese bakery with a single beautifully typeset cream Japanese sign reading exactly 'こむぎ堂' on warm dark walnut above a faded brick-red and natural canvas narrow striped retractable awning with a short scalloped edge. Beneath, a broad very clear glass shop window displays abundant trays of real freshly baked croissants, shokupan, melonpan and small round golden buns on wooden shelves at waist height with tiny individual price tickets. A recessed glazed wooden entry door to one side. Subtle sun-faded paint, aged brass handles, woodgrain, two or three warm pendant lamps visible inside. A few real waist-high potted green plants at either end, a low wooden sandwich board to one side. On far left a sliver of an adjoining indigo Japanese tea and pottery shop with noren cloth and ceramic wares, on far right part of a neighboring flower shop with pretty seasonal blooms in galvanized buckets, all at consistent scale. The bakery sign and bright inviting bakery window centered and facing us. At the very top a little strip of the weathered arcade wall, beams and utility detail.
Real, crisp, documentary street photography, natural bright diffused daylight filtering from a covered arcade roof above and out of shot, understated warm highlights, true-to-life contrast and color, realistic shadows and slight imperfections. No people, no characters, no bikes or cars, no foreground objects, no foreground doors, no foreground window glass, no frame or border, no sky, no logos or large text other than the one Japanese sign. No graphic design, no 3D render, no game elements, no illustration or painting, no stylized filters. Fill the entire uncropped image edge to edge.
```

### 양옆 점포와 골목

```text
Use case: photorealistic-natural. Photograph a DIFFERENT stretch of the same Japanese covered shopping arcade. A wide landscape architectural elevation image, 2.5:1 panoramic horizontal composition. Reference image is for lighting, scale, materials, Japanese high-street authenticity, street level at y=88% and framing only. One edge-to-edge level panoramic photo, facing the opposite shops ACROSS the walkway. Show three DIFFERENT adjoining businesses, filling the entire width with their facades. Camera level at eye height, straight on, no convergence or looking down the street. The whole storefront row sits on one perfectly straight horizontal baseline 88 percent down the picture. Lower 12 percent is entirely pale warm-grey pedestrian sidewalk stone pavers just like the reference. Ground-floor frontage only, verticals vertical, level horizontals with no lens distortion. Top edge is just above the storefront signage and includes the narrow old beam and pipework overhead. No sky. Natural warm diffused sunlit weekday, real documentary photography, deep focus and crisp detail.
On the left a quaint Japanese greengrocer with a faded moss green awning and orderly small crates of bright yellow mikan, red apples, vegetables and fruit for sale. Middle an indigo Japanese traditional stationery store with small neatly curated stationery, calligraphy brushes in a wooden glass display, wood lattice door and traditional fabric noren, muted red paper lantern hanging close to the store. On the right a modest inviting little kissaten coffee shop with frosted window typography, a couple of warm small lights, beautiful wood and glass front, rich brown awning, large potted fern and a sample display of Japanese cafe parfaits. Tiny unobtrusive Japanese shop lettering only. Physical, natural, slightly worn, subtle texture, no fake large typography. No people, no characters, no bikes, no motion blur, no frame or visible window near the camera, no CGI, no 3D, no stylization. Do not reproduce the bakery, red striped awning or any of the shops in the reference.
```

### 참나무 무늬목

```text
Use case: photoreal material texture, architectural visualization. Create a single high detail vertical 2:3 image, a PBR base color scan of real clear satin finished Japanese white oak (mizunara) furniture veneer. Ortho flat, full bleed, evenly diffuse cross-polarized daylight, edge to edge only oak wood. We see an area of approximately 1.28 metres across by 1.92 metres tall. Five edge jointed natural-length consecutive leaves of a flitch laid INSIDE one flat level panel. Vertical lengthwise grain; subtly varied pale warm honey beige biscuit and straw tones like a fine contemporary Japanese retail shop, not orange or red. Some wide flowing cathedral rings, very fine close parallel side grains, subtle linear medullary rays and natural vessels, small pin knots, a little irregular organic grain wandering, the subtle tonal variations and flecks found on real oak. Sophisticated, freshly finished and clean, quite light value with legible grain and three or four broader softer grain shapes, fine pore detail. The leaves are slip matched. The joins are nearly invisible, no black gaps. Every leaf spans the entire image height. Intended for seamless texture mapping across walls and cabinetry. Zero perspective, absolutely no light direction, highlight, shadows, hot spots, seams, bevels, horizontal joints, edges, plank gaps, cutouts, objects, printing, branding, text, scratches, watermarks, rings of tree trunk, distressed barn boards, wood floor, heavy noise, CGI look, blur or vignetting. A close, sharp high-resolution scan.
```

### 천엔권 앞뒷면

```text
Use case: product-mockup, fictional Japanese play money for a capsule toy shop simulation.
Create a perfectly square 1:1 flat digital TEXTURE ATLAS, 2K. Exactly TWO different long horizontal rectangular souvenir toy shop vouchers of equal dimensions stacked one directly above the other. No gutter or shadow between the two, EACH occupies precisely 100 percent of the image width and 50 percent of its height. Each voucher aspect is close to 2:1. Top voucher is obverse, bottom is reverse of the same piece of play money. Absolutely flat and square to camera like a scan. Edge-to-edge paper, no desk, frame, transparency, shadow, tilt, fingers or props. Do not crop any corner.
Art direction: convey the character of Japanese 1000-yen play money, subtly engraved deep muted indigo blue ink, pale blue-grey and faint mint and pink patterns on slightly yellow ivory washi with a 2mm creamy margin around each voucher. Traditional meticulous Meiji-style etched linework and cross hatching on fine fibrous textured paper, light thin intricate borders of chrysanthemum petals, miniature sakura and cloud motifs, airy pale space, realistic tactile ink density. A unique novelty arcade design, visibly fictional. Not valid currency. No official issuer names, no real people, no serial numbers, no official seals, holograms, security devices, or authentic banknote replication.
UPPER HALF front: dapper FICTIONAL smiling middle-aged shopkeeper wearing round glasses, small moustache, short hair and vintage indigo apron on the right in a delicately engraved oval-free half bust, absolutely an invented person. A very large dark indigo '1000' in the center. Top center inscription 'カプセル横丁' and smaller calligraphy '千円' at the left. A pale oval area at the left with a faint drawing of a little capsule toy ball and ginkgo sprig. Small corner 1000 numerals, one little brick red square toy stamp. Dark vermilion '見本' in a conspicuous diagonal frame across lower left and a clearly readable 'SAMPLE' along lower center.
LOWER HALF reverse: matching quiet blue grey green etched landscape, elegant panorama of a Japanese mountain with snow cap and Japanese shopping alley, tiled shopfronts, rooftops, a tiny retro streetcar, spring trees and river. Two ornamental 1000 numerals near corners and an oval with a toy capsule emblem. Prominent '見本' in red and 'SAMPLE · NO CASH VALUE' at bottom. No portrait on this side.
The only text is the specified text. Keep the lettering Japanese and the numeral exactly 1000. Avoid cartoon style, dull flat vector shading, glossy surfaces, stark pure white paper or dark black edges. Printed artifact texture, crisp, exceptionally fine engraving on a real paper surface.
```

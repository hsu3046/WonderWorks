# 구조

작품 46개는 각각 독립적으로 실행되며 갤러리에서 함께 소개한다. Fruit Jelly에는 두 가지 버전이 있어 실제로 열 수 있는 작품 화면은 47개다. 루트 빌드는 작품 빌드, 갤러리용 복사본 생성, 제작 가이드와 프롬프트 생성, 정적 페이지 생성과 검증 순서로 진행한다.

- 작품 목록과 URL은 `projects/gallery/src/catalog.ts`와 `november.ts`에서 관리한다. [태그와 신규 작품 등록 절차](COLLECTION.md)는 `tags.ts`와 `published.ts`를 참고한다.
- `prepare-works.mjs`는 [공통 조작 UI](CONTROLS.md)를 복사본에만 넣는다. 단독 작품의 의존성은 그대로 유지한다.
- `discovery.ts`는 [검색 정보](SEO.md)와 안내문을 만든다. 메인 페이지의 [30초 영상](VIDEO-PREVIEWS.md)은 작품 렌더러를 실행하지 않는다.

## Bubble Day

```text
projects/shabon/
  index.html          UI, import map, 로딩 오류 표시
  assets/leaves.png   원본 나뭇잎 아틀라스
  src/main.js         초기화, 입력, 렌더 루프
  src/world/          지형과 마을 배치
  src/render/         셰이더와 형상, 후처리
  src/sim/            카메라 진행, 바람, 생물 행동
  src/audio/          Web Audio 합성
docs/
  shabon-source-manifest.json  원본 무결성 기록
```

실행 경로: `index.html` → import map의 Three.js → `src/main.js` → 지형·식생·건물·생물 초기화 → 매 프레임 시뮬레이션과 렌더링.

렌더링은 근거리 그림자, 기본 장면, 물, 구름, 공간 차폐, 합성, 피사계심도, 입자, 비눗방울, Bloom과 최종 색조 순으로 진행한다. 각 모듈은 공통 uniforms, 지형 텍스처, 깊이 버퍼를 공유한다.

독립 실행은 Python 표준 정적 서버를 사용한다. 원본 JavaScript/GLSL을 보존하므로 TypeScript 변환과 번들러 도입은 이번 단계에 포함하지 않는다. 새 앱 패키지나 Bundle ID를 생성하지 않았다.

## 두 번째 작품: fish

`projects/fish/`는 `vote.aib.wonderworks-fish` 독립 TypeScript/Vite 패키지다. 첫 작품의 소스와 실행 방식은 유지한다.

- `src/main.ts`: GPU 초기화, 단일 렌더 루프, 숨김·일시정지·오류·해제 수명주기.
- `src/simulation.ts`: 위치·속도·다음 속도 storage buffer. 32개 이웃 샘플 + 유영장 + 포인터·충격파. 읽기와 쓰기를 두 compute dispatch로 분리.
- `src/school.ts`, `geometry.ts`: 물고기와 눈·지느러미 형상, 6,144 인스턴스, GPU 꼬리 운동·방향 정렬.
- `src/environment.ts`, `shaders.ts`: 해저·바위·해초·부유물·수면, 거리 안개, 절차적 집광, 빛줄기 근사.
- `src/postprocessing.ts`: HalfFloat 장면 패스 → 깊이 재구성 → 절반 해상도 볼륨광(20샘플)과 Bloom → 단일 최종 톤매핑.
- `src/controls.ts`: CSS 좌표→NDC→world ray, 휠·드래그·핀치, 클릭/드래그 구분, 카메라 거리 2.5~55.
- `src/native-shader.ts`: r186 WGSL callable node proxy의 부족한 선언만 격리한 타입 경계.

생성 에셋에는 이미지/모델 파일이 필요 없다. WebGPU 실패를 WebGL 성공으로 표시하지 않는다. 개발 빌드에만 `window.__fish` 진단 getter와 요청 시 GPU 버퍼 유효성 검사를 노출한다.

### Fish 카메라·군집 개선 (2026-09-29)

카메라의 Catmull–Rom 위치/주시점 경로는 56초에 한 번 순환한다. 카메라 시간은 유영 속도와 분리하며 Space 정지 시 함께 멈춘다. 휠·드래그를 잡는 시점의 위치/주시점에서 수동 yaw/pitch/distance를 역산해 인계한다. C로 이전 경로 시점부터 부드럽게 합류한다.

군집은 시간에 따라 기울어지는 3D 회전축, 반경·축방향의 독립 개체 분포, 흐름의 굴곡, 세 부분의 분리/재결합과 기존 이웃 정렬·응집·분리를 합성한다. 회전량을 별도 GPU bank 버퍼에 저장해 메시가 방향 전환 때 기울도록 한다.

## Gallery / Jelly (2026-09-29)

- `projects/gallery`: Vite + strict TypeScript, Three.js hero. `catalog.ts`가 3개 프로젝트와 4개 실행 경로를 정의.
- `projects/jelly`: Dani의 citrus/melon/jelly-shared 및 사용 vendor/assets 복사본. 원본 Dani 수정 없음.
- `prepare-works.mjs`: gallery/public/experiments에 독립 실행 복사본을 생성. preview 쿼리에서만 UI를 숨기고 준비 메시지 전송; 젤리는 주기적 nudge, fish는 가까운 프리뷰 시점 적용.
- 화면 안의 조형물과 미리보기 영상은 각각 독립적으로 재생된다. 실제 3D 작품은 개별 페이지에서 실행한다.
- 갤러리 작품 링크는 별도 설명창 없이 해당 독립 페이지로 직접 이동한다. 조작/기술 정보·GitHub 소스·프롬프트·라이선스는 메인 카드에, 전체 출처는 메인 Credits 섹션에 표시한다. 반응형·키보드 탐색·reduced-motion을 유지한다.
- `public/guides`에 공통 스킬과 스타일을 두고, `src/workshop.ts`에서 작품별 가이드와 Markdown을 생성한다.
- 포트: Shabon 4173 / Fish 4174 / Gallery 4175. 각 기존 서버와 원본은 유지.

### 미리보기

`previews.ts`는 화면에 100ms 이상 보인 카드마다 무음 영상을 반복 재생한다. 화면을 벗어나거나 탭을 숨기면 영상 소스를 해제한다. 사용자가 일시정지한 카드는 다시 화면에 들어와도 자동 재생하지 않는다. 동작 줄이기를 켜면 직접 선택한 미리보기만 한 번 재생한다.

## Chroma Motion

A separate strict TypeScript/WebGL2 effect studio lives in projects/chroma (4176). It uses procedural cylinders/ribbons/caps and a shared shader to recreate the supplied gradient-motion reference, with configurable movement/palette/shape and URL presets. Details: docs/chroma/ARCHITECTURE.md. Gallery integrates its static build, GitHub source link and recorded MP4 through the shared preview controller.

## Tidelight Harbor

`projects/harbor` (4177): Blender에서 제작한 실제 GLB와 Three.js WebGL2 환경을 결합. 5개 환경 프리셋, 3개 카메라, 수면 반사·안개·비·배 항적. `docs/harbor/ARCHITECTURE.md` 참조. 갤러리 카드는 기존 단일 영상 재생 구조를 유지하며 실제 3D는 명시적 Play/Open에서만 로드한다.

## Through the Seasons (2026-09-29)

`projects/foliage` (4178): 사용자 영상 하단의 단풍나무를 기준으로 확장한 사계절 관찰 장면. 절차적 가지·GPU 잎/잔디·날씨 입자, 계절·시간·오디오 제어. `docs/foliage/ARCHITECTURE.md` 참조. 갤러리06에 영상 프리뷰와 GitHub 소스 링크로 연결. Chroma 다섯 효과 모핑은 사용자 최종 확정본으로 유지.

## Stillwater (2026-09-29)

`projects/pond` (4179): original procedural koi garden inspired by the supplied 156-second garden recording. Screen-space refraction + planar reflection, animated caustics, 28 patterned koi, lily-pad frog, dragonflies and blossoms, bridge and pavilion. Four viewpoints, feeding/ripples, sunlight/dusk/rain, pause/photo controls. `docs/pond/ARCHITECTURE.md` documents rendering and limitations. Gallery uses the existing single-video hover architecture.

## Fulgur / Lightning (2026-10-02)

`projects/lightning` (4180) is an independent lightning chamber with ray-marched
cloud, seeded branching discharge, local atmospheric light and an orbitable dome.
Desktop/mobile controls and opt-in thunder. Root build includes the standalone
route and GitHub source link, plus study 08 in the gallery index and collection.
See `docs/lightning/ARCHITECTURE.md`.

## Web Crawler (2026-10-02)

`projects/crawler` (4183): public-page reader with procedural eight-legged wireframe spiders. Browser-native sentence/word segmentation, planted-foot inverse kinematics, stable document geometry during consumption, floating word fragments, one to three spiders, pause/speed/reset and discovered links. `server/crawl.mjs` is shared by Vite dev/preview and `api/crawl.mjs` on Vercel. Gallery remains statically built; only fetching external page text needs this bounded Node endpoint. [Crawler architecture](crawler/ARCHITECTURE.md) documents content isolation, request limits, lifecycle and unsupported sources.

### Original-design capture (2026-10-03)

Web Crawler now requests a bounded Playwright/Chromium capture before reader fallback. A script-disabled, network-disabled iframe preserves computed layout, images and fonts. DOM ranges and CSS Custom Highlights retain original line wrapping while words disappear. The shared API and gallery remain compatible without the optional browser runtime. See the crawler architecture for resource budgets, cancellation and limitations.

## Foil Studio — Study11

`projects/foil` (4184) adds a foil card studio with wedding covers, an interior photograph, adjustable gloss and URL-fragment sharing. The gallery build publishes `/experiments/foil/index.html`, preview media and a GitHub source link. Inspired by [@ann_nnng](https://x.com/ann_nnng). See `docs/foil/ARCHITECTURE.md`.

## Prism Studio (study 13)
`projects/prism` (4186) adds nine original foil shaders with local/URL image input and PNG export. The gallery publishes its experiment, preview and GitHub source link. See `docs/prism/ARCHITECTURE.md`.

## Dearly (study 14)
`projects/dearly` (4187) is the local stationery and letterbox study. The gallery build publishes it at `/experiments/dearly/index.html`. See `docs/dearly/ARCHITECTURE.md`.

## Cassette (study 15)
`projects/cassette` (4188) is a procedural translucent cassette with an original holographic label shader, reel mechanics and free 360° rotation. The gallery build publishes it at `/experiments/cassette/index.html`. See `docs/cassette/ARCHITECTURE.md`.

## November Three.js studies

The November entries share one strict TypeScript/Vite multipage build in `projects/november`. Each study has its own page, scene, catalog entry, capture, GitHub source link and beginner guide. The gallery serves the relative build under `/experiments/november/`. Original authors, source revisions, controls and implementation differences are recorded in [the reference notes](NOVEMBER-STUDIES.md).

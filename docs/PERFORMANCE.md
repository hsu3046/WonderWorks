# Wonderworks 렌더링과 조작 점검

## 2026-12-23

### 첫 방문 멈춤

셰이더 캐시가 없는 첫 방문에서 화면이 멈추는 시간을 줄였다. `projects/shared/runtime/quality.ts`가 셰이더를 미리 준비하고, 준비가 끝난 뒤 첫 프레임을 그린다. 사용법은 [COLLECTION.md의 Runtime](COLLECTION.md#runtime)에 있다.

| 작품 | 가장 긴 멈춤, 이전 | 이후 | 첫 화면, 이전 | 이후 |
| --- | ---: | ---: | ---: | ---: |
| Golden Temple | 47.1초 | 1.9초 | 61.1초 | 47.5초 |
| Skyglider | 8.4초 | 3.0초 | 13.5초 | 9.1초 |
| Last Train | 5.5초 | 2.6초 | 5.8초 | 5.4초 |
| Aquarium | 4.6초 | 1.5초 | 6.8초 | 5.1초 |
| Harbor | 4.3초 | 0.7초 | 5.3초 | 4.3초 |
| The Abduction | 4.2초 | 0.8초 | 4.6초 | 4.3초 |
| Lightning | 2.1초 | 0.8초 | 2.4초 | 2.0초 |
| Quarantine | 1.9초 | 0.3초 | 2.2초 | 1.2초 |
| WHITEOUT | 1.0초 | 0.1초 | 0.3초 | 0.4초 |

Golden Temple은 이전에 첫 화면이 나온 뒤에도 11초 더 멈췄다. 이제 그 준비까지 로딩 화면 뒤에서 끝낸다. 재방문 로딩은 10.8초에서 8.9초로 줄었다.

M1 Pro의 Chrome에서 1280×800, 픽셀 비율 1.5로 조건마다 한 번씩 쟀다. macOS는 브라우저 캐시를 비워도 셰이더를 기억하므로 모든 셰이더에 무작위 값을 넣어 캐시를 피했다. 가장 긴 멈춤은 Long Task의 최댓값이다. 다른 GPU와 모바일 실기기에서는 재지 않았다.

Christmas와 Bubble Day의 멈춤은 셰이더가 아니라 장면 데이터를 만드는 시간이라 그대로 남아 있다.

### 계단 현상

후처리를 거치는 장면에는 캔버스의 `antialias`가 적용되지 않는다. Harbor, Lightning, Quarantine, The Abduction, Last Train의 장면 버퍼에 4× MSAA를 켰다. 폭 650px 이하에서는 켜지 않는다. 화면 주사율 제한을 풀고 잰 프레임률은 다음과 같다.

| 작품 | 이전 | 이후 |
| --- | ---: | ---: |
| Harbor | 81 | 69 |
| Lightning | 75 | 60 |
| Quarantine | 149 | 110 |
| The Abduction | 57 | 57 |
| Last Train | 57 | 57 |

### 빌드와 검사

서로 의존하지 않는 작품을 네 개씩 동시에 빌드하고 검사한다. 같은 컴퓨터에서 작품 24개 빌드는 6초, 타입 검사와 테스트 48개 묶음은 41초 걸린다. 전체 작품을 매번 다시 빌드해도 짧아서 변경 감지 캐시는 두지 않았다.

## 2026-12-13

27개 작품별 변경과 측정 조건은 [첫 15개 작품과 ORI](RENDERING.md), [11월 작품과 Golden Temple](NOVEMBER-RENDERING.md)에 나눠 기록했다. [갤러리 재생](VIDEO-PREVIEWS.md)과 [공통 도구](CONTROLS.md)도 함께 확인한다.

`node scripts/profile-works.mjs 4175`는 각 페이지에서 초기화 후 약 1.8초 동안 애니메이션 프레임 간격과 WebGL2 그리기 및 텍스처 업로드 호출을 센다. WebGPU와 2D Canvas는 해당 WebGL 카운터가 0일 수 있다. 프레임 간격은 브라우저 스케줄링과 다른 앱의 영향을 받는다. 모바일 발열이나 GPU 처리 시간과 구분한다.

### Bubble Day 로딩 시간

같은 로컬 Chrome 환경에서 1200×800, 픽셀 비율 1로 처음 열 때와 다시 불러올 때를 측정했다. 탐색 시작부터 로딩 화면이 숨겨질 때까지 첫 실행은 9.41초에서 6.54초로, 새로고침은 9.53초에서 6.09초로 줄었다. 각 조건을 한 번씩 측정한 값이라 네트워크와 GPU에 따라 차이가 날 수 있다.

지형 높이는 최대 네 개의 워커가 나눠 계산한다. 재질 데이터는 8비트 텍스처에 바로 기록해 약 48 MiB의 임시 배열을 생략한다. 모바일 화면을 모사하고 워커를 끈 상태에서도 나무 42,961그루가 생성되고 비눗방울이 동작했다.

## 2026-12-12

갤러리와 27개 작품의 28개 화면을 Chrome에서 각각 확인했다. 데스크톱 1280×800과 모바일 390×844를 비교했고, 별도 캐릭터 화면과 404, Pendulum 내부 페이지도 열었다. 배포용 빌드는 로컬에서 실행했다.

## 그리기 호출

Chrome에서 WebGL2의 drawArrays, drawElements와 두 인스턴싱 메서드를 집계했다. 1280×800, DPR 1에서 정지 버튼을 누른 뒤 두 프레임을 기다리고 500ms 동안 측정했다. CD Collection은 첫 배치가 끝난 상태다. 정지 중 화면 크기 변경이나 탐색 입력이 들어오면 필요한 프레임을 다시 그린다.

| 장면 | 변경 전 | 변경 후 |
| --- | ---: | ---: |
| The Abduction | 33,320 | 0 |
| Last Train | 24,327 | 0 |
| CD Collection | 27,780 | 0 |
| WHITEOUT | 9,720 | 0 |
| Cocoon | 1,440 | 0 |
| Membrane | 61 | 0 |

정지한 영화의 타임라인에 같은 시간을 입력하고 다음 한 프레임을 측정했다. 반사와 후처리도 포함한다.

| 재생 위치 | 변경 전 | 변경 후 | 감소율 |
| --- | ---: | ---: | ---: |
| The Abduction 12초 | 668 | 342 | 48.8% |
| The Abduction 55초 | 417 | 110 | 73.6% |
| Last Train 7초 | 767 | 475 | 38.1% |
| Last Train 38초 | 402 | 362 | 10.0% |

이 수치는 WebGL 명령 제출 횟수다. GPU 실행 시간과 체감 프레임률, 모바일 실기기의 발열·배터리 소모는 측정하지 않았다. WebGPU 장면은 화면 출력과 조작으로 검증했다. 대형 Three.js 번들에 대한 Vite 경고가 남아 있다.

## 조작과 화면

공통 규칙은 `projects/shared/ranges.css`에 있다. 기본 슬라이더의 조작 영역은 데스크톱 28px, 터치 및 좁은 화면 36px이며 표시선은 4px이다. 작품별 색상과 값의 범위, 단위, 스텝은 유지했다. Vite가 공통 CSS를 묶고, 정적 Jelly 경로에는 준비 스크립트가 복사한다. 개별 소스 ZIP에는 해당 CSS를 인라인으로 넣는다. Pendulum은 자체 lil-gui의 숫자 입력과 별도 설정 패널을 유지한다.

| 화면 | 변경 및 확인 내용 |
| --- | --- |
| Gallery | 첫 화면 조형물의 회전 속도를 경과 시간에 맞추고, 같은 크기의 캔버스 재할당을 생략했습니다. |
| Bubble Day | 같은 해상도로 돌아오는 리사이즈 알림에서는 물·조명·후처리용 버퍼를 다시 만들지 않습니다. |
| Ocean Shoal | 광선과 물안개 등 다섯 설정에 실시간 숫자를 표시하고 WebGPU 버퍼 크기를 한 번에 적용합니다. |
| Fruit Jelly (Citrus / Watermelon) | 귤과 수박 모두 화면 크기 변경 시 픽셀 밀도를 다시 계산합니다. 두 물성 슬라이더의 터치 영역도 넓혔습니다. |
| Chroma Motion | 7개 슬라이더와 세부 조절 패널을 정리하고 캔버스 해상도 변경을 한 번으로 줄였습니다. |
| Tidelight Harbor | 안개·바람·등불 슬라이더의 이름을 연결하고 후처리 해상도를 실제 출력 크기와 맞췄습니다. |
| Through the Seasons | 풍속과 시각을 각 조절기 옆에 표시합니다. 변하지 않은 통계와 날짜는 다시 쓰지 않습니다. |
| Stillwater | 다섯 설정의 화면 표시 이름을 키보드와 보조 기술에서도 인식하도록 연결했습니다. 수면 반사·굴절은 유지했습니다. |
| Fulgur | 구름·갈래·이동 설정을 3px 높이에서 분리했습니다. 출력 크기를 바꿀 때 중복 버퍼 설정을 생략합니다. |
| Web Crawler | 거미줄을 그릴 때 선마다 임시 배열을 만들지 않습니다. 수명이 끝난 앞부분만 제거합니다. |
| Skyglider | 화면 크기가 바뀌면 새 픽셀 밀도를 후처리와 캐릭터 화면에 반영합니다. 필드 가이드의 속도 조절도 통일했습니다. |
| Foil Studio | 표지 교체 시 캔버스 크기가 같으면 기존 버퍼를 유지합니다. 포일과 광택 값을 공통 슬라이더로 조절합니다. |
| Bloom Studio | 화분 영역의 크기가 변할 때만 버퍼를 다시 만들고 고밀도 화면에 맞춥니다. |
| Prism Studio | 그림 영역 네 방향의 비율을 표시합니다. 카드 기울기와 반사 강도를 비롯한 11개 슬라이더를 확인했습니다. |
| Dearly | 편지함에서 가운데 편지가 바뀔 때만 선택 상태를 옮깁니다. 예시 편지 열기도 확인했습니다. |
| Cassette | 고밀도 화면 전환과 사진 저장 시 캔버스 재설정을 줄였습니다. 홀로그램 강도 조절 영역을 넓혔습니다. |
| Golden Temple | 고정 크기 때문에 화면 밖으로 잘리던 실시간 장면을 뷰포트에 맞췄습니다. 세로 화면에서는 조작 안내와 버튼을 분리했습니다. |
| ORI | 종이 앞뒤가 한 장의 텍스처를 공유합니다. 51단계 접기 순서를 유지하고 단계와 진행률이 달라질 때만 안내를 바꿉니다. |
| The Abduction | 같은 형태의 나무줄기와 가지를 묶어 그리고, 바닥 무늬와 간판의 비스듬한 시야에서 선명도를 높였습니다. 일시정지하면 그리기를 멈춥니다. |
| Last Train | 손잡이 곡면을 정밀하게 만들고 손잡이·끈·점자블록·차창을 종류별로 묶어 그립니다. 정지 중에도 시점 탐색이 가능합니다. |
| WHITEOUT | 눈송이 1,600개의 낙하 속도를 미리 계산합니다. 일시정지 중에는 추가로 그리지 않습니다. |
| Seaside Skate | 공원의 고정 구조물은 재질별로 합치고, 물리 계산은 120Hz로 고정합니다. 바다 반사는 가로세로 절반 크기로 한 번 더 그리고, 그림자 지도는 두 화면이 함께 씁니다. 90프레임 평균이 초당 45장보다 느리면 맞닿은 곳의 음영을 먼저 끄고, 그래도 느리면 구조물 반사를 끕니다. 일시정지하면 연속 렌더링을 멈춥니다. |
| Cocoon | 일시정지 상태에서 매크로 전환과 드래그가 있을 때만 심도 효과를 다시 계산합니다. |
| CD Collection | 뚜껑 돌기를 묶어 그리고 앨범 인쇄면의 필터링을 개선했습니다. 회전과 개폐가 끝나면 그리기를 멈춥니다. |
| Pendulum | 원작의 설정과 시뮬레이션을 유지하고 별도 패널의 20개 슬라이더를 조정했습니다. 조명 계산 완료와 화면 크기 변경을 확인했습니다. |
| Quarantine | 바닥과 벽의 재질 필터링을 개선하고 상태가 같은 버튼·점수 표시의 반복 갱신을 줄였습니다. |
| Membrane | 세로 화면에서 세포막 양쪽이 보이도록 초기 배율을 조절했습니다. 일시정지 중에도 확대와 시점 이동에 반응합니다. |
| Tension | 물방울 인스턴스 중 사용 중인 구간만 전송합니다. 거미줄 좌표를 갱신할 때 선마다 배열을 만들지 않습니다. |
| Skyglider Character | 캐릭터 단독 미리보기도 현재 화면의 픽셀 밀도를 반영합니다. |
| 404 | 갤러리 복귀 링크와 화면 너비를 확인하고 누락된 아이콘 요청을 정리했습니다. |

## 재검증

- `npm run check`에서 엄격한 타입 검사와 141개 테스트, 아래 별도 모음에서 71개 테스트를 통과했다.
- `npm run build`로 갤러리와 개별 소스를 재생성했다. 사이트 검사 29개 경로와 ZIP 28개의 CRC 검사를 통과했다.
- Chrome에서 기본 슬라이더 49개의 이름, 터치 영역, 방향키 동작을 확인했다. 해당 16개 화면마다 첫 번째 슬라이더에 터치 입력을 보냈다. Pendulum은 별도 패널 20개 슬라이더의 생성과 조명 계산 완료, 리사이즈를 확인했다.
- `npm run preview`를 켠 상태에서 `node scripts/check-controls.mjs 4175`를 실행한다. 기존 Golden Temple의 Puppeteer와 로컬 Chrome을 사용한다. 캡처가 필요하면 `WW_SCREENSHOTS`에 출력 경로를 지정한다.

```sh
node --test projects/jelly/citrus/*.test.mjs projects/jelly/melon/*.test.mjs projects/jelly/jelly-shared/*.test.mjs projects/foliage/tests/*.test.mjs projects/harbor/tests/*.test.mjs projects/chroma/tests/*.test.mjs
```

---

## Rendering performance — 2026-09-30

This pass audits all seven studies (including both Fruit Jelly variants) and the gallery. It removes redundant work while retaining model detail, particle populations, texture sizes, render resolution, lighting, reflection quality and simulation substeps.

## Changes and evidence

| Study | Change | Verified result |
| --- | --- | --- |
| Fruit Jelly — citrus and watermelon | Allocation-free tetrahedron volume calculation; bounded edge lengths use a direct square root instead of `Math.hypot` rescaling. Both variants share this solver. | Citrus reference workload: 480 physics steps, 1,008 tetrahedra, median **233.02 → 166.63 ms (28.5% less CPU time)**. Over 600 steps including grab/release, maximum position difference **6.06e-14**, velocity difference **2.56e-13**. Watermelon cutting still creates two stable pieces with no inverted elements. |
| Through the Seasons | Cache seed-derived leaf schedules at double precision; evaluate blossom once per count; reuse lighting colors; share grass density/shape evaluation across position and normals. Skip the hero leaf mesh and its shadows when every leaf has exactly zero growth. | 100 counts of 26,000 leaves: median **69.20 → 15.25 ms (78.0% less CPU time)**. Counts match 1,515 combinations of species, date and elapsed fall time. Clear winter (`year=.06`) main-camera triangles **1,021,312 → 85,312 (91.6% fewer)**; calls **8 → 6**. Same paused frame is pixel-identical with collapsed leaves enabled/disabled. |
| Stillwater | Update scene world matrices once before refraction, reflection and final rendering; keep all three passes and their original resolutions. | Whole-scene matrix traversal **3 → 1** above water (**2 → 1** underwater). All 219 scene nodes still receive their updates. Same paused 1280×720 frame is pixel-identical when automatic per-pass updates are re-enabled. One traversal measured approximately 0.018 ms locally: this is a small CPU saving, not removal of the expensive water passes. |
| Ocean Shoal | Use squared distances for 32-neighbor comparisons; return immediately from inactive pointer/shock forces. Keep separate velocity/integration dispatches. | Removes **196,608 explicit neighbor square-root expressions per step**. Actual WebGPU run: **6,144/6,144 fish finite**, normal speed/depth bounds and pointer/ripple response; no shader errors. Squared arithmetic can introduce tiny floating-point differences in long evolving trajectories. |
| Tidelight Harbor | Update world matrices once before the main and reflection passes; cache helm DOM references and write only changed values; avoid per-key temporary arrays. | Boat controls and reflections work. Over **1,341 frames**, helm changes caused **38 DOM mutations**, versus the previous unconditional **5,364 writes**. Weather, wildlife and rowing remain animated. |
| Chroma Motion | Update morph palette uniforms only when the palette changes; notify the displayed mode only when it changes. | Removes **27 repeated color assignments per frame** in Original mix. Full 25-second sequence, palette switch and mode transitions verified; no changes to morph math, mesh density or timing. |
| Bubble Day | One RAF owner for menu pause, document visibility and gallery activation; reset the time origin on resume; reuse the near-shadow direction vector. Probe visibility uses the current bubble list while preserving the POV film's reflection needs. | Menu pause: **0 new frame requests, 0 simulated frames**. Controlled `document.hidden` signal: same result; visibility restoration resumes. The existing probe already skipped most idle work; the change prevents a stale prior instance count from keeping it active. |
| Gallery | Reviewed hero lifecycle, shared video preview and copied standalone adapters. Adapted Bubble Day's preview to its single RAF owner. | Initial page has **1 canvas, 0 embedded experiment iframes, 0 mounted videos**. Existing shared-decoder preview and offscreen hero suspension are retained. No new simultaneous artwork renderers. |

## Measurement conditions

- Apple M1 Pro, macOS, Node v25.8.2; browser checks in the Codex in-app Chromium browser, 1280×720.
- CPU benchmarks use nine alternating before/after samples after warming both paths; final recorded run was taken after closing temporary browser tests and completing builds.
- Earlier sampling during concurrent graphics activity was noisy (including a reversed median). These are repeatable isolated workload measurements, **not end-to-end FPS improvements** or device-independent speed promises.
- Triangle counts above cover the main-camera render reported by Three.js; shadow work is additional. Avoid presenting these as complete GPU timings.
- Grass shader savings describe source-level repeated evaluations; a GPU compiler may already eliminate some duplicate expressions.
- No mobile GPU timing, sustained thermal or battery measurements were performed. High-resolution water/reflection and postprocessing remain material costs; reducing them would require a separate visual quality decision.

## Validation

- Strict TypeScript checks for all six builds and **80 automated tests** passed (9 pond tests; 71 physics, input, season, navigation, wildlife and motion tests).
- Full site build, regenerated experiment copies/source ZIPs, and static SEO/asset checks passed (7 studies, 9 canonical pages).
- Browser checks covered every study: fish force interaction, summer/winter tree rendering, harbor helm, full morph sequence/palette change, bubble pause/resume, citrus nudge and watermelon cut. No application/shader errors observed.
- Local evidence is stored in ignored `docs/validation/performance/`: benchmark JSON and PNG comparisons. Pond and winter before/after RGB pixel differences are zero.
- Changes are local; this optimization pass has not been pushed or deployed.

## Reproduce the CPU comparison

Preserve a reference solver before changing it, or extract a known baseline revision:

```sh
git show b423558:projects/jelly/citrus/physics.js > /tmp/wonderworks-baseline-physics.js
node scripts/benchmark-performance.mjs /tmp/wonderworks-baseline-physics.js
npm run check
node --test projects/jelly/citrus/*.test.mjs projects/jelly/melon/*.test.mjs projects/jelly/jelly-shared/*.test.mjs projects/foliage/tests/*.test.mjs projects/harbor/tests/*.test.mjs projects/chroma/tests/*.test.mjs
npm run build
```

Close other heavy workloads before comparing runs. The benchmark checks motion agreement as well as elapsed CPU time. The volume regression test separately checks the scalar formula against the original triple product.

## Maintenance constraints

- Pond/harbor scene roots stay at the identity transform. Update animated objects, then call `scene.updateMatrixWorld()` before any render pass; do not move this update ahead of animation or re-enable per-pass traversal accidentally.
- Winter culling only applies when growth is exactly zero (`year <= .20` or `year >= 1`), including cherry blossom. Autumn ground leaves and every partially growing spring leaf remain rendered.
- Keep Bubble Day's manual capture path separate from its RAF loop. Gallery activation must use `app.setActive`, not introduce a second scheduler. Preserve POV-film probe updates even when no external bubbles remain.
- Do not lower physics iterations, remove shadow/reflection passes or reduce asset populations as an unmeasured follow-up optimization.

© 2026 AIB Inc. · https://www.aib.vote

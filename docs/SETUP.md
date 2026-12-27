# 실행과 검증

## 전체 갤러리

Node.js 24 이상과 npm이 필요하다. 새 체크아웃이나 전체 소스 ZIP의 루트에서 아래 명령을 실행한다. 의존성이 준비돼 있으면 setup을 생략한다.

```sh
npm run setup
npm run check
PUBLIC_SITE_URL=https://wonderworks.aib.vote npm run build
npm run preview
```

[로컬 갤러리](http://127.0.0.1:4175/)를 열어 확인한다. 다른 도메인으로 배포할 때는 PUBLIC_SITE_URL을 해당 주소로 바꾼다. 개발 중에는 루트 빌드 후 `npm run dev`를 사용한다. 작품을 수정하면 해당 작품을 빌드하고 `npm run prepare:works --prefix projects/gallery`로 복사본을 갱신한다. 전체 배포 산출물은 루트에서 다시 빌드한다. Download는 각 작품의 GitHub 폴더를 연다.

별도 터미널에서 다음을 실행한다. 첫 검사는 ffprobe, 브라우저 검사는 Chrome과 GPU 가속이 필요하다. Ocean Shoal과 Pendulum은 WebGPU를 사용한다.

```sh
npm run check:previews
npm run check:gallery -- 4175
npm run check:ui -- 4175
node scripts/check-controls.mjs 4175
node scripts/check-loading.mjs 4175
node scripts/check-session.mjs 4175
node scripts/profile-works.mjs 4175
```

## Bubble Day 단독 실행

필요 조건: Python 3, WebGL2 지원 브라우저, 외부 CDN 및 Google Fonts 연결.

작업 공간 루트에서 실행:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory projects/shabon
```

<http://127.0.0.1:4173/>을 연다. 4173 포트가 이미 사용 중이면 다른 포트를 명시하고 같은 포트의 URL을 연다. 서버는 로컬 루프백에만 바인딩한다.

이 명령은 `projects/shabon/`을 웹 루트로 사용한다. 나중에 정적 호스팅할 때도 해당 폴더를 배포 루트로 사용하면 된다. npm 설치, 앱 서버, 환경변수는 필요하지 않다.

## 사용자가 확인할 시나리오

1. 로딩 뒤 풍경과 세로 제목이 나타나는지 확인한다.
2. 화면을 클릭하고 방울을 불어 시점이 내부로 들어가는지 확인한다.
3. 드래그로 둘러보고, Esc로 일시정지 후 계속한다.
4. 메뉴의 소리 전환과 M 키를 확인한다. 실제 스피커로 바람·음악·불기·터짐 소리를 듣는다.
5. 메뉴에서 처음부터를 선택하고 다른 장소로 돌아오는지 확인한다.
6. 실제 모바일에서 탭·드래그·회전·메뉴를 확인한다. 에뮬레이션 결과만으로 모바일 GPU·음질·발열을 판단하지 않는다.

## 검증 상태

실행 검증 결과는 [검증 기록](validation/RESULTS.md)에 정리했다. 원본 41개 파일의 해시 일치, JavaScript 39개 구문 검사, 실제 GPU에서의 화면·비행·오디오 시작·메뉴 키보드 조작·세로 화면·전체 순환을 확인했다. 실제 모바일 및 스피커 청취는 별도 확인이 필요하다.

원본 파일 목록과 SHA-256은 `docs/shabon-source-manifest.json`에 기록되어 있다. 원본 수정이 필요한 경우 먼저 현상을 재현하고 원인을 확인한 뒤, 변경 이유와 파일을 `DECISIONS.md`에 추가한다.

## Fish 실행·확인

```sh
cd projects/fish
npm ci
npm run dev
```

[4174 미리보기](http://127.0.0.1:4174/). `npm run check`, `npm run build`, `npm run preview`를 제공한다. WebGPU가 가능한 브라우저와 HTTPS/localhost가 필요하다. 환경변수나 API 키는 없다.

1. 휠을 양방향으로 스크롤해 가까운 물고기와 전체 군집을 확인한다.
2. 포인터를 움직여 분산을 보고 클릭해 충격파를 만든다.
3. 수동 카메라로 시작하는지 확인하고 C를 눌러 자동 카메라가 군집 안으로 이동하는지 본다. 휠/드래그로 수동 조작을 시작하고 C로 자동 이동을 재개한다. R 초기화, Space 정지/재개, H 패널 숨김도 확인한다.
4. 오른쪽 위 패널에서 빛·안개·유영 속도·밝기를 조절한다.
5. 실제 모바일에서 탭·핀치·취소 동작을 확인한다. 자동 세로 화면 검증은 실제 모바일 GPU/터치를 대신하지 않는다.

검증 세부: [fish 결과](validation/fish/RESULTS.md).

## Harbor

`cd projects/harbor && npm run dev` → http://127.0.0.1:4177 . Build harbor before gallery prepare:works. Details: `harbor/SETUP.md`.

## Web Crawler

`npm run dev --prefix projects/crawler` → [http://127.0.0.1:4183](http://127.0.0.1:4183). Reuses the repository's shared Vite/TypeScript installation; no added runtime package or API key. `npm run preview --prefix projects/crawler` also serves the reader API. The root build and checks include the study.

User checks: open the sample, click a word, switch to sentence mode, add two more spiders, change speed, pause/resume, scroll to Korean text, restore the page, enter a public article URL, follow a discovered link, and open the original with ↗. Invalid/blocked addresses should show an error and retain the current page. Check touch scrolling, pause and portrait/landscape changes on a physical phone; desktop Chromium touch emulation does not verify native iOS behavior.

Original-design capture optionally reuses an installed Playwright runtime and Chromium. In the crawler project, copy `.env.example` to `.env.local` and set `CRAWLER_PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs`. For gallery preview or a deployed Node process, set the same server environment variable there. It is never exposed to client code. No runtime is automatically installed; without it, live URLs fall back to reader view.

Original-view checks: load a styled public page, inspect its image/font/layout, feed a word, scroll within the captured page, switch original/reader views and restore. Resizing scales the capture; reload the address to capture a different responsive width. Canvas/video/live interactions are outside this static-copy mode.

Bloom Studio (study 12) uses its own local dependencies: root `npm run setup` runs `npm ci --prefix projects/bloom` alongside the shared toolchain. For standalone development use `npm run dev --prefix projects/bloom` (port 4185).

## Prism and Dearly
Root `npm run setup` links the shared toolchain for all three. `npm run dev --prefix projects/prism` serves 4186; `npm run dev --prefix projects/dearly` serves 4187; `npm run dev --prefix projects/cassette` serves 4188. Root `npm run check` includes their model/input tests; `npm run build` builds all three and prepares gallery routes and prompt guides. Run `npm run check:release` to verify the complete catalog. Deploy the generated `projects/gallery/dist` through the existing Vercel configuration after publication is authorized.

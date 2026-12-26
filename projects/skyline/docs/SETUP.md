# 실행과 재현

## 빠른 확인

완성본의 `Skyline.html`은 일반 브라우저에서 파일로 연다. 별도 계정, API 키, 네트워크와 패키지 설치가 필요 없다. 정면 화면과 3D 조작에는 WebGL 2가 필요하다. 환경이 맞지 않으면 녹화 영상으로 전환한다.

## 소스 빌드

명령의 작업 디렉터리는 `package.json`이 있는 Skyline 소스 폴더다. 의존성이 없는 독립 사본에서는 패키지 잠금 파일을 기준으로 로컬 의존성을 준비한다. Wonderworks 원본의 공유 디렉터리에는 재설치할 필요가 없다. 런타임은 Three.js 0.186.0이며 TypeScript 7.0.2와 Vite 8을 쓴다. 개발과 검증에는 Node.js 25.8.2를 사용했다. 편집용 GLB를 다시 내보낼 때는 `tools/paint.mjs`가 `ffmpeg` 실행 파일을 호출해 표면 맵을 만든다. HTML 빌드에는 FFmpeg가 필요 없다.

```sh
pwd
cat package.json
npm ci
npm run check
npm run verify:assets
npm run portable
npm run export:glb
```

개발 서버는 `npm run dev -- --port 4253 --strictPort`로 시작할 수 있다. `npm run build`가 만드는 `dist` 폴더는 HTTP 서버용이다. 파일로 직접 열 때는 `npm run portable`로 만든 단일 HTML을 쓴다.

독립 소스 사본의 출력 위치는 `output/delivery`다. Wonderworks 저장소 안에서는 `../../local-assets/skyline/delivery`를 쓴다. 별도 경로로 만들려면 아래처럼 지정할 수 있다. 같은 이름의 산출물을 갱신하므로 새 폴더를 쓰면 이전 결과를 보존할 수 있다.

```sh
npm run build
node tools/portable.mjs output/Skyline.html
node tools/export.mjs output/GLB
node tools/verify.mjs output/assets.json
```

## 공개 원본에서 가공할 때

일반 실행, 빌드, GLB 내보내기에는 원본을 다시 내려받을 필요가 없다. 전체 14개 또는 하나의 공개 원본을 다시 편집할 때만 다음 명령을 쓴다.

```sh
export SKYLINE_MODELS="$PWD/output/originals"
npm run originals -- --fetch lotte
npm run originals -- lotte
npm run prepare:models -- lotte
npm run prepare:distance
npm run verify:assets
```

`--fetch`가 있을 때만 Objaverse의 공개 GLB를 가져온다. 기존 파일을 덮어쓰지 않으며 목록과 SHA-256이 일치할 때만 새 파일을 저장한다. 미리 내려받았으면 `tools/models.json`의 여섯 자리 `code`에 `.glb`를 붙인 이름으로 원본 폴더에 넣는다. ID를 생략하면 14개 전체를 처리한다. 생성 결과를 직접 바꾼 경우 출처와 검증 해시도 함께 관리한다.

모델이나 생성형 형상을 바꾸면 `npm run prepare:distance`로 `public/distance.bin`과 `tools/distance.json`을 함께 갱신한다. 배포본에는 두 파일이 있으므로 단순 재빌드에는 필요 없다.

피라미드 원본을 가공할 때는 FFmpeg와 `tools/courses.json`이 필요하다. 에펠탑, 도쿄 타워, 스카이트리의 형상이나 `tools/projectors.mjs`의 조명 위치를 바꾸면 조립이 끝난 후 `node tools/flood.mjs`로 차폐 지도와 `tools/lighting.json`을 갱신하고 `npm run verify:assets`로 재검사한다. 세 건물 모두 `empty or obstructed []`인지 살핀다. 기존의 가공 자산은 소스에 포함된다.

메카 시계탑의 Tripo 원본은 `public/models/makkah.glb`다. 내보내기 링크를 다시 발급받을 필요가 없다. 메카 장식 형상은 `src/plaques.json`에 포함돼 있다. 해당 장식만 새로 조판하려면 macOS의 Swift와 CoreText 환경에서 `node tools/inscriptions.mjs`를 실행한다.

## 사진과 영상 출력

선택 도구는 기존 Chrome, `puppeteer-core`가 있는 로컬 패키지를 이용한다. 독립 실행 시 `SKYLINE_CAPTURE_KIT`에는 그 패키지의 폴더를, `CHROME_PATH`에는 Chrome 실행 파일의 전체 경로를 지정한다. Wonderworks 기본 경로는 `../../projects/golden-temple`의 캡처 환경이다. 영상 인코딩에는 FFmpeg와 libx264가 필요하다.

```sh
node tools/check_browser.mjs output/Skyline.html output/checks
node tools/check_street.mjs output/street
node tools/check_walk.mjs output/walk.json
node tools/check_flicker.mjs output/lighting
node tools/check_visibility.mjs output/visibility
node tools/benchmark.mjs output/performance
node tools/street_preview.mjs output/eye
node tools/check_transition.mjs 4253 output/transition
node tools/plates.mjs 4253 output/plates
node tools/poster.mjs 4253 output/Skyline-20.png output/poster.json
node tools/film.mjs 4253 output/film proof
node tools/film.mjs 4253 output/film
```

눈높이·가시성·성능 검사와 눈높이 영상 도구는 실행할 때 임시 Vite 서버를 열고 끝나면 닫는다. `benchmark.mjs`의 두 번째 인자로 동일한 의존성이 준비된 이전 소스 폴더를 지정할 수 있다. 두 단일 HTML의 시작 시간을 비교할 때는 `node tools/check_startup.mjs 이전.html 현재.html output/startup.json`을 실행한다. `node tools/street_preview.mjs output/eye . proof`는 검토용 프레임만 만든다.

브라우저 검증은 HTML을 직접 읽는다. 전환 검사는 정지·회전·재전환 중 화면의 밝기를 기록하고 임시 버퍼 해제, 동작 줄이기 설정을 확인한다. 전환 검사와 출력 도구는 위의 개발 서버가 켜져 있어야 한다. 미리보기는 120 × 180, 비교표는 7,200 × 2,280픽셀이다. `proof`는 검토용 프레임을 뽑는다. 영상은 1,800 × 1,200픽셀, 초당 30프레임, 30초이고 소리가 없다. 웹용 대체 영상은 아래처럼 1,200 × 800픽셀로 줄인다. 결과를 확인한 후 `public/skyline.mp4` 및 `public/plates`에 반영하고 HTML을 빌드한다.

```sh
ffmpeg -i output/film/skyline.mp4 -vf scale=1200:800:flags=lanczos -c:v libx264 -an -threads 4 -crf 22 -pix_fmt yuv420p -movflags +faststart output/film/fallback.mp4
```

## Blender

Blender 5.2.2 LTS로 검증했다. 편집만 할 때는 `Skyline.blend`를 바로 연다. 다시 만들 때는 별도의 백그라운드 프로세스에서 다음과 같이 실행한다. `blender`는 설치된 Blender 실행 파일을 뜻한다.

```sh
node tools/terrain.mjs output/dunes.f32
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/verify_blender.py -- output/GLB
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/studio_blender.py -- output/GLB output/dunes.f32 output/Skyline.blend
blender --background --disable-autoexec --python-exit-code 1 output/Skyline.blend --python tools/check_studio.py -- output/cycles full extras
```

`studio_blender.py`는 비어 있는 새 시작 환경에서만 작업하며 기존 출력 파일이 있으면 중단한다. `check_studio.py`는 파일을 다시 열고 단위, 텍스처, 높이, 기본 카메라 구도를 확인한다. 마지막 인수 `extras`는 기본 카메라 네 개와 추가 카메라 열네 개를 렌더링한다. `near`는 기본 네 개와 J~N, P~R의 여덟 시점을 선택한다. `night`는 야경 O~R과 피라미드 N을 점검한다. `full`은 저장된 해상도와 샘플 수로 렌더링하며, `skip`은 수치만 검사한다.

## 오프라인 사진집

원본 해상도로 18장 모두 렌더링한 뒤에 실행한다. 사진집은 FFmpeg로 작은 미리보기만 만들며 원본 PNG의 SHA-256과 해상도를 대조한다. 먼저 같은 출력 폴더에 `Skyline.html`을 준비하면 사진집에서 관련 3D 장면으로 연결된다. HTML이 없으면 연결 버튼을 생략한다. 자동 검사는 위의 Chrome 도구 환경을 쓴다.

```sh
node tools/render_gallery.mjs output/cycles output/Renders
node tools/check_gallery.mjs output/Renders/index.html output/gallery-check
```

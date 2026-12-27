# 실행과 재제작

## 브라우저

단일 파일 Gacha-Yokocho.html을 브라우저에서 엽니다. 그림과 모델, 소리와 녹화 영상까지 포함돼 있습니다. 화면 조작에는 JavaScript와 WebGL 2가 필요합니다. 설정상 둘 중 하나를 쓸 수 없으면 무음 녹화 영상을 볼 수 있습니다.

## 개발 환경

Node.js 24 이상과 npm을 사용합니다. 소스 ZIP을 독립 폴더에 풀었을 때의 순서입니다. 패키지는 프로젝트 로컬에 설치합니다.

```sh
cd Gacha-Yokocho
npm ci
npm run check
npm test
npm run dev -- --port 4226 --strictPort
```

서버가 실행 중이면 [로컬 매장](http://127.0.0.1:4226/)을 엽니다. Wonderworks 저장소에서 작업한다면 projects/gacha-yokocho가 작업 디렉터리입니다. 저장소의 runtime 심볼릭 링크에 해당하는 네 개의 소스 파일이 ZIP에는 실물로 들어 있습니다.

출입문과 진열장 유리의 정적 반사 이미지는 실내 배치나 재질이 바뀌었을 때 개발 서버를 켜 두고 `node tools/visit.mjs --glass`로 갱신합니다.

빌드와 단일 파일 생성은 다음과 같습니다.

```sh
npm run build
node tools/portable.mjs Gacha-Yokocho.html
node tools/pack-cats.mjs Nekobin.html
node tools/source.mjs Gacha-Yokocho-source.zip
```

dist에는 상대 경로로 배치 가능한 정적 파일이 생성됩니다. 단일 HTML은 모델, 이미지, 배경음악, 효과음과 동영상을 데이터 URL로 넣고 라이선스 자료 및 프로그램을 한 번씩 포함합니다. ZIP 생성에는 zip과 unzip이 필요합니다. 앱을 실행하는 데 별도 인증 정보는 필요하지 않습니다.

## 에셋 제작

- Blender 원본은 아카이브의 blender/Cabinet.blend에 있습니다. 재생성에는 tools/cabinet.py를 사용합니다. Blender 5.2.2에서 검증했습니다. 깊이가 다른 두 메시 세트를 한 파일로 내보냅니다.
- 전면 조명과 통로 그림자는 tools/bake.py가 계산합니다. 이 스크립트는 Node를 실행해 src/layout.ts의 매장 좌표를 읽습니다.
- 상품 사진과 포스터를 바꾸려면 개발 서버가 실행 중인 상태에서 tools/print.mjs를 사용합니다. 일본어 폰트와 tools/art의 이미지가 필요합니다. 미니어처를 촬영한 뒤 원화와 배경, 상품 정보를 함께 인쇄합니다. [제작 기록](ART.md)에 사용한 도구와 프롬프트가 있습니다.
- 고양이의 Blender 작업 파일은 아카이브의 blender/Tabby.blend에 있습니다. 큰 모형과 선반용 모형이 같은 위치에 있습니다. 선반용은 기본으로 숨겨 뒀습니다. 앱에서 사용하는 public/tabby.glb는 이미 완성돼 있습니다.
- 원본 녹음의 출처와 사용 구간은 [SOURCE_NOTICE.md](../SOURCE_NOTICE.md)에 있습니다. 원본 MP3는 별도로 준비하고 0193.mp3, 0341.mp3, 2667.mp3, 2899.mp3로 이름을 붙입니다. 게임에 쓰이는 편집된 AAC 파일은 이미 포함돼 있습니다.

```sh
blender -b --factory-startup -t 4 -P tools/cabinet.py
blender -b --factory-startup -t 4 -P tools/bake.py
node tools/print.mjs photos posters
sh tools/samples.sh /path/to/cc0-clips
```

## 고양이 GLB 재가공

기존 파일로 실행하거나 미리보기를 만들 때는 이 단계를 건너뜁니다. 보관한 원본 Studio GLB에서 두 단계를 다시 만들 때만 사용합니다. 각 스크립트는 이 고양이의 방향과 특징을 기준으로 작성했습니다. Blender 5.2.2와 wonder-blender-models 스킬의 pack_glb.mjs, 기존 로컬 meshoptimizer를 사용합니다. 처음부터 새 작업 폴더에서 실행하세요.

```sh
WORK="$(mktemp -d)"
PACK="$HOME/.codex/skills/wonder-blender-models/scripts/pack_glb.mjs"
node tools/decode-tabby.mjs /path/to/original-studio.glb "$WORK/decoded.glb"
blender -b --factory-startup --disable-autoexec --python-exit-code 42 -P tools/tabby.py -- "$WORK/decoded.glb" "$WORK"
node "$PACK" "$WORK/two.glb" "$WORK/packed.glb" --keep-pictures
node tools/tabby-scenes.mjs "$WORK/packed.glb" "$WORK/tabby.glb"
```

detail.glb와 shelf.glb를 돌려 보며 얼굴, 꼬리, 발의 접지와 텍스처 경계를 확인합니다. 결과를 채택할 때 public/tabby.glb와 작업용 Tabby.blend를 갱신하고 도감과 포스터를 다시 촬영합니다. 생성 서비스로 보내는 요청은 없습니다.

## 브라우저 검사와 영상

브라우저 자동 검증은 Wonderworks의 기존 Chromium 및 puppeteer-core 도구를 사용합니다. 독립 환경에서 실행할 때는 WW_KIT에 puppeteer-core가 있는 도구 프로젝트 경로를, CHROME_PATH에 Chrome 실행 파일 경로를 지정합니다. 검증 전용 옵션이며 앱 실행과 빌드에는 영향을 주지 않습니다.

WW_URL의 기본값은 http://127.0.0.1:4226/ 입니다. WW_OUT에 캡처 폴더를 지정할 수 있습니다. 파일 검사에는 file URL을 사용합니다. 자동 검사는 별도 브라우저 프로필에서 동작합니다.

```sh
node tools/test-drive.mjs
node tools/test-drive.mjs --touch
node tools/music.mjs --long
node tools/controls.mjs
node tools/alignment.mjs
node tools/exhibits.mjs
node tools/shopfront.mjs
node tools/exchange.mjs
node tools/toys.mjs
node tools/collection.mjs
node tools/fallback.mjs
node tools/benchmark.mjs final
node tools/test-cats.mjs Nekobin.html
node tools/cat-draw.mjs
```

exhibits는 개발 서버에서 실제 모형 91점의 위치, 크기와 간섭도 검사합니다. shopfront는 진열칸과 입구, exchange는 지폐의 양면과 반복 투입, 잠금과 동전 배출을 확인합니다.

다음 두 검사는 개발 서버의 tools/visit.html을 사용합니다. 첫 번째는 2.1m 경계와 재고 변경을, 두 번째는 동일한 경로에서 전송한 그래픽 버퍼와 삼각형 수를 계측합니다.

```sh
node tools/continuity.mjs final
node tools/frames.mjs final
```

tools/film.mjs는 로컬 매장에서 30초짜리 영상을 찍습니다. Wonderworks의 공용 시계가 페이지를 1/60초씩 전진시키고 FFmpeg가 H.264로 인코딩합니다. 촬영 때만 노란 미니 가챠와 치즈 태비가 나오도록 결과를 고정하고 조작 요소를 감춥니다. 동전과 손잡이는 고해상도 렌더링 화면을 확대해 촬영합니다.

```sh
node tools/film.mjs --draft
node tools/film.mjs
```

녹화 결과를 확인한 뒤에만 public/walk.mp4를 교체합니다. 실시간 모드에는 영향을 주지 않고 지원하지 않는 환경에서 재생되는 영상만 바뀝니다.

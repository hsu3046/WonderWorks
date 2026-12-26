# 실행과 빌드

## 작품 열기

인터넷 연결 없이 보려면 독립 파일 `The-World-Tree.html`을 브라우저에서 연다. 실시간 렌더링에는 WebGL 2와 `EXT_color_buffer_float` 또는 `EXT_color_buffer_half_float`가 필요하다. 그래픽 기능이 부족하거나 자바스크립트가 꺼져 있으면 내장된 H.264 영상을 재생할 수 있다.

## 개발

Node.js 24와 npm을 기준으로 한다. Wonderworks 안에서는 초안 생성기가 연결해 둔 프로젝트 도구를 사용한다. 별도 소스 배포본에는 필요한 공용 런타임 파일이 포함된다. 설치가 필요한 독립 체크아웃에서는 프로젝트 디렉터리와 `package.json`을 먼저 확인하고 로컬에서 `npm ci`로 잠금 파일에 맞춘다.

```sh
npm run check
npm test
npm run dev -- --port 4209 --strictPort
```

개발 서버는 루프백에서만 열린다. 브라우저에서 [로컬 작품](http://127.0.0.1:4209/)을 연다. 녹화 모드는 [재생본](http://127.0.0.1:4209/?renderer=recording)에서 확인한다.

```sh
npm run build
npm run portable
```

- `npm run build`는 서버에 올릴 수 있는 상대 경로 빌드를 `dist/`에 만든다.
- `npm run portable`은 같은 과정을 거쳐 `dist/The-World-Tree.html`까지 묶는다. 파일을 복사해 더블 클릭할 때는 이 결과물을 쓴다. 다음 빌드 때 `dist/`가 다시 만들어진다.
- 키, 계정, 데이터베이스, 외부 서버가 필요하지 않다.

## 제작용 검사

렌더링 검사는 Chrome, Puppeteer Core와 FFmpeg가 있는 제작 환경에서 실행한다. 저장소에서는 Golden Temple의 기존 Puppeteer Core를 사용한다. 독립 소스에서는 로컬에 별도 준비한 Puppeteer Core를 사용한다. 감상이나 일반 빌드에는 이 도구가 필요하지 않다.

```sh
npm run check:browser -- http://127.0.0.1:4209/ /tmp/world-tree-browser
node scripts/check-clearance.mjs http://127.0.0.1:4209/
node scripts/profile.mjs http://127.0.0.1:4209/
node scripts/check-scaling.mjs http://127.0.0.1:4209/
node scripts/compare.mjs /path/to/previous/The-World-Tree.html dist/The-World-Tree.html
node scripts/check-film.mjs public
```

`check-clearance.mjs`는 개발 서버에서만 형상에 접근한다. 산책로의 여유 공간, 별까지의 시야, 산토끼 20회 도약의 네 발 높이와 접촉 순서를 확인한다. 같은 명령이 `scripts/check-faces.mjs`를 불러와 산토끼의 얼굴에서 여섯 지점 사이의 거리를 재고, 청설모가 솔방울을 갉을 때 입술과 솔방울의 삼각형이 서로 뚫고 지나가는지 검사한다. 풀과 관목의 각 줄기가 눈밭의 삼각형 아래에서 시작하는지도 검사한다. `compare.mjs`는 두 독립 파일을 같은 해상도에서 번갈아 그린다. 두 동물의 관찰 지점을 포함한 열한 곳을 비교한다. `profile.mjs`는 조작 화면에서 실제 프레임 간격을 측정한다. `check-scaling.mjs`는 프레임 간격을 모의해 렌더링 해상도가 변할 때 화면이 유지되는지 확인한다. 오프라인 검사는 `check-browser.mjs`의 첫 인수에 `file:///절대경로/The-World-Tree.html`을 지정한다. 실시간 감상 모드에서 외부 HTTP 요청이 있으면 실패한다.

## 영상 촬영

새 영상을 촬영하려면 아직 존재하지 않는 출력 경로를 지정한다. 아래 명령은 현재 재생본을 교체하지 않는다. 검수 후 선택한 `world-tree.jpg`와 `world-tree.mp4`만 `public/`으로 복사한다.

```sh
node scripts/record.mjs http://127.0.0.1:4209/ /tmp/world-tree-film
node scripts/check-film.mjs /tmp/world-tree-film --master
node scripts/record-walk.mjs http://127.0.0.1:4209/ /tmp/world-tree-walk
node scripts/check-film.mjs /tmp/world-tree-walk --walk
node scripts/record-walk.mjs http://127.0.0.1:4209/ /tmp/world-tree-fauna --wildlife
node scripts/check-film.mjs /tmp/world-tree-fauna --wildlife
node scripts/record-walk.mjs http://127.0.0.1:4209/ /tmp/world-tree-solstice --details
node scripts/check-film.mjs /tmp/world-tree-solstice --details
```

첫 두 명령은 웹용 무음 30초 미리보기와 2400×1600 편집본을 만든 뒤 검사한다. 캐럴과 장면의 소리를 넣은 결과는 `The-World-Tree-First-Star.mp4`다. 다음 두 명령은 1920×1080, 30fps의 연속 보행 영상과 음향을 만들고, 4,200프레임과 스테레오 소리를 디코딩한다. `--wildlife`는 쌍안경으로 본 아홉 장면을 54초로 묶는다. `--details`는 발자국과 여우, 청설모, 눈 덮인 풀, 산토끼, 두 사슴, 장식과 밤하늘을 64초 분량으로 담는다. 각 촬영 명령 다음에 영상과 오디오를 함께 검사한다.

보행 원본 `walk.mp4`와 청취 위치별 사건 목록 `ears.json`을 보관하면 `node scripts/render-effects.mjs /tmp/world-tree-walk`로 소리만 다시 만들 수 있다. 30초 편집본은 `node scripts/render-effects.mjs /tmp/world-tree-film --short`로 다시 합성한다. 동물 관찰 영상은 `node scripts/render-effects.mjs /tmp/world-tree-fauna --wildlife`로 소리만 다시 만들 수 있다. 근접 영상에는 `--details`를 쓴다. 이 명령은 해당 출력 폴더의 합성 음원과 최종 영상만 새로 쓴다. 이 제작 도구는 Node.js의 `stripTypeScriptTypes`를 사용하므로 Node 24 환경에서 실험적 기능이라는 안내가 보일 수 있다.

## 장식에 비치는 숲

`public/assets/environment.webp`에 마가목 장식과 별이 달린 자리에서 본 숲을 저장해 두었다. 조명이나 주변 수목의 배치가 바뀌면 개발 서버에서 다음 명령으로 갱신할 수 있다.

```sh
node scripts/bake-light.mjs http://127.0.0.1:4209/ /tmp/world-tree-light.webp
```

출력 경로에는 새 파일 이름을 지정한다. 두 위치에서 얻은 가로 1536픽셀, 세로 768픽셀의 파노라마를 위아래로 묶는다. 위쪽에 별, 아래쪽에 마가목 장식이 보던 풍경이 들어간다. 로그로 저장한 밝기를 셰이더에서 선형 밝기로 복원하므로 이미지 편집기에서는 어둡게 보인다. 검수 후 `environment.webp`를 교체한다.

## 동물 원본으로부터 웹용 파일 만들기

작품에 포함된 웹용 파일만으로 일반 빌드가 가능하다. 별도 원본 GLB 묶음은 형상과 질감 변환을 다시 할 때 사용한다. `owl.glb`, `fox.glb`, `hare.glb`, `squirrel.glb`, `stag.glb`와 `generation.json`이 들어 있다.

```sh
node scripts/bake-wildlife.mjs /path/to/The-World-Tree-wildlife-GLB
node scripts/bake-stag.mjs /path/to/The-World-Tree-wildlife-GLB/stag.glb
npm test
```

두 변환 명령은 로컬 `cwebp`를 사용한다. 첫 명령은 기존 네 종, 다음 명령은 사슴의 메시, 색상과 법선 지도를 `public/animals/`에 다시 쓴다. 별도 생성 서비스나 인증 정보가 필요하지 않다.

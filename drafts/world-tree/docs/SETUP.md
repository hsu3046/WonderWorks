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
node scripts/profile.mjs http://127.0.0.1:4209/
node scripts/check-film.mjs public
```

새 영상을 촬영하려면 별도의 빈 경로를 지정한다. 아래 명령은 현재 재생본을 교체하지 않는다. 검수 후 선택한 `world-tree.jpg`와 `world-tree.mp4`만 `public/`으로 복사한다.

```sh
node scripts/record.mjs http://127.0.0.1:4209/ /tmp/world-tree-film
node scripts/check-film.mjs /tmp/world-tree-film --master
```

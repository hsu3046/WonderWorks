# 물이 잠든 곳 · Where Water Sleeps

천창 아래의 첫 호수를 건너 석회 웅덩이 옆으로 올라갑니다. 물소리를 따라 낙수 협곡으로 내려가면 높아 보이던 천장이 갑자기 머리 가까이 내려옵니다. 손전등을 끄고 눈이 어둠에 익숙해질 때까지 기다려 보세요. 천장에 매달린 푸른 빛이 수면에도 흔들립니다. 마지막에는 물속을 통과해 방해석 커튼 사이로 다시 나옵니다.

현실의 동굴을 참고해 만든 가상의 석회동굴입니다. 자동 탐험은 기본 경로로 약 256m를 걸은 뒤, 방해석 커튼 앞 웅덩이를 돌아 천창 호수로 돌아옵니다. 가는 길과 돌아오는 길에 서로 다른 통로를 거치면 한 바퀴는 약 607m입니다. 첫 호수 수면을 0m로 잡으면 눈높이의 최고점은 +8.63m, 최저점은 −18.97m입니다. 두 번째 호수 수면은 −16m입니다. 기본 속도에서 방해석 커튼까지 약 3분 5초, 한 바퀴에 약 7분 20초가 걸립니다.

## 열기

별도로 전달된 `Where-Water-Sleeps.html`은 모델과 음원을 한 파일에 담았습니다. 저장한 파일을 WebGL 2가 활성화된 최신 브라우저에서 열어 보세요. 네트워크가 없어도 탐험할 수 있습니다. 로컬 HTML 실행이 제한된 환경에서는 아래 개발 서버를 이용할 수 있습니다. WebGL 2를 사용할 수 없으면 표지와 안내를 표시합니다. 촬영본을 포함해 빌드한 버전에서는 표지 대신 30초 무음 녹화 영상을 볼 수 있습니다.

처음 키를 누르거나 화면을 클릭 또는 터치하면 소리가 켜집니다. 오른쪽 위 스피커나 M 키로 음소거할 수 있습니다. 오른쪽 위 **재생**을 누르면 경로를 따라 자동으로 걷습니다. **일시 정지**를 누르면 그 자리에 멈춰도 물결과 생물, 환경음은 계속 움직이고 들립니다. 이동 키를 누르면 언제든 직접 걸을 수 있습니다. 화면 크기와 렌더링 속도에 맞춰 자동으로 화질을 조절하며, 설정에서 직접 고를 수도 있습니다. 녹화 영상이 포함된 버전에서는 초기 로딩이 20초 이상 걸릴 때 녹화 영상 버튼이 나타납니다.

| 조작 | 동작 |
| --- | --- |
| W A S D · Shift | 바라보는 방향을 기준으로 이동 · 빠른 이동 전환 |
| 마우스 드래그 · 방향 키 | 고개 돌리기. 자동 탐험 중에도 잠시 시선을 돌릴 수 있습니다 |
| Q · E | 하강 · 상승. 물 아래로 내려갔다가 수면 위로 올라올 수 있습니다 |
| 마우스 휠 | 경로를 따라 앞뒤로 이동 |
| 물을 클릭하거나 터치 | 물결을 일으키고 근처 물고기에 자극을 줍니다 |
| Space 또는 T | 자동 이동 시작과 정지 |
| B | 다음 갈림길의 목적지 전환 및 자동 탐험 시작 |
| 마우스 이동 | 포인터가 가리키는 방향으로 손전등 비추기 |
| L · M | 손전등 · 환경음 전환 |
| C · H · F | 조작부 없는 PNG 사진 저장 · 화면 정리 · 전체 화면 |
| Esc · N · ? | 동굴 수첩 열기와 닫기 · 동굴 수첩 열기 · 조작법 보기 |
| R · Home | 현재 구간의 경로 중앙으로 이동하고 시선을 진행 방향에 맞추기 · 처음으로 돌아가기 |

보통 걸음은 평지에서 초당 약 1.62m입니다. 호숫가 경사를 따라 들어가면 시선이 수면 위 약 78cm까지 낮아지고 걸음이 느려집니다. 물에서는 한 걸음마다 보폭과 발을 디디는 힘이 달라집니다. 물살에 따라 잔물결이 끊기고, 힘을 싣는 걸음에서만 물방울이 돌아오는 소리가 덧붙습니다. 잠수하면 걸음에 따른 흔들림이 사라집니다. 기기에서 동작 줄이기를 설정하면 걸음에 따른 시점 흔들림을 끕니다. 마우스가 없는 기기에서는 손전등이 정면을 비춥니다. 전체 화면을 지원하는 브라우저에서는 오른쪽 위의 사진과 설정 사이 버튼으로 전체 화면에 들어가고 나올 수 있습니다.

휴대폰에서는 화면 왼쪽을 밀어서 이동하고 오른쪽을 드래그해 둘러보세요. 양손을 함께 쓸 수 있습니다. 아래쪽 화살표를 길게 눌러 높이를 조절합니다. 톱니바퀴나 아래 구간명을 누르면 동굴 수첩이 열립니다. **본길로 이동**은 해당 구간의 본길에 서고, **가까이 보기**는 관찰 지점에서 대상을 바라봅니다. **곁길 자동 탐험**을 누르면 선택한 곁길 입구로 이동해 자동으로 걷기 시작합니다. 미니맵 위의 두 이름은 다음 갈림길을 진행 방향에서 본 순서입니다. 채워진 쪽이 현재 선택이고, 다른 이름을 누르면 그쪽으로 자동 탐험합니다. 지도에서는 청록색이 본길, 주황색이 곁길입니다. 흰 점선은 앞으로 갈 길, 흰 실선은 현재 위치까지의 경로입니다. 맨 아래의 ‘제작에 쓰인 자료’를 펼치면 원본 링크를 열거나 전체 출처와 이용 조건을 저장할 수 있습니다. 하단 경로의 점을 선택하거나 선을 따라 직접 위치를 바꿔도 됩니다.

| 구간 | 관찰할 것 | 곁길에서 볼 수 있는 풍경 |
| --- | --- | --- |
| 01 천창 호수 | 천창 너머의 햇살, 고사리, 수초와 민물고기 떼, 바닥을 훑는 미꾸라지 | 고사리 굴 · 물가에 빽빽하게 자란 고사리와 얕은 물의 물고기 떼 |
| 02 석주의 숲 | 종유석과 석순이 만나는 기둥, 16개의 석회 웅덩이, 고개를 가로지르는 박쥐 | 호박빛 박쥐굴 · 따뜻한 색의 마른 암반과 높이 선회하는 박쥐 |
| 03 낙수 협곡 | 낙차 약 18.5m의 물줄기와 포말, 위치에 따라 달라지는 폭포의 방향과 울림 | 백색 석순굴 · 세로로 길게 뻗은 석순 사이로 내려가는 좁은 비탈 |
| 04 별빛 수로 | 낮은 천장의 발광 유충과 가느다란 포획실, 물방울의 파문 | 빛실 동굴 · 물길 바로 위로 늘어진 발광 유충의 푸른 실 |
| 05 잠긴 회랑 | 최대 약 3m 깊이의 수중 통로, 색이 옅은 물고기, 마지막 방해석 커튼 | 흰물고기 굴 · 깊이가 다른 곳에서 헤엄치는 흰 물고기 무리 |

## 로컬 개발

Node.js 24와 npm을 사용합니다. 다음 명령은 압축을 푼 소스의 루트에서 실행합니다. WonderWorks 작업 트리에서 준비된 공용 의존성을 쓰고 있다면 `npm ci` 단계는 건너뛰세요.

~~~sh
cd projects/karst
npm ci
npm test
npm run dev
~~~

운영용 빌드와 단일 HTML은 다음 명령으로 만듭니다. 운영 빌드의 `dist`는 HTTP로 제공해야 합니다. 폴더 안의 `index.html`만 따로 열면 상대 경로 에셋을 읽지 못할 수 있습니다.

~~~sh
npm run build
npm run portable -- ../../local-assets/karst/Where-Water-Sleeps.html
~~~

`?lang=en`과 `?lang=ja`로 언어를 지정할 수 있습니다. 카메라 및 녹화 제어 코드는 운영 빌드에서 제외됩니다. 이 작품은 WonderWorks의 비공개 초안입니다.

## 사용한 자료와 제작 방법

[출처와 이용 조건](SOURCE_NOTICE.md)에 원제작자, 원본 주소, 가공 방식이 있습니다. 기존 Mountain Fog, Moonlit River, Aquarium의 암석과 잎, 물고기와 수초를 먼저 재사용했습니다. Grab3D의 종유석과 석순, Objaverse에 수록된 박물관의 소금 석순 스캔, GitHub에 공개된 Quaternius의 박쥐 몸체와 비행 애니메이션을 더했습니다. 서로 다른 장소의 생태를 한 작품 안에 구성했습니다.

- `src/forks.json`의 다섯 행은 두 갈림점, 동서 방향 거리와 진입로 길이입니다. 지형과 조작 코드가 이 설계값을 공유합니다. 수정하면 지형과 이동 격자를 다시 생성하세요.
- `scripts/geology.py`에서 동굴 벽과 천창, 물길의 높이, 석주와 침전물, 웅덩이를 구성합니다. `scripts/bake.py`가 최종 삼각형에 광선을 쏘아 차폐와 천창 가시성, 물방울과 생물의 위치, 이동할 수 있는 높이 범위를 구합니다. `scripts/pack.py`가 다섯 구간을 GLB로 묶고 두 단계의 삼각형 인덱스를 압축합니다.
- `src/picture.ts`에서 주 카메라와 반사 카메라를 따로 그립니다. 주 화면의 암석은 거리에 따라 모양을 바꾸지 않습니다. 반사 화면과 가벼운 화질은 각각 간소화한 지형을 유지합니다. 물줄기와 물보라는 지형의 깊이를 검사한 뒤 별도로 수면 위에 합성합니다. 깊이 텍스처와 수면 교차점을 이용해 굴절, 감쇠, 물결과 수중 시점을 합성합니다. 물의 흐름, 안개, 폭포와 반사광은 실시간 시각 효과입니다. 물의 부피와 침식이 계속 달라지는 유체역학 모델을 계산하지 않습니다.
- `scripts/corridor.c`는 삼각형을 20cm 간격의 격자 주변에서 잘라 돌출부의 실제 높이 범위를 찾습니다. 시점을 위한 여유 공간과 수중 생물을 위한 바닥 높이를 따로 기록합니다. `src/route.ts`에서 이 두 층을 구분해 사용합니다. 본류의 오르내림과 두 수면을 기준으로 설계했으며, 같은 수직선의 여러 층을 모두 통과하는 방식은 지원하지 않습니다.
- `src/sound.ts`에서 실제 동굴과 폭포의 녹음을 반복하고 낙수, 발소리, 물 튀는 소리를 더합니다. 발이 닿는 순간 수면에 두 겹의 물결과 물방울이 생깁니다. 자갈, 단단한 돌, 물속 걸음의 녹음을 번갈아 재생합니다. 천장의 높이에 따라 초기 반사음과 잔향의 양을 바꾸며, 폭포의 직접음과 반사음은 거리, 방향, 굽이와 수중 여부에 따라 달라집니다. 배경 음악은 없습니다.

### 원본에서 다시 만들기

실행에 필요한 가공 파일은 이미 `public`에 있습니다. 지형이나 재질을 바꿀 때만 이 순서로 만드세요. Python 3.12, C/C++ 컴파일러, FFmpeg, ImageMagick의 `convert`, Bash를 사용합니다. 원본 동봉판에서는 `../../originals`의 파일을 먼저 검증하므로 원본을 다시 받지 않습니다. 원본이 없는 경우 `assets.sh`가 정해진 공개 주소에서 받아 SHA-256을 대조합니다.

~~~sh
python3 -m venv .venv
source .venv/bin/activate
CC=gcc CXX=g++ python -m pip install -r scripts/requirements.txt
bash scripts/assets.sh ../../originals
bash scripts/font.sh
python scripts/refraction.py
OPENBLAS_NUM_THREADS=1 python scripts/bake.py ../../originals --samples 64
OPENBLAS_NUM_THREADS=1 python scripts/verify.py ../../originals
npm test
~~~

### 영상 촬영

촬영용 빌드를 별도 서버에서 엽니다. Linux의 Chromium과 FFmpeg를 사용했습니다. 시스템에 Chromium이 없으면 `python -m playwright install chromium`으로 준비할 수 있습니다.

~~~sh
npm run build:record
python -m http.server 5199 --bind 127.0.0.1 --directory dist/record
~~~

다른 터미널의 `projects/karst`에서 같은 Python 환경을 활성화한 후 실행합니다. GPU가 없는 Linux의 Mesa 환경에서는 `record.py`의 각 명령에 `--software`를 붙입니다. 같은 디렉터리로 다시 실행하면 완료한 프레임은 건너뜁니다. 작품을 변경했으면 새 폴더를 사용하세요.

이번 30초 영상은 900×600에서 초당 24장으로 촬영했습니다. 같은 720장을 두 번 인코딩합니다. 별도 MP4는 물결과 암석의 세부가 더 남도록 압축률을 낮추고 스테레오 환경음을 담습니다. 브라우저용 무음 영상은 전송량을 줄였습니다. 아래 명령을 쓴 뒤 운영용 빌드와 단일 HTML을 다시 만들면 촬영본이 포함됩니다.

~~~sh
python scripts/record.py /tmp/karst-local --size 900x600 --fps 24 --jpeg
python scripts/record.py /tmp/karst-local-sound --size 480x320 --ambience
python scripts/finish.py /tmp/karst-local /tmp/karst-local-sound/ambience.wav ../../local-assets/karst
~~~

더 큰 표지와 초당 60장의 영상을 다시 촬영할 때는 다음 순서를 이용합니다.

~~~sh
python scripts/record.py /tmp/karst-draft --size 660x440 --fps 4
python scripts/record.py /tmp/karst-phone --size 780x1688 --still 0
ffmpeg -y -i /tmp/karst-phone/00000.png -frames:v 1 -q:v 2 -pix_fmt yuvj420p public/karst/cover-portrait.jpg
python scripts/record.py /tmp/karst-frames --size 1800x1200 --fps 60
python scripts/record.py /tmp/karst-sound --size 480x320 --ambience
python scripts/finish.py /tmp/karst-frames /tmp/karst-sound/ambience.wav ../../local-assets/karst
npm run build
npm run portable -- ../../local-assets/karst/Where-Water-Sleeps.html
python scripts/source.py ../../local-assets/karst/Where-Water-Sleeps-source.zip --originals ../../originals
~~~

`src/inspection.ts`의 7개 구도를 초당 60번 직접 렌더링합니다. `finish.py`는 1,800장의 크기와 중복 여부, 스테레오 음원의 길이를 확인합니다. 웹용 1200×800 무음 영상과 별도의 음향 포함 영상을 H.264로 인코딩하고 전체 스트림을 다시 디코딩합니다.

전 구간을 이어서 촬영할 때는 아래 명령을 사용합니다. 처음과 끝에서 서서히 속도를 바꾸고 발광 유충이 모여 있는 수로에서만 손전등을 잠시 끕니다. 탐험 중의 경로와 시점은 `T`를 눌렀을 때와 같습니다.

~~~sh
python scripts/record.py /tmp/karst-walk --journey --size 1200x800 --fps 60
python scripts/record.py /tmp/karst-walk-sound --journey --size 480x320 --ambience
python scripts/finish.py /tmp/karst-walk /tmp/karst-walk-sound/ambience.wav ../../local-assets/karst
~~~

## 확인 범위

`npm test`는 여러 프레임 속도의 자동 탐험, 수동 왕복과 잠수, 물고기와 박쥐의 경로, 수첩 관찰 지점, 수초의 뿌리, 시선 복귀와 음원 유무에 따른 믹서를 검사합니다.

`scripts/verify.py`는 이동 격자와 별개로 동굴의 삼각형 표면까지 거리를 검사합니다. 본길과 곁길은 종축을 따라 2.5cm 간격으로 표본을 뽑고 두 회전 구간은 각각 240등분합니다., 박쥐가 머리 위를 지나가는 경로는 양방향에서 검사합니다. 각 표본에서 86방향으로 광선을 쏘아 최단 거리를 근사합니다. 어느 한 경로에서라도 18cm 미만인 지점이 발견되면 검사가 실패합니다.

Chromium의 소프트웨어 WebGL 2와 터치 에뮬레이션으로 화면을 확인했습니다. 실제 휴대폰과 개별 GPU의 성능은 다를 수 있습니다. 운영 빌드를 `npx vite preview --host 127.0.0.1 --port 5198`로 열었다면 다른 터미널에서 다음 명령으로 재검사할 수 있습니다. 단일 파일 검사는 네트워크를 끄고 HTML 내용을 문서로 불러옵니다. 운영체제의 파일 열기 정책은 기기에 따라 다릅니다.

~~~sh
python tests/browser.py --captures /tmp/karst-check
python tests/browser.py --portable ../../local-assets/karst/Where-Water-Sleeps.html
~~~

코드와 자체 제작 부분은 [GNU GPL v3](LICENSE)입니다. 원본 에셋과 글꼴, 라이브러리에는 [각각의 이용 조건](SOURCE_NOTICE.md)이 적용됩니다.

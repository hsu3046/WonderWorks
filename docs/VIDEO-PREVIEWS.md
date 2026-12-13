# 미리보기 제작과 검수

카드용 하이라이트는 시뮬레이션을 1/60초씩 진행해 촬영한 뒤 HyperFrames로 60fps로 편집했다. Fruit Jelly는 귤과 수박 각 3초, Bubble Day는 연못과 꽃밭, 언덕 각 3초다. 개별 버전의 미리보기는 유지한다.

기존 영상 26개는 4초에서 약 29초 사이였다. Golden Temple과 ORI에 새 영상을 추가했다. Fruit Jelly는 귤과 수박을 따로 촬영했다. Afterglow, Watershed, Under the Canopy, Christmas, Kyoto는 브라우저에서 촬영했다. Kōenji는 10초부터 20초간 렌더링하고, 경복궁은 19초부터 30초간 추출했다. Aquarium은 전체 수조와 흰동가리, 엔젤피시, 피라미의 근접 관찰을 번갈아 촬영했다. SK-II는 외관과 중정에서 제품 전시실과 리추얼 바로 이어지는 8개 시점을 녹화했다. 장면을 전환할 때 셰이더 컴파일로 화면이 멈추지 않도록 녹화 전에 각 공간을 렌더링한다. 영상은 1200×800 무음 H.264이며, 작품별 재생 시간과 프레임률은 scripts/check-previews.mjs에서 검증한다. 화면에 들어온 카드의 영상만 동시에 재생하고 화면을 벗어나면 해제한다.

이번 판은 고정 시간 간격으로 프레임을 렌더링한 뒤 FFmpeg로 인코딩했다. SK-II는 2초씩 고정 시점으로 전환한다. Canopy는 캔버스 전체를 녹화하고 경복궁은 미리보기 중앙 1008×672 영역을 1200×800으로 확대했다.

## 기존 실시간 녹화 방법

먼저 [로컬 배포 빌드](SETUP.md)를 실행한다. Chrome과 FFmpeg의 libx264 인코더가 필요하다. 브라우저가 실제로 합성한 화면을 Chrome DevTools Protocol로 받고 프레임 시각에 맞춰 FFmpeg로 인코딩한다. 카메라와 물리는 작품의 실제 시간으로 진행한다. GPU가 느리거나 화면이 정지한 구간에서는 이전 프레임을 유지한다. 결과 파일의 프레임 수와 렌더러가 생성한 서로 다른 프레임 수는 다를 수 있다.

```sh
node scripts/record-previews.mjs 4175 /tmp/wonderworks-previews ocean melon
# 모든 장면을 녹화하려면 마지막 두 ID를 생략한다.
```

[장면별 입력](../scripts/preview-actions.mjs)은 로컬 녹화 전용이다. 새 녹화는 별도 디렉터리에서 검토한다. 재생 시작, 중간의 상호작용, 끝부분을 확인하고, 중요한 피사체가 화면을 벗어나거나 로딩과 오류 화면이 보이는 영상은 다시 찍는다. 용량이 큰 영상은 다음과 같이 한 번 더 압축할 수 있다.

```sh
ffmpeg -i input.mp4 -an -c:v libx264 -preset fast -crf 22 -maxrate 2650k -bufsize 4800k -pix_fmt yuv420p -movflags +faststart output.mp4
```

검토가 끝나면 카탈로그의 movie 경로에 복사하고 `npm run check:previews`로 포맷과 누락 및 잔여 파일을 검사한다. 빌드 후 `npm run check:gallery -- 4175`로 실제 재생과 버전 전환을 확인한다.

## 장면 목록

| ID | 이전 길이(초) | 미리보기 장면 |
| --- | ---: | --- |
| `shabon` | 8.9 | 들판을 지나 떠오르는 비눗방울 |
| `ocean` | 8.0 | 가까이 다가가면 흩어졌다 모이는 물고기 |
| `citrus` | 23.8 | 귤을 당기고 구조를 표시한 뒤 튕기기 |
| `melon` | 19.4 | 수박을 자르고 양쪽 조각을 따로 움직이기 |
| `chroma` | 25.0 | 여섯 가지 변형과 팔레트 전환 |
| `harbor` | 29.0 | 항구와 부두, 고래의 분기 한 번, 바다로 나가는 배 |
| `foliage` | 24.0 | 계절과 시간, 바람과 날씨 변화 |
| `pond` | 13.9 | 먹이 주기, 수중 관찰, 연잎과 해질녘 |
| `lightning` | 12.0 | 구름 위치와 지면을 따라 번지는 번개 |
| `crawler` | 12.0 | 거미에게 단어 주기, 문장 모드와 복원 |
| `skyglider` | 14.5 | 이륙, 선회, 빛 변경과 착륙 |
| `foil` | 6.0 | 세 가지 초대장 표면과 내부 펼치기 |
| `bloom` | 7.3 | 세 꽃다발이 QR 코드로 모였다 풀리는 과정 |
| `prism` | 4.0 | 여섯 가지 반짝임을 기울여 비교 |
| `dearly` | 4.0 | 보관함의 편지를 연속으로 넘기기 |
| `cassette` | 6.0 | 빠른 회전과 색상 및 홀로그램 전환 |
| `golden-temple` | 신규 | 사찰 전경에서 연못과 건축 장식으로 이동 |
| `origami` | 신규 | 학을 접고 종이 색 변경 |
| `abduction` | 5.4 | 비 오는 주유소와 하늘의 빛 |
| `last-train` | 5.4 | 문 밖으로 드러나는 침수된 승강장 |
| `whiteout` | 5.4 | 설원에서 방향을 전환하는 추격 장면 |
| `commerce-globe` | 5.4 | 바닷가에서 방향을 바꾸고 램프 위로 점프 |
| `cocoon` | 5.4 | 고치를 회전하고 빛과 초점을 따라 이동 |
| `cd-collection` | 5.4 | 네 가지 배열에서 케이스를 열고 회전 |
| `pendulum` | 5.4 | 성당 안을 통과하며 진자와 색유리 관찰 |
| `quarantine` | 5.4 | 복도에서 이동하며 웨이브 체험 |
| `membrane` | 5.4 | 세포막을 당겨 터뜨리고 다시 생성 |
| `tension` | 5.4 | 네 가지 빛에서 거미줄을 당기고 끊기 |

## 작품 페이지 재생

Afterglow의 시작 버튼과 재생바가 기준이다. Canopy, Watershed, Christmas, Kyoto, 경복궁, Abduction, Last Train, Kōenji는 `projects/shared/film-controls.js`를 통해 각 작품의 기존 시계와 사운드에 연결한다. 사용자가 재생을 시작하면 소리도 켜진다. 시작 전에 소리를 끌 수 있다. Space로 재생과 정지를 전환하고 M으로 음소거한다. 갤러리의 미리보기는 계속 무음으로 재생한다.

작품의 등록 번호는 보존한다. 전시 순서는 `projects/gallery/src/catalog.ts`의 `hanging`에 데스크톱 한 줄당 세 작품씩 지정한다. 새 작품은 배치 전에도 목록 끝에 나온다.

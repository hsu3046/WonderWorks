# 30초 미리보기 제작과 검수

기존 영상 26개는 4초에서 약 29초 사이였다. Golden Temple과 ORI에 새 영상을 추가했다. Fruit Jelly는 귤과 수박을 따로 촬영했다. Afterglow, Watershed, Under the Canopy, Christmas, Kyoto는 브라우저에서 촬영했다. Kōenji는 기존 영상에서 첫 30초, 경복궁은 19초부터 30초간 추출했다. Aquarium은 전체 수조와 흰동가리, 엔젤피시, 피라미의 근접 관찰을 번갈아 촬영했다. 36개 영상은 모두 1200×800, 30fps, 900프레임, 무음 H.264다. 포스터만 먼저 불러오고 재생할 때 현재 영상 한 개를 요청한다.

## 녹화 방법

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

| ID | 이전 길이(초) | 30초 영상에 담은 장면 |
| --- | ---: | --- |
| `shabon` | 8.9 | 들판을 지나 떠오르는 비눗방울 |
| `ocean` | 8.0 | 가까이 다가가면 흩어졌다 모이는 물고기 |
| `citrus` | 23.8 | 귤을 당기고 구조를 표시한 뒤 튕기기 |
| `melon` | 19.4 | 수박을 자르고 양쪽 조각을 따로 움직이기 |
| `chroma` | 25.0 | 여섯 가지 변형과 팔레트 전환 |
| `harbor` | 29.0 | 고래, 부두, 비와 달빛 아래 항구 |
| `foliage` | 24.0 | 계절과 시간, 바람과 날씨 변화 |
| `pond` | 13.9 | 먹이 주기, 수중 관찰, 연잎과 해질녘 |
| `lightning` | 12.0 | 구름 위치와 지면을 따라 번지는 번개 |
| `crawler` | 12.0 | 거미에게 단어 주기, 문장 모드와 복원 |
| `skyglider` | 14.5 | 이륙, 선회, 빛 변경과 착륙 |
| `foil` | 6.0 | 세 가지 초대장 표면과 내부 펼치기 |
| `bloom` | 7.3 | 세 꽃다발이 QR 코드로 모였다 풀리는 과정 |
| `prism` | 4.0 | 여섯 가지 반짝임을 기울여 비교 |
| `dearly` | 4.0 | 두 편지를 쓰고 보관함에서 확인 |
| `cassette` | 6.0 | 재생과 되감기, 색과 홀로그램 변화 |
| `golden-temple` | 신규 | 연못과 사찰을 다섯 시점에서 관찰 |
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
